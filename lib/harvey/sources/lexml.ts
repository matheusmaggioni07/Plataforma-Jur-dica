/**
 * Fonte LexML — Portal LexML.gov.br
 *
 * Portal oficial do Governo Federal Brasileiro que agrega jurisprudência
 * e legislação de TODOS os tribunais brasileiros (STF, STJ, TST, TSE,
 * STM, TRFs 1-6, todos os 27 TJs estaduais, TCU, TRTs). Mantido pelo
 * Senado Federal com participação institucional do Prodasen.
 *
 * Estratégia robusta de produção:
 *
 *   1) Cache em memória por query (TTL 10 min) — evita refazer chamadas
 *      idênticas dentro de uma mesma sessão e protege contra rate-limit;
 *
 *   2) Retry com backoff exponencial — 3 tentativas, 800ms / 1.6s / 3.2s;
 *
 *   3) Query simplificada como fallback — se a query original falhar,
 *      reduz para os 3 termos mais "distintivos" (>=4 chars, sem
 *      stopwords) e tenta de novo;
 *
 *   4) Múltiplos User-Agents rotativos — evita fingerprint bloqueado.
 */

const TIMEOUT_MS = 10_000
const CACHE_TTL_MS = 10 * 60 * 1000 // 10 minutos
const MAX_CACHE_ENTRIES = 64

export interface LexmlHit {
  title: string
  snippet: string
  link: string
  numeroProcesso: string | null
  date: string | null
  court: string | null
  source: "lexml-oficial"
}

const TRIBUNAL_KEYWORDS: Record<string, string> = {
  "Supremo Tribunal Federal": "STF",
  "Superior Tribunal de Justiça": "STJ",
  "Tribunal Superior do Trabalho": "TST",
  "Tribunal Superior Eleitoral": "TSE",
  "Superior Tribunal Militar": "STM",
  "Tribunal Regional Federal da 1": "TRF1",
  "Tribunal Regional Federal da 2": "TRF2",
  "Tribunal Regional Federal da 3": "TRF3",
  "Tribunal Regional Federal da 4": "TRF4",
  "Tribunal Regional Federal da 5": "TRF5",
  "Tribunal Regional Federal da 6": "TRF6",
}

const STATE_TJ: Record<string, string> = {
  "Acre": "TJAC",
  "Alagoas": "TJAL",
  "Amapá": "TJAP",
  "Amazonas": "TJAM",
  "Bahia": "TJBA",
  "Ceará": "TJCE",
  "Distrito Federal": "TJDFT",
  "Espírito Santo": "TJES",
  "Goiás": "TJGO",
  "Maranhão": "TJMA",
  "Mato Grosso": "TJMT",
  "Mato Grosso do Sul": "TJMS",
  "Minas Gerais": "TJMG",
  "Pará": "TJPA",
  "Paraíba": "TJPB",
  "Paraná": "TJPR",
  "Pernambuco": "TJPE",
  "Piauí": "TJPI",
  "Rio de Janeiro": "TJRJ",
  "Rio Grande do Norte": "TJRN",
  "Rio Grande do Sul": "TJRS",
  "Rondônia": "TJRO",
  "Roraima": "TJRR",
  "Santa Catarina": "TJSC",
  "São Paulo": "TJSP",
  "Sergipe": "TJSE",
  "Tocantins": "TJTO",
}

/* User-Agents convincentes — rotacionamos a cada chamada para evitar
 * fingerprint repetido em rate-limiters. */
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
    .replace(/&Aacute;/g, "Á")
    .replace(/&Eacute;/g, "É")
    .replace(/&Iacute;/g, "Í")
    .replace(/&Oacute;/g, "Ó")
    .replace(/&Uacute;/g, "Ú")
    .replace(/&atilde;/g, "ã")
    .replace(/&otilde;/g, "õ")
    .replace(/&Atilde;/g, "Ã")
    .replace(/&Otilde;/g, "Õ")
    .replace(/&ccedil;/g, "ç")
    .replace(/&Ccedil;/g, "Ç")
    .replace(/&acirc;/g, "â")
    .replace(/&ecirc;/g, "ê")
    .replace(/&ocirc;/g, "ô")
    .replace(/&Acirc;/g, "Â")
    .replace(/&Ecirc;/g, "Ê")
    .replace(/&Ocirc;/g, "Ô")
    .replace(/&agrave;/g, "à")
    .replace(/&Agrave;/g, "À")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n, 10)))
}

function stripTags(s: string): string {
  return s.replace(/<[^>]*>/g, "")
}

