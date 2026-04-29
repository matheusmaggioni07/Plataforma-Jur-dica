/**
 * Harvey — Camada de provedores de busca (cascata).
 *
 *  Estratégia: cada query é tentada em ordem nos provedores disponíveis. O
 *  primeiro que devolver hits úteis vence. Provedores que falham OU
 *  retornam vazio são pulados, e o próximo é tentado. Tudo determinístico,
 *  sem invenção: o que não foi encontrado em fonte real não entra no
 *  resultado.
 *
 *  Provedores (em ordem de prioridade):
 *
 *    1) Google CSE — qualidade máxima, requer GOOGLE_CSE_KEY + GOOGLE_CSE_CX.
 *       Cota free: 100 queries/dia.
 *
 *    2) DuckDuckGo HTML — scraping do endpoint público /html/. Sem chave,
 *       sem cota oficial (rate-limit por IP). Excelente cobertura web.
 *
 *    3) Wikipedia REST PT — fallback contextual quando os anteriores falham
 *       em magistrados notórios. Sem chave, sem cota.
 *
 *  Rate-limit handling: 429/503 marca o provedor como indisponível por 60s
 *  via cache em memória, evitando avalanche de retries.
 */

const QUERY_TIMEOUT_MS = 8_000
const COOLDOWN_MS = 60_000

export type SearchProvider = "google_cse" | "duckduckgo" | "wikipedia"

export interface RawHit {
  title: string
  link: string
  snippet: string
  source: string
  provider: SearchProvider
}

/* ============================== Cooldown ============================== */

const cooldownUntil = new Map<SearchProvider, number>()

function isOnCooldown(p: SearchProvider): boolean {
  const until = cooldownUntil.get(p)
  if (!until) return false
  if (Date.now() >= until) {
    cooldownUntil.delete(p)
    return false
  }
  return true
}

function markCooldown(p: SearchProvider) {
  cooldownUntil.set(p, Date.now() + COOLDOWN_MS)
}

/* ============================== Helpers ============================== */

function extractDomain(url: string): string {
  try {
    const u = new URL(url)
    return u.hostname.replace(/^www\./, "")
  } catch {
    return "—"
  }
}

function decodeHtml(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, "/")
}

function stripTags(s: string): string {
  return s.replace(/<[^>]*>/g, "")
}

