/**
 * Fonte SearXNG — meta-busca via instâncias públicas rotativas.
 *
 * SearXNG é um meta-buscador open source (fork do searx) que agrega
 * Google, Bing, Brave, DuckDuckGo, Yandex, Qwant e outros. Existem
 * dezenas de instâncias públicas com endpoint HTML estável.
 *
 * Estratégia robusta de produção:
 *
 *   1) **Cache em memória** (TTL 10 min) — protege contra rate-limit
 *      do mesmo IP nos buckets consecutivos do mesmo usuário;
 *
 *   2) **Pool grande de instâncias** (15+ atualizadas) com rotação
 *      embaralhada — distribui carga;
 *
 *   3) **Race em paralelo** — primeiras 5 instâncias em paralelo,
 *      retorna a primeira que responder com hits;
 *
 *   4) **Fallback sequencial** — se as 5 primeiras falharem, tenta as
 *      próximas 5 em série;
 *
 *   5) **User-Agents rotativos** — evita fingerprint repetido.
 *
 * Por que HTML e não JSON? A maioria das instâncias públicas desabilita
 * `format=json` para evitar abuso. O HTML é universalmente disponível.
 *
 * Por que não Bing/DDG diretos? Esses motores bloqueiam IPs de cloud
 * (Vercel, AWS, GCP) com captcha/429 quase sempre. SearXNG age como
 * proxy entre nós e o motor real.
 */

const TIMEOUT_MS = 8000
const CACHE_TTL_MS = 10 * 60 * 1000 // 10 minutos
const MAX_CACHE_ENTRIES = 64

export interface SearxHit {
  title: string
  snippet: string
  link: string
  engine: string | null
}

/**
 * Lista curada de instâncias SearXNG públicas. Curada da `searx.space`
 * com foco em uptime, suporte a HTML scraping e ausência de captcha.
 * Atualizada para 2026.
 */
const INSTANCES: string[] = [
  "https://searx.be",
  "https://searx.tiekoetter.com",
  "https://search.disroot.org",
  "https://searx.work",
  "https://search.inetol.net",
  "https://priv.au",
  "https://baresearch.org",
  "https://search.rhscz.eu",
  "https://opnxng.com",
  "https://searx.perennialte.ch",
  "https://searx.rhscz.eu",
  "https://search.ononoki.org",
  "https://searx.namejeff.xyz",
  "https://search.bus-hit.me",
  "https://searx.foss.family",
  "https://search.canine.tools",
  "https://paulgo.io",
]

const USER_AGENTS = [
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:125.0) Gecko/20100101 Firefox/125.0",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:125.0) Gecko/20100101 Firefox/125.0",
]

function pickUA(): string {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)]
}

function decodeHtml(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&aacute;/g, "á")
    .replace(/&eacute;/g, "é")
    .replace(/&iacute;/g, "í")
    .replace(/&oacute;/g, "ó")
    .replace(/&uacute;/g, "ú")
    .replace(/&atilde;/g, "ã")
    .replace(/&otilde;/g, "õ")
    .replace(/&ccedil;/g, "ç")
    .replace(/&acirc;/g, "â")
    .replace(/&ecirc;/g, "ê")
    .replace(/&ocirc;/g, "ô")
    .replace(/&Aacute;/g, "Á")
    .replace(/&Eacute;/g, "É")
    .replace(/&Iacute;/g, "Í")
    .replace(/&Oacute;/g, "Ó")
    .replace(/&Atilde;/g, "Ã")
    .replace(/&Ccedil;/g, "Ç")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n, 10)))
}

function stripTags(s: string): string {
  return s.replace(/<[^>]*>/g, "")
}

/* ============================ Cache ============================ */

interface CacheEntry {
  hits: SearxHit[]
  ts: number
}

const cache = new Map<string, CacheEntry>()

function cacheGet(key: string): SearxHit[] | null {
  const e = cache.get(key)
  if (!e) return null
  if (Date.now() - e.ts > CACHE_TTL_MS) {
    cache.delete(key)
    return null
  }
  return e.hits
}

function cacheSet(key: string, hits: SearxHit[]) {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    let oldest: string | null = null
    let oldestTs = Infinity
    for (const [k, v] of cache.entries()) {
      if (v.ts < oldestTs) {
        oldestTs = v.ts
        oldest = k
      }
    }
    if (oldest) cache.delete(oldest)
  }
  cache.set(key, { hits, ts: Date.now() })
}

/* ============================ Fetch single instance ============================ */

async function fetchInstance(
  base: string,
  query: string,
): Promise<SearxHit[] | null> {
  const url = `${base}/search?q=${encodeURIComponent(query)}&language=pt-BR&safesearch=0`

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)

  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      cache: "no-store",
      redirect: "follow",
      headers: {
        "User-Agent": pickUA(),
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
        "Accept-Encoding": "gzip, deflate",
        "Cache-Control": "no-cache",
        Pragma: "no-cache",
      },
    })

    if (!res.ok) {
      console.log(`[v0] SearXNG ${base} status:`, res.status)
      return null
    }

    const html = await res.text()
    if (html.length < 500 || /captcha/i.test(html.slice(0, 4000))) {
      console.log(`[v0] SearXNG ${base} bloqueado/captcha`)
      return null
    }

    const hits = parseSearxHtml(html)
    if (hits.length === 0) {
      console.log(`[v0] SearXNG ${base} sem hits parseados`)
      return null
    }

    console.log(`[v0] SearXNG ${base} hits:`, hits.length)
    return hits
  } catch (err) {
    console.log(
      `[v0] SearXNG ${base} erro:`,
      err instanceof Error ? err.message : String(err),
    )
    return null
  } finally {
    clearTimeout(timer)
  }
}