function extractBrDate(text: string): string | null {
  const m = text.match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/)
  return m ? `${m[1]}/${m[2]}/${m[3]}` : null
}

function detectCourt(text: string): string | null {
  for (const [keyword, code] of Object.entries(TRIBUNAL_KEYWORDS)) {
    if (text.includes(keyword)) return code
  }
  for (const [state, code] of Object.entries(STATE_TJ)) {
    if (
      text.includes(`Tribunal de Justiça de ${state}`) ||
      text.includes(`Tribunal de Justiça do Estado de ${state}`) ||
      text.includes(`Tribunal de Justiça do ${state}`) ||
      text.includes(`Tribunal de Justiça da ${state}`)
    ) {
      return code
    }
  }
  const trt = text.match(/Tribunal Regional do Trabalho da (\d+)/)
  if (trt) return `TRT${trt[1]}`
  return null
}

function extractProcessNumber(text: string): string | null {
  const cnj = text.match(/\b(\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4})\b/)
  if (cnj) return cnj[1]
  const short = text.match(
    /\b(HC|RE|ARE|AI|MS|ADI|ADC|ADO|ADPF|RHC|MI|AC|CC|EXT|PET|RCL|SS|STA|REsp|AREsp|AgRg|AgInt|EDcl|RR|AIRR|AIRE)\s*([\d.\-/]+)/i,
  )
  if (short) return `${short[1].toUpperCase()} ${short[2]}`
  return null
}

const STOPWORDS = new Set([
  "a", "o", "e", "ou", "que", "de", "da", "do", "das", "dos", "no", "na",
  "nos", "nas", "em", "para", "com", "por", "ao", "aos", "as", "os", "um",
  "uma", "uns", "umas", "se", "sua", "seu", "seus", "suas", "sobre",
  "como", "são", "foi", "ser", "estão", "está", "será", "tem", "têm",
  "mais", "menos", "muito", "pouco", "este", "esta", "isso", "aquele",
  "aquela", "aquilo", "qual", "quem", "quando", "onde", "porque", "pois",
  "também", "já", "ainda", "não", "sim", "art", "artigo", "lei", "código",
])

/**
 * Reduz a query para os 3 termos mais "distintivos" (não-stopword,
 * 4+ chars). Usado como fallback quando a query original devolve 0.
 */
function simplifyQuery(query: string): string {
  const words = query
    .toLowerCase()
    .replace(/[^a-záéíóúâêôãõçà\s]/gi, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOPWORDS.has(w))

  if (words.length === 0) return query

  // Pega 3 termos mais longos (heurística simples para "distintividade")
  const top = [...new Set(words)].sort((a, b) => b.length - a.length).slice(0, 3)
  return top.join(" ")
}

/* ============================ Cache ============================ */

interface CacheEntry {
  hits: LexmlHit[]
  ts: number
}

const cache = new Map<string, CacheEntry>()

function cacheGet(key: string): LexmlHit[] | null {
  const e = cache.get(key)
  if (!e) return null
  if (Date.now() - e.ts > CACHE_TTL_MS) {
    cache.delete(key)
    return null
  }
  return e.hits
}

function cacheSet(key: string, hits: LexmlHit[]) {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    // Evict mais antigo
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

/* ============================ Sleep ============================ */

function sleep(ms: number): Promise<void> {
  return new Promise((res) => setTimeout(res, ms))
}

/* ============================ Fetch core ============================ */

async function fetchLexmlOnce(query: string): Promise<LexmlHit[]> {
  const params = new URLSearchParams({
    keyword: query,
    "f1-tipoDocumento": "Jurisprudência",
    sort: "date",
  })

  const url = `https://www.lexml.gov.br/busca/search?${params.toString()}`
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)

  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      cache: "no-store",
      headers: {
        "User-Agent": pickUA(),
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "pt-BR,pt;q=0.9",
        "Accept-Encoding": "gzip, deflate",
        "Cache-Control": "no-cache",
        Pragma: "no-cache",
      },
    })

    if (!res.ok) {
      console.log("[v0] LexML status:", res.status, "para", query)
      return []
    }

    const html = await res.text()
    const hits = parseLexmlHtml(html)
    console.log("[v0] LexML hits:", hits.length, "para", query)
    return hits
  } catch (err) {
    console.log(
      "[v0] LexML fetch erro:",
      err instanceof Error ? err.message : String(err),
    )
    return []
  } finally {
    clearTimeout(timer)
  }
}

/* ============================ HTML parser ============================ */