async function fetchWithTimeout(url: string, init?: RequestInit): Promise<Response | null> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), QUERY_TIMEOUT_MS)
  try {
    const res = await fetch(url, {
      ...init,
      signal: ctrl.signal,
      cache: "no-store",
    })
    return res
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/* ============================ 1) Google CSE ============================ */

const CSE_ENDPOINT = "https://www.googleapis.com/customsearch/v1"

export function isCSEAvailable(): boolean {
  return Boolean(process.env.GOOGLE_CSE_KEY && process.env.GOOGLE_CSE_CX)
}

async function searchGoogleCSE(query: string, num = 5): Promise<RawHit[] | "rate_limited" | null> {
  const key = process.env.GOOGLE_CSE_KEY
  const cx = process.env.GOOGLE_CSE_CX
  if (!key || !cx) return null
  if (isOnCooldown("google_cse")) return null

  const url =
    `${CSE_ENDPOINT}?key=${encodeURIComponent(key)}` +
    `&cx=${encodeURIComponent(cx)}` +
    `&q=${encodeURIComponent(query)}` +
    `&num=${num}&gl=br&lr=lang_pt`

  const res = await fetchWithTimeout(url)
  if (!res) return null

  if (res.status === 429 || res.status === 403) {
    // 403 do CSE costuma ser quota diária estourada
    markCooldown("google_cse")
    return "rate_limited"
  }
  if (!res.ok) return null

  try {
    const data = (await res.json()) as { items?: Array<Record<string, unknown>> }
    const items = Array.isArray(data.items) ? data.items : []
    return items
      .map<RawHit | null>((it) => {
        const title = String(it.title || "").trim()
        const link = String(it.link || "").trim()
        const snippet = String(it.snippet || "").trim()
        if (!title || !link) return null
        return {
          title,
          link,
          snippet,
          source: extractDomain(link),
          provider: "google_cse",
        }
      })
      .filter((x): x is RawHit => x !== null)
  } catch {
    return null
  }
}

/* ============================ 2) DuckDuckGo HTML ============================ */

const DDG_ENDPOINT = "https://html.duckduckgo.com/html/"

/**
 * Faz scraping do endpoint HTML público do DuckDuckGo. Funciona sem chave.
 * Os resultados orgânicos vêm em <a class="result__a" href="...">TÍTULO</a>
 * com o snippet em <a class="result__snippet">. Os links vêm com prefixo
 * `/l/?uddg=ENCODED_URL` que precisa ser desempacotado.
 */
async function searchDuckDuckGo(query: string, max = 6): Promise<RawHit[] | "rate_limited" | null> {
  if (isOnCooldown("duckduckgo")) return null

  const body = `q=${encodeURIComponent(query)}&kl=br-pt`
  const res = await fetchWithTimeout(DDG_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent":
        "Mozilla/5.0 (compatible; SpecterHarvey/1.0; +https://specter.app/harvey)",
      "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.7",
    },
    body,
  })

  if (!res) return null
  if (res.status === 429 || res.status === 403 || res.status === 503) {
    markCooldown("duckduckgo")
    return "rate_limited"
  }
  if (!res.ok) return null

  let html = ""
  try {
    html = await res.text()
  } catch {
    return null
  }

  // Parse cada bloco de resultado (sem dependência de DOM).
  const blockRegex = /<div[^>]*class="result\b[^"]*"[\s\S]*?<\/div>\s*<\/div>/g
  const blocks = html.match(blockRegex) || []

  const out: RawHit[] = []
  for (const block of blocks) {
    if (out.length >= max) break

    const titleMatch = block.match(/<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/)
    if (!titleMatch) continue

    let link = titleMatch[1]
    // Desempacota redirect /l/?uddg=...
    const uddgMatch = link.match(/[?&]uddg=([^&]+)/)
    if (uddgMatch) {
      try {
        link = decodeURIComponent(uddgMatch[1])
      } catch {
        /* mantém original se decode falhar */
      }
    }
    if (!link.startsWith("http")) continue

    const title = decodeHtml(stripTags(titleMatch[2])).replace(/\s+/g, " ").trim()
    if (!title) continue

    const snippetMatch = block.match(
      /<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>/,
    )
    const snippet = snippetMatch
      ? decodeHtml(stripTags(snippetMatch[1])).replace(/\s+/g, " ").trim()
      : ""

    out.push({
      title,
      link,
      snippet,
      source: extractDomain(link),
      provider: "duckduckgo",
    })
  }

  return out
}

/* ============================ 3) Wikipedia REST ============================ */

const WIKI_SEARCH = "https://pt.wikipedia.org/w/rest.php/v1/search/page"

interface WikiPage {
  id: number
  key: string
  title: string
  excerpt?: string
  description?: string | null
}

async function searchWikipedia(query: string, max = 3): Promise<RawHit[] | "rate_limited" | null> {
  if (isOnCooldown("wikipedia")) return null

  const url = `${WIKI_SEARCH}?q=${encodeURIComponent(query)}&limit=${max}`
  const res = await fetchWithTimeout(url, {
    headers: {
      "User-Agent":
        "SpecterHarvey/1.0 (jurimetric research; contact: support@specter.app)",
      "Accept-Language": "pt-BR,pt;q=0.9",
    },
  })
  if (!res) return null
  if (res.status === 429 || res.status === 503) {
    markCooldown("wikipedia")
    return "rate_limited"
  }
  if (!res.ok) return null

  try {
    const data = (await res.json()) as { pages?: WikiPage[] }
    const pages = Array.isArray(data.pages) ? data.pages : []
    return pages.map<RawHit>((p) => ({
      title: p.title,
      link: `https://pt.wikipedia.org/wiki/${encodeURIComponent(p.key)}`,
      snippet: decodeHtml(stripTags(p.excerpt || p.description || "")).slice(0, 280),
      source: "pt.wikipedia.org",
      provider: "wikipedia",
    }))
  } catch {
    return null
  }
}

/* ============================ Cascata pública ============================ */

export interface CascadeOptions {
  /** Quantos hits buscar por provedor antes de cortar. */
  perProvider?: number
  /** Provedores a usar (na ordem dada). Default: todos. */
  providers?: SearchProvider[]
}

export interface CascadeResult {
  hits: RawHit[]
  /** Provedor que efetivamente devolveu os hits, ou null se todos falharam. */
  winningProvider: SearchProvider | null
  /** Provedores que estavam em cooldown ou rate-limited durante a chamada. */
  rateLimited: SearchProvider[]
}