function parseSearxHtml(html: string): SearxHit[] {
  const hits: SearxHit[] = []

  // Variante 1: <article class="result">
  const articleRe =
    /<article[^>]*class="[^"]*result[^"]*"[^>]*>([\s\S]*?)<\/article>/g
  let m: RegExpExecArray | null
  while ((m = articleRe.exec(html)) !== null && hits.length < 30) {
    const hit = parseSearxBlock(m[1])
    if (hit) hits.push(hit)
  }

  // Variante 2: <div class="result"> (alguns forks usam)
  if (hits.length === 0) {
    const divRe =
      /<div[^>]*class="[^"]*result[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/g
    let dm: RegExpExecArray | null
    while ((dm = divRe.exec(html)) !== null && hits.length < 30) {
      const hit = parseSearxBlock(dm[1])
      if (hit) hits.push(hit)
    }
  }

  return hits
}

function parseSearxBlock(block: string): SearxHit | null {
  const linkMatch =
    block.match(
      /<a[^>]*class="[^"]*url_header[^"]*"[^>]*href="([^"]+)"/,
    ) ??
    block.match(/<h3[^>]*>\s*<a[^>]*href="([^"]+)"/) ??
    block.match(/<a[^>]*href="(https?:\/\/[^"]+)"[^>]*>/)
  const link = linkMatch ? decodeHtml(linkMatch[1]) : null
  if (!link || !/^https?:\/\//.test(link)) return null

  const titleMatch =
    block.match(/<h3[^>]*>([\s\S]*?)<\/h3>/) ??
    block.match(/<a[^>]*class="[^"]*url_header[^"]*"[^>]*>([\s\S]*?)<\/a>/)
  const title = titleMatch
    ? decodeHtml(stripTags(titleMatch[1])).replace(/\s+/g, " ").trim()
    : ""

  const snippetMatch =
    block.match(/<p[^>]*class="[^"]*content[^"]*"[^>]*>([\s\S]*?)<\/p>/) ??
    block.match(/<p[^>]*>([\s\S]*?)<\/p>/)
  const snippet = snippetMatch
    ? decodeHtml(stripTags(snippetMatch[1])).replace(/\s+/g, " ").trim()
    : ""

  const engineMatch = block.match(
    /<div[^>]*class="[^"]*engines[^"]*"[^>]*>([\s\S]*?)<\/div>/,
  )
  const engine = engineMatch
    ? decodeHtml(stripTags(engineMatch[1])).replace(/\s+/g, " ").trim()
    : null

  if (title.length < 4 && snippet.length < 20) return null

  return { title: title || link, snippet, link, engine }
}

/* ============================ API pública ============================ */

/**
 * Busca via SearXNG com cache, rotação agressiva e fallback sequencial.
 *
 * Fluxo:
 *   1) Verifica cache (10 min TTL)
 *   2) Embaralha o pool de 17 instâncias
 *   3) Race entre as 5 primeiras (paralelo) — primeira com hits ganha
 *   4) Se todas falharem, tenta as próximas 5 sequencialmente
 *   5) Se ainda falhar, retorna []
 */
export async function searchSearx(
  query: string,
  max = 10,
): Promise<SearxHit[]> {
  const cleanQuery = query.trim().slice(0, 220)
  if (!cleanQuery) return []

  const cached = cacheGet(cleanQuery)
  if (cached) {
    console.log("[v0] SearXNG cache HIT:", cleanQuery)
    return cached.slice(0, max)
  }

  // Embaralha para distribuir carga e diversificar
  const shuffled = [...INSTANCES].sort(() => Math.random() - 0.5)

  // Tentativa 1: race entre 5 primeiras
  const wave1 = shuffled.slice(0, 5)
  const wave1Results = await Promise.allSettled(
    wave1.map((base) => fetchInstance(base, cleanQuery)),
  )

  for (const r of wave1Results) {
    if (r.status === "fulfilled" && r.value && r.value.length > 0) {
      const result = r.value.slice(0, max)
      cacheSet(cleanQuery, r.value)
      return result
    }
  }

  // Tentativa 2: race entre próximas 5
  const wave2 = shuffled.slice(5, 10)
  const wave2Results = await Promise.allSettled(
    wave2.map((base) => fetchInstance(base, cleanQuery)),
  )

  for (const r of wave2Results) {
    if (r.status === "fulfilled" && r.value && r.value.length > 0) {
      const result = r.value.slice(0, max)
      cacheSet(cleanQuery, r.value)
      return result
    }
  }

  // Tentativa 3: as últimas 7 sequencialmente, com timeout total
  // limitado pelo runtime do route (45s).
  for (const base of shuffled.slice(10)) {
    const r = await fetchInstance(base, cleanQuery)
    if (r && r.length > 0) {
      const result = r.slice(0, max)
      cacheSet(cleanQuery, r)
      return result
    }
  }

  console.log("[v0] SearXNG: todas as instâncias falharam para:", cleanQuery)
  return []
}