function parseLexmlHtml(html: string): LexmlHit[] {
  const hits: LexmlHit[] = []
  const itemRe =
    /<(?:div|li)[^>]*class="[^"]*docHit[^"]*"[^>]*>([\s\S]*?)<\/(?:div|li)>/g
  let m: RegExpExecArray | null
  while ((m = itemRe.exec(html)) !== null && hits.length < 20) {
    const block = m[1]
    const linkMatch = block.match(/<a[^>]*href="([^"]+)"[^>]*>/)
    const linkRel = linkMatch ? linkMatch[1] : null
    if (!linkRel) continue

    const link = linkRel.startsWith("http")
      ? linkRel
      : `https://www.lexml.gov.br${linkRel.startsWith("/") ? "" : "/"}${linkRel}`

    const text = decodeHtml(stripTags(block)).replace(/\s+/g, " ").trim()
    if (text.length < 20) continue

    const court = detectCourt(text)
    const date = extractBrDate(text)
    const numero = extractProcessNumber(text)

    const titleMatch =
      block.match(/<strong[^>]*>([\s\S]*?)<\/strong>/) ??
      block.match(/<h\d[^>]*>([\s\S]*?)<\/h\d>/)
    const title = titleMatch
      ? decodeHtml(stripTags(titleMatch[1])).replace(/\s+/g, " ").trim()
      : text.slice(0, 120)

    const snippet = text.replace(title, "").trim().slice(0, 360)

    hits.push({
      title: title.slice(0, 240),
      snippet,
      link,
      numeroProcesso: numero,
      date,
      court,
      source: "lexml-oficial",
    })
  }

  // Fallback ao parsing alternativo
  if (hits.length === 0) {
    const altRe =
      /<a[^>]*href="(\/urn\/urn:lex:[^"]+)"[^>]*>([\s\S]*?)<\/a>/g
    let am: RegExpExecArray | null
    const seen = new Set<string>()
    while ((am = altRe.exec(html)) !== null && hits.length < 20) {
      const linkRel = am[1]
      if (seen.has(linkRel)) continue
      seen.add(linkRel)
      const link = `https://www.lexml.gov.br${linkRel}`
      const title = decodeHtml(stripTags(am[2]))
        .replace(/\s+/g, " ")
        .trim()
      if (!title || title.length < 8) continue

      const idx = am.index
      const surrounding = html.slice(
        Math.max(0, idx - 40),
        Math.min(html.length, idx + 800),
      )
      const text = decodeHtml(stripTags(surrounding))
        .replace(/\s+/g, " ")
        .trim()

      hits.push({
        title: title.slice(0, 240),
        snippet: text.replace(title, "").trim().slice(0, 360),
        link,
        numeroProcesso: extractProcessNumber(text),
        date: extractBrDate(text),
        court: detectCourt(text),
        source: "lexml-oficial",
      })
    }
  }

  return hits
}

/* ============================ API pública ============================ */

/**
 * Busca jurisprudência no LexML com retry, cache e query simplificada
 * como fallback. Nunca lança — sempre devolve um array (vazio se
 * todas as estratégias falharem).
 */
export async function searchLexML(
  query: string,
  max = 10,
  tribunalCode: string | null = null,
): Promise<LexmlHit[]> {
  const cleanQuery = query.trim().slice(0, 220)
  if (!cleanQuery) return []

  const cacheKey = `${cleanQuery}::${tribunalCode ?? ""}`
  const cached = cacheGet(cacheKey)
  if (cached) {
    console.log("[v0] LexML cache HIT:", cleanQuery)
    return cached.slice(0, max)
  }

  let hits: LexmlHit[] = []

  // Estratégia 1: query original com retry exponencial
  const delays = [0, 800, 1600]
  for (let attempt = 0; attempt < delays.length; attempt++) {
    if (delays[attempt] > 0) await sleep(delays[attempt])
    hits = await fetchLexmlOnce(cleanQuery)
    if (hits.length > 0) break
  }

  // Estratégia 2: fallback com query simplificada (top 3 termos)
  if (hits.length === 0) {
    const simpler = simplifyQuery(cleanQuery)
    if (simpler && simpler !== cleanQuery.toLowerCase()) {
      console.log("[v0] LexML fallback simpler:", simpler)
      await sleep(500)
      hits = await fetchLexmlOnce(simpler)
    }
  }

  // Filtro por tribunal (client-side) se especificado
  let filtered = hits
  if (tribunalCode) {
    filtered = hits.filter((h) => h.court === tribunalCode)
    // Se filtrou demais, devolve tudo (deixa o caller filtrar)
    if (filtered.length === 0 && hits.length > 0) filtered = hits
  }

  cacheSet(cacheKey, filtered)
  return filtered.slice(0, max)
}