/**
 * Tenta uma query em cascata até encontrar hits. Para no primeiro provedor
 * que devolver pelo menos 1 hit. Garante zero invenção: cada hit é real,
 * de fonte real, com link real.
 */
export async function cascadeSearch(
  query: string,
  opts: CascadeOptions = {},
): Promise<CascadeResult> {
  const order: SearchProvider[] =
    opts.providers ??
    (["google_cse", "duckduckgo", "wikipedia"] as SearchProvider[])
  const perProvider = opts.perProvider ?? 5

  const rateLimited: SearchProvider[] = []

  for (const p of order) {
    let hits: RawHit[] | "rate_limited" | null = null

    if (p === "google_cse") hits = await searchGoogleCSE(query, perProvider)
    else if (p === "duckduckgo") hits = await searchDuckDuckGo(query, perProvider)
    else if (p === "wikipedia") hits = await searchWikipedia(query, Math.min(perProvider, 3))

    if (hits === "rate_limited") {
      rateLimited.push(p)
      continue
    }
    if (hits && hits.length > 0) {
      return { hits, winningProvider: p, rateLimited }
    }
  }

  return { hits: [], winningProvider: null, rateLimited }
}

/** Lista provedores que estão prontos para uso (não em cooldown). */
export function availableProviders(): SearchProvider[] {
  const list: SearchProvider[] = []
  if (isCSEAvailable() && !isOnCooldown("google_cse")) list.push("google_cse")
  if (!isOnCooldown("duckduckgo")) list.push("duckduckgo")
  if (!isOnCooldown("wikipedia")) list.push("wikipedia")
  return list
}

/* ============================ Diagnóstico ============================ */

export interface ProviderDiagnostic {
  provider: SearchProvider
  /** Implementado e (no caso do CSE) com chave configurada. */
  available: boolean
  /** Em cooldown por 429/503/quota no momento da chamada. */
  rateLimited: boolean
  /** Quantos hits o provedor entregou nessa query de teste. */
  hits: number
  /** Latência em ms da chamada isolada a esse provedor. */
  elapsedMs: number
  /** Primeiro hit como amostra (truncado), ou null. */
  sample: RawHit | null
}

/**
 * Roda a MESMA query em CADA provedor isoladamente (em paralelo) e devolve
 * o status individual de cada um. Não para no primeiro hit — útil para
 * descobrir qual provedor está quebrado ou sob rate-limit quando o
 * pipeline principal retorna 0.
 */
export async function diagnoseProviders(query: string): Promise<ProviderDiagnostic[]> {
  const probes: Array<Promise<ProviderDiagnostic>> = [
    (async () => {
      const start = Date.now()
      const wasOnCooldown = isOnCooldown("google_cse")
      const cseConfigured = isCSEAvailable()
      let result: RawHit[] | "rate_limited" | null = null
      if (cseConfigured && !wasOnCooldown) {
        result = await searchGoogleCSE(query, 3)
      }
      const hits = Array.isArray(result) ? result : []
      return {
        provider: "google_cse",
        available: cseConfigured,
        rateLimited: result === "rate_limited" || wasOnCooldown,
        hits: hits.length,
        elapsedMs: Date.now() - start,
        sample: hits[0] ?? null,
      }
    })(),
    (async () => {
      const start = Date.now()
      const wasOnCooldown = isOnCooldown("duckduckgo")
      const result = wasOnCooldown ? null : await searchDuckDuckGo(query, 3)
      const hits = Array.isArray(result) ? result : []
      return {
        provider: "duckduckgo",
        available: true,
        rateLimited: result === "rate_limited" || wasOnCooldown,
        hits: hits.length,
        elapsedMs: Date.now() - start,
        sample: hits[0] ?? null,
      }
    })(),
    (async () => {
      const start = Date.now()
      const wasOnCooldown = isOnCooldown("wikipedia")
      const result = wasOnCooldown ? null : await searchWikipedia(query, 3)
      const hits = Array.isArray(result) ? result : []
      return {
        provider: "wikipedia",
        available: true,
        rateLimited: result === "rate_limited" || wasOnCooldown,
        hits: hits.length,
        elapsedMs: Date.now() - start,
        sample: hits[0] ?? null,
      }
    })(),
  ]

  return Promise.all(probes)
}
