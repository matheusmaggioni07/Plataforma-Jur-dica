/**
 * Harvey — Camada de provedores de busca (cascata multi-engine).
 *
 *  Estratégia: cada query é tentada em ordem nos provedores disponíveis. O
 *  primeiro que devolver hits úteis vence. Provedores que falham OU
 *  retornam vazio são pulados, e o próximo é tentado. Tudo determinístico,
 *  sem invenção: o que não foi encontrado em fonte real não entra no
 *  resultado.
 *
 *  Ordem da cascata (todos free, sem chave obrigatória exceto CSE/Brave):
 *
 *    1) Google CSE — opcional. Cota free 100/dia. Requer GOOGLE_CSE_KEY +
 *       GOOGLE_CSE_CX. Quando disponível, é o melhor.
 *
 *    2) Brave Search API — opcional. 2.000 queries/mês na free tier.
 *       Requer BRAVE_SEARCH_API_KEY. JSON nativo, ótima cobertura jurídica.
 *
 *    3) SearXNG — meta-search agregador, várias instâncias públicas
 *       gratuitas (rotativas). JSON via `?format=json`. Sem chave, sem
 *       cota oficial. Quando uma instância falha, rotaciona para a próxima.
 *
 *    4) Qwant API — JSON público, sem chave. Localização pt-BR.
 *
 *    5) DuckDuckGo HTML — scraping do endpoint público /html/. Sem chave.
 *
 *    6) Bing HTML — scraping de bing.com/search. Sem chave.
 *
 *    7) Wikipedia REST PT — fallback contextual. Sem chave.
 *
 *  Rate-limit handling: 429/503 marca o provedor como indisponível por
 *  60s via cache em memória, evitando avalanche de retries.
 */

const QUERY_TIMEOUT_MS = 8_000
const COOLDOWN_MS = 60_000

export type SearchProvider =
  | "google_cse"
  | "brave"
  | "searxng"
  | "qwant"
  | "duckduckgo"
  | "bing"
  | "wikipedia"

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

function markCooldown(p: SearchProvider, ms = COOLDOWN_MS) {
  cooldownUntil.set(p, Date.now() + ms)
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

function clean(s: string): string {
  return decodeHtml(stripTags(s)).replace(/\s+/g, " ").trim()
}

async function fetchWithTimeout(
  url: string,
  init?: RequestInit,
): Promise<Response | null> {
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

const UA_DESKTOP =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"

/* ============================ 1) Google CSE ============================ */

const CSE_ENDPOINT = "https://www.googleapis.com/customsearch/v1"

export function isCSEAvailable(): boolean {
  return Boolean(process.env.GOOGLE_CSE_KEY && process.env.GOOGLE_CSE_CX)
}

async function searchGoogleCSE(
  query: string,
  num = 5,
): Promise<RawHit[] | "rate_limited" | null> {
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

/* ============================ 2) Brave Search API ============================ */

interface BraveResponse {
  web?: {
    results?: Array<{
      title?: string
      url?: string
      description?: string
    }>
  }
}

export function isBraveAvailable(): boolean {
  return Boolean(process.env.BRAVE_SEARCH_API_KEY)
}

async function searchBrave(
  query: string,
  num = 6,
): Promise<RawHit[] | "rate_limited" | null> {
  const key = process.env.BRAVE_SEARCH_API_KEY
  if (!key) return null
  if (isOnCooldown("brave")) return null

  const url = `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(
    query,
  )}&count=${num}&country=BR&search_lang=pt&ui_lang=pt-BR`

  const res = await fetchWithTimeout(url, {
    headers: {
      Accept: "application/json",
      "Accept-Encoding": "gzip",
      "X-Subscription-Token": key,
    },
  })
  if (!res) return null
  if (res.status === 429 || res.status === 403) {
    markCooldown("brave")
    return "rate_limited"
  }
  if (!res.ok) return null

  try {
    const data = (await res.json()) as BraveResponse
    const results = data.web?.results || []
    return results
      .map<RawHit | null>((r) => {
        const title = (r.title || "").trim()
        const link = (r.url || "").trim()
        const snippet = (r.description || "").trim()
        if (!title || !link) return null
        return {
          title: clean(title),
          link,
          snippet: clean(snippet),
          source: extractDomain(link),
          provider: "brave",
        }
      })
      .filter((x): x is RawHit => x !== null)
  } catch {
    return null
  }
}

/* ============================ 3) SearXNG (instâncias públicas) ============================ */

/**
 * Instâncias SearXNG conhecidas que aceitam `?format=json` por POST.
 * Rotacionamos round-robin com cooldown individual por instância.
 *
 * Lista mantida pequena e estável — instâncias públicas válidas em 2025/2026
 * que oferecem JSON sem rate-limit agressivo. Se TODAS falharem, o cooldown
 * de 60s evita martelar e a cascata pula para Qwant/DDG/Bing.
 */
const SEARXNG_INSTANCES = [
  "https://searx.be",
  "https://searx.tiekoetter.com",
  "https://search.bus-hit.me",
  "https://search.ononoki.org",
  "https://priv.au",
]

let searxngCursor = 0

const instanceCooldown = new Map<string, number>()

function pickSearxngInstance(): string | null {
  for (let i = 0; i < SEARXNG_INSTANCES.length; i++) {
    searxngCursor = (searxngCursor + 1) % SEARXNG_INSTANCES.length
    const inst = SEARXNG_INSTANCES[searxngCursor]
    const until = instanceCooldown.get(inst)
    if (!until || Date.now() >= until) return inst
  }
  return null
}

interface SearxngResult {
  title?: string
  url?: string
  content?: string
}

async function searchSearXNG(
  query: string,
  num = 6,
): Promise<RawHit[] | "rate_limited" | null> {
  if (isOnCooldown("searxng")) return null

  // Tenta até 2 instâncias antes de marcar cooldown geral.
  for (let attempt = 0; attempt < 2; attempt++) {
    const inst = pickSearxngInstance()
    if (!inst) {
      markCooldown("searxng", 30_000)
      return "rate_limited"
    }

    const url = `${inst}/search?q=${encodeURIComponent(query)}&format=json&language=pt-BR&safesearch=0`
    const res = await fetchWithTimeout(url, {
      headers: {
        "User-Agent": UA_DESKTOP,
        Accept: "application/json,*/*;q=0.8",
      },
    })

    if (!res) {
      instanceCooldown.set(inst, Date.now() + 90_000)
      continue
    }
    if (res.status === 429 || res.status === 503) {
      instanceCooldown.set(inst, Date.now() + 120_000)
      continue
    }
    if (!res.ok) {
      instanceCooldown.set(inst, Date.now() + 90_000)
      continue
    }

    try {
      const data = (await res.json()) as { results?: SearxngResult[] }
      const items = (data.results || []).slice(0, num)
      if (items.length === 0) {
        // Vazio nessa instância — tenta a próxima
        continue
      }
      return items
        .map<RawHit | null>((r) => {
          const title = clean(r.title || "")
          const link = (r.url || "").trim()
          const snippet = clean(r.content || "")
          if (!title || !link.startsWith("http")) return null
          return {
            title,
            link,
            snippet,
            source: extractDomain(link),
            provider: "searxng",
          }
        })
        .filter((x): x is RawHit => x !== null)
    } catch {
      instanceCooldown.set(inst, Date.now() + 60_000)
      continue
    }
  }

  // Nenhuma instância respondeu com hits
  return null
}

/* ============================ 4) Qwant API ============================ */

interface QwantResponse {
  data?: {
    result?: {
      items?: {
        mainline?: Array<{
          type?: string
          items?: Array<{
            title?: string
            url?: string
            desc?: string
          }>
        }>
      }
    }
  }
}

async function searchQwant(
  query: string,
  num = 6,
): Promise<RawHit[] | "rate_limited" | null> {
  if (isOnCooldown("qwant")) return null

  const url = `https://api.qwant.com/v3/search/web?q=${encodeURIComponent(
    query,
  )}&count=${num}&locale=pt_BR&safesearch=1`

  const res = await fetchWithTimeout(url, {
    headers: {
      "User-Agent": UA_DESKTOP,
      Accept: "application/json",
    },
  })
  if (!res) return null
  if (res.status === 429 || res.status === 403) {
    markCooldown("qwant")
    return "rate_limited"
  }
  if (!res.ok) return null

  try {
    const data = (await res.json()) as QwantResponse
    const mainline = data.data?.result?.items?.mainline || []
    const out: RawHit[] = []
    for (const block of mainline) {
      if (block.type !== "web" && block.type !== "ads") continue
      for (const r of block.items || []) {
        if (out.length >= num) break
        const title = clean(r.title || "")
        const link = (r.url || "").trim()
        const snippet = clean(r.desc || "")
        if (!title || !link.startsWith("http")) continue
        out.push({
          title,
          link,
          snippet,
          source: extractDomain(link),
          provider: "qwant",
        })
      }
    }
    return out
  } catch {
    return null
  }
}

/* ============================ 5) DuckDuckGo HTML ============================ */

const DDG_ENDPOINT = "https://html.duckduckgo.com/html/"

async function searchDuckDuckGo(
  query: string,
  max = 6,
): Promise<RawHit[] | "rate_limited" | null> {
  if (isOnCooldown("duckduckgo")) return null

  const body = `q=${encodeURIComponent(query)}&kl=br-pt`
  const res = await fetchWithTimeout(DDG_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": UA_DESKTOP,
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

  const blockRegex = /<div[^>]*class="result\b[^"]*"[\s\S]*?<\/div>\s*<\/div>/g
  const blocks = html.match(blockRegex) || []

  const out: RawHit[] = []
  for (const block of blocks) {
    if (out.length >= max) break

    const titleMatch = block.match(
      /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/,
    )
    if (!titleMatch) continue

    let link = titleMatch[1]
    const uddgMatch = link.match(/[?&]uddg=([^&]+)/)
    if (uddgMatch) {
      try {
        link = decodeURIComponent(uddgMatch[1])
      } catch {
        /* mantém original se decode falhar */
      }
    }
    if (!link.startsWith("http")) continue

    const title = clean(titleMatch[2])
    if (!title) continue

    const snippetMatch = block.match(
      /<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>/,
    )
    const snippet = snippetMatch ? clean(snippetMatch[1]) : ""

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

/* ============================ 6) Bing HTML ============================ */

async function searchBing(
  query: string,
  max = 6,
): Promise<RawHit[] | "rate_limited" | null> {
  if (isOnCooldown("bing")) return null

  const url = `https://www.bing.com/search?q=${encodeURIComponent(
    query,
  )}&cc=br&setlang=pt-br&FORM=PERE`

  const res = await fetchWithTimeout(url, {
    headers: {
      "User-Agent": UA_DESKTOP,
      "Accept-Language": "pt-BR,pt;q=0.9",
      Accept: "text/html,application/xhtml+xml",
    },
  })

  if (!res) return null
  if (res.status === 429 || res.status === 503) {
    markCooldown("bing")
    return "rate_limited"
  }
  if (!res.ok) return null

  let html = ""
  try {
    html = await res.text()
  } catch {
    return null
  }

  // Bing usa <li class="b_algo"> com <h2><a href="URL">TITULO</a></h2>
  // e <p> ou <div class="b_caption"> para snippet.
  const liRegex = /<li[^>]*class="[^"]*b_algo[^"]*"[\s\S]*?<\/li>/g
  const blocks = html.match(liRegex) || []

  const out: RawHit[] = []
  for (const block of blocks) {
    if (out.length >= max) break

    const aMatch = block.match(/<h2[^>]*>\s*<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/)
    if (!aMatch) continue

    const link = aMatch[1]
    if (!link.startsWith("http")) continue

    const title = clean(aMatch[2])
    if (!title) continue

    const pMatch = block.match(/<p[^>]*>([\s\S]*?)<\/p>/)
    const snippet = pMatch ? clean(pMatch[1]) : ""

    out.push({
      title,
      link,
      snippet,
      source: extractDomain(link),
      provider: "bing",
    })
  }

  return out
}

/* ============================ 7) Wikipedia REST ============================ */

const WIKI_SEARCH = "https://pt.wikipedia.org/w/rest.php/v1/search/page"

interface WikiPage {
  id: number
  key: string
  title: string
  excerpt?: string
  description?: string | null
}

async function searchWikipedia(
  query: string,
  max = 3,
): Promise<RawHit[] | "rate_limited" | null> {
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
      snippet: clean(p.excerpt || p.description || "").slice(0, 280),
      source: "pt.wikipedia.org",
      provider: "wikipedia",
    }))
  } catch {
    return null
  }
}

/* ============================ Cascata pública ============================ */

export interface CascadeOptions {
  perProvider?: number
  providers?: SearchProvider[]
}

export interface CascadeResult {
  hits: RawHit[]
  winningProvider: SearchProvider | null
  rateLimited: SearchProvider[]
}

/** Ordem default — premium primeiro, depois engines free, depois Wikipedia. */
const DEFAULT_ORDER: SearchProvider[] = [
  "google_cse",
  "brave",
  "searxng",
  "qwant",
  "duckduckgo",
  "bing",
  "wikipedia",
]

async function runProvider(
  p: SearchProvider,
  query: string,
  num: number,
): Promise<RawHit[] | "rate_limited" | null> {
  switch (p) {
    case "google_cse":
      return searchGoogleCSE(query, num)
    case "brave":
      return searchBrave(query, num)
    case "searxng":
      return searchSearXNG(query, num)
    case "qwant":
      return searchQwant(query, num)
    case "duckduckgo":
      return searchDuckDuckGo(query, num)
    case "bing":
      return searchBing(query, num)
    case "wikipedia":
      return searchWikipedia(query, Math.min(num, 3))
    default:
      return null
  }
}

export async function cascadeSearch(
  query: string,
  opts: CascadeOptions = {},
): Promise<CascadeResult> {
  const order = opts.providers ?? DEFAULT_ORDER
  const perProvider = opts.perProvider ?? 5

  const rateLimited: SearchProvider[] = []

  for (const p of order) {
    const hits = await runProvider(p, query, perProvider)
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

/** Lista provedores prontos para uso (não em cooldown). */
export function availableProviders(): SearchProvider[] {
  const list: SearchProvider[] = []
  if (isCSEAvailable() && !isOnCooldown("google_cse")) list.push("google_cse")
  if (isBraveAvailable() && !isOnCooldown("brave")) list.push("brave")
  if (!isOnCooldown("searxng")) list.push("searxng")
  if (!isOnCooldown("qwant")) list.push("qwant")
  if (!isOnCooldown("duckduckgo")) list.push("duckduckgo")
  if (!isOnCooldown("bing")) list.push("bing")
  if (!isOnCooldown("wikipedia")) list.push("wikipedia")
  return list
}

/* ============================ Diagnóstico ============================ */

export interface ProviderDiagnostic {
  provider: SearchProvider
  available: boolean
  rateLimited: boolean
  hits: number
  elapsedMs: number
  sample: RawHit | null
}

export async function diagnoseProviders(
  query: string,
): Promise<ProviderDiagnostic[]> {
  const probes = DEFAULT_ORDER.map<Promise<ProviderDiagnostic>>(async (p) => {
    const start = Date.now()
    const wasOnCooldown = isOnCooldown(p)
    let configured = true
    if (p === "google_cse") configured = isCSEAvailable()
    if (p === "brave") configured = isBraveAvailable()

    let result: RawHit[] | "rate_limited" | null = null
    if (configured && !wasOnCooldown) {
      result = await runProvider(p, query, 3)
    }
    const hits = Array.isArray(result) ? result : []
    return {
      provider: p,
      available: configured,
      rateLimited: result === "rate_limited" || wasOnCooldown,
      hits: hits.length,
      elapsedMs: Date.now() - start,
      sample: hits[0] ?? null,
    }
  })

  return Promise.all(probes)
}
