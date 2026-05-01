/**
 * SERP combinado — SearXNG primário + Bing + DDG paralelos.
 *
 *  Por que SERP é central na nossa estratégia:
 *
 *   Os portais oficiais STF/STJ/TST hoje são SPAs (Angular/React) que
 *   renderizam no cliente — `fetch` do servidor recebe apenas um shell
 *   HTML vazio sem ementas. A maneira robusta de descobrir URLs reais
 *   de acórdãos hoje é via motor de busca, que tem o conteúdo já
 *   pré-renderizado (com snippet da ementa) e indexado.
 *
 *  Estratégia em camadas (todas em paralelo):
 *
 *   1) **SearXNG** (primário) — meta-buscador open source rotativo.
 *      Funciona em IPs de cloud (Vercel) onde Bing/DDG diretos são
 *      bloqueados com captcha. Agrega múltiplos motores. Sem chave.
 *
 *   2) **Bing** — fallback direto. Funciona às vezes; quando funciona
 *      tem alta qualidade. Headers de Edge convincentes.
 *
 *   3) **DuckDuckGo HTML** — fallback adicional. Decodifica `uddg=`.
 *
 *  IMPORTANTE: cada parser falha silenciosamente. Nunca lançamos.
 */

import { searchSearx } from "./searxng"

const TIMEOUT_MS = 12_000

export interface SerpHit {
  title: string
  snippet: string
  link: string
  source: "ddg" | "bing" | "searxng"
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
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) =>
      String.fromCodePoint(parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
}

function stripTags(s: string): string {
  return s.replace(/<[^>]*>/g, "")
}

const BROWSER_HEADERS_BING = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 Edg/124.0.0.0",
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7",
  "Accept-Encoding": "gzip, deflate, br",
  "sec-ch-ua":
    '"Microsoft Edge";v="124", "Chromium";v="124", "Not-A.Brand";v="99"',
  "sec-ch-ua-mobile": "?0",
  "sec-ch-ua-platform": '"Windows"',
  "Sec-Fetch-Dest": "document",
  "Sec-Fetch-Mode": "navigate",
  "Sec-Fetch-Site": "none",
  "Sec-Fetch-User": "?1",
  "Upgrade-Insecure-Requests": "1",
} as const

const BROWSER_HEADERS_DDG = {
  "User-Agent":
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Accept:
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
  "Accept-Encoding": "gzip, deflate, br",
  Referer: "https://duckduckgo.com/",
} as const

async function fetchHtml(
  url: string,
  headers: Record<string, string>,
): Promise<string | null> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      cache: "no-store",
      headers,
      redirect: "follow",
    })
    if (!res.ok) {
      console.log("[v0] SERP fetch status:", res.status, "url:", url.slice(0, 80))
      return null
    }
    return await res.text()
  } catch (err) {
    console.log(
      "[v0] SERP fetch erro:",
      err instanceof Error ? err.message : String(err),
    )
    return null
  } finally {
    clearTimeout(timer)
  }
}

/* ============================ Bing ============================ */

/**
 * Parser MUITO tolerante para o HTML do Bing. O Bing varia o markup
 * de ano em ano — capturamos múltiplos formatos conhecidos:
 *
 *   1) <li class="b_algo">  → formato clássico desktop
 *   2) <div class="b_algo"> → variantes mobile
 *   3) <div class="b_caption"> aninhado
 *   4) Resultado em "carrossel": <li class="b_ans">
 *
 * Para cada bloco buscamos: âncora principal (h2 > a OR h3 > a OR
 * primeira <a> com href absoluto não-internal), e snippet em <p>,
 * <div class="b_caption">, <span class="b_dList">.
 */
function parseBingHtml(html: string, domainFilter: string | null): SerpHit[] {
  const out: SerpHit[] = []
  const seen = new Set<string>()

  // Captura blocos <li class="b_algo"> E <div class="b_algo">.
  const blockRe =
    /<(?:li|div)[^>]*class="[^"]*\bb_algo\b[^"]*"[^>]*>([\s\S]*?)<\/(?:li|div)>\s*(?=<(?:li|div|ul|h2|nav))/g

  const collected: string[] = []
  let m: RegExpExecArray | null
  while ((m = blockRe.exec(html)) !== null) collected.push(m[1])

  // Se não pegou nenhum <li class="b_algo">, tenta parsear o HTML
  // como uma sequência mais frouxa de cabeçalhos h2 com âncoras.
  if (collected.length === 0) {
    const h2Re =
      /<h2[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>\s*<\/h2>([\s\S]{0,800})/g
    let mm: RegExpExecArray | null
    while ((mm = h2Re.exec(html)) !== null) {
      const link = mm[1]
      if (!link.startsWith("http")) continue
      if (domainFilter && !link.includes(domainFilter)) continue
      if (seen.has(link)) continue
      seen.add(link)
      const title = decodeHtml(stripTags(mm[2])).replace(/\s+/g, " ").trim()
      if (title.length < 6) continue
      const after = mm[3]
      const pMatch =
        after.match(/<p[^>]*>([\s\S]*?)<\/p>/) ??
        after.match(
          /<div[^>]*class="[^"]*b_caption[^"]*"[^>]*>([\s\S]*?)<\/div>/,
        )
      const snippet = pMatch
        ? decodeHtml(stripTags(pMatch[1]))
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 360)
        : ""
      out.push({ title, snippet, link, source: "bing" })
    }
    return out
  }

  for (const block of collected) {
    if (out.length >= 16) break
    // Âncora principal — preferimos h2 > a, depois h3 > a, depois
    // qualquer <a href="http..."> que não aponte para o próprio Bing.
    const aMatch =
      block.match(
        /<h2[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>\s*<\/h2>/,
      ) ??
      block.match(
        /<h3[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>\s*<\/h3>/,
      ) ??
      block.match(
        /<a[^>]*class="[^"]*tilk[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/,
      ) ??
      block.match(/<a[^>]*href="(https?:\/\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/)

    if (!aMatch) continue
    const link = aMatch[1]
    if (!link.startsWith("http")) continue
    if (link.includes("bing.com/")) continue
    if (link.includes("microsoft.com/")) continue
    if (domainFilter && !link.includes(domainFilter)) continue
    if (seen.has(link)) continue
    seen.add(link)

    const title = decodeHtml(stripTags(aMatch[2])).replace(/\s+/g, " ").trim()
    if (title.length < 6) continue

    // Snippet: <p>, <div class="b_caption">, <span class="b_dList">.
    const snippetMatch =
      block.match(
        /<div[^>]*class="[^"]*b_caption[^"]*"[^>]*>[\s\S]*?<p[^>]*>([\s\S]*?)<\/p>/,
      ) ??
      block.match(/<p[^>]*>([\s\S]*?)<\/p>/) ??
      block.match(
        /<div[^>]*class="[^"]*b_caption[^"]*"[^>]*>([\s\S]*?)<\/div>/,
      ) ??
      block.match(/<span[^>]*class="[^"]*b_dList[^"]*"[^>]*>([\s\S]*?)<\/span>/)
    const snippet = snippetMatch
      ? decodeHtml(stripTags(snippetMatch[1]))
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 360)
      : ""

    out.push({ title, snippet, link, source: "bing" })
  }

  return out
}

async function searchBing(
  query: string,
  domain: string | null,
  max: number,
): Promise<SerpHit[]> {
  const q = domain
    ? `site:${domain} ${query}`
    : `jurisprudência ${query}`
  // count=20 amplia recall; setlang/cc=br garantem PT-BR.
  const url = `https://www.bing.com/search?q=${encodeURIComponent(
    q,
  )}&count=20&setlang=pt-BR&cc=br&mkt=pt-BR`
  const html = await fetchHtml(url, BROWSER_HEADERS_BING)
  if (!html) return []
  const hits = parseBingHtml(html, domain)
  console.log(
    "[v0] Bing parsed:",
    hits.length,
    "hits | q=",
    q.slice(0, 80),
  )
  return hits.slice(0, max)
}

/* ============================ DuckDuckGo ============================ */

/**
 * Parser tolerante para o HTML lite do DDG. Aceita múltiplas variantes
 * do markup (`results_links`, `result__a`, `result__snippet`).
 */
function parseDuckHtml(html: string, domainFilter: string | null): SerpHit[] {
  const out: SerpHit[] = []
  const seen = new Set<string>()

  // 1) Markup canônico do html.duckduckgo.com/html/
  const resultBlockRe =
    /<div[^>]*class="[^"]*\bresult\b[^"]*"[^>]*>([\s\S]*?)<\/div>\s*(?=<div|<\/div)/g
  let mb: RegExpExecArray | null
  while ((mb = resultBlockRe.exec(html)) !== null) {
    const block = mb[1]
    const aMatch =
      block.match(
        /<a[^>]*class="[^"]*result__(?:a|title|url)[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/,
      ) ?? block.match(/<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/)
    if (!aMatch) continue

    let link = aMatch[1]
    // O DDG usa redirect via /l/?uddg=ENCODED_URL.
    const uddg = link.match(/uddg=([^&]+)/)
    if (uddg) {
      try {
        link = decodeURIComponent(uddg[1])
      } catch {
        /* mantém */
      }
    }
    if (link.startsWith("//")) link = `https:${link}`
    if (!link.startsWith("http")) continue
    if (domainFilter && !link.includes(domainFilter)) continue
    if (seen.has(link)) continue
    seen.add(link)

    const title = decodeHtml(stripTags(aMatch[2])).replace(/\s+/g, " ").trim()
    if (title.length < 6) continue

    const snippetMatch =
      block.match(
        /<(?:a|div|span)[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/(?:a|div|span)>/,
      ) ?? block.match(/<div[^>]*class="[^"]*snippet[^"]*"[^>]*>([\s\S]*?)<\/div>/)
    const snippet = snippetMatch
      ? decodeHtml(stripTags(snippetMatch[1]))
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 360)
      : ""

    out.push({ title, snippet, link, source: "ddg" })
  }

  // 2) Plano B: capta qualquer âncora absoluta no domínio alvo.
  if (out.length === 0 && domainFilter) {
    const fallbackRe = new RegExp(
      `<a[^>]*href="(https?://[^"]*${domainFilter.replace(
        /\./g,
        "\\.",
      )}[^"]*)"[^>]*>([\\s\\S]{2,200}?)<\\/a>`,
      "gi",
    )
    let mb2: RegExpExecArray | null
    while ((mb2 = fallbackRe.exec(html)) !== null && out.length < 10) {
      const link = mb2[1]
      if (seen.has(link)) continue
      seen.add(link)
      const title = decodeHtml(stripTags(mb2[2])).replace(/\s+/g, " ").trim()
      if (title.length < 6) continue
      out.push({ title, snippet: "", link, source: "ddg" })
    }
  }

  return out
}

async function searchDuck(
  query: string,
  domain: string | null,
  max: number,
): Promise<SerpHit[]> {
  const q = domain ? `site:${domain} ${query}` : `jurisprudência ${query}`
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}&kl=br-pt`
  const html = await fetchHtml(url, BROWSER_HEADERS_DDG)
  if (!html) return []
  const hits = parseDuckHtml(html, domain)
  console.log("[v0] DDG parsed:", hits.length, "hits | q=", q.slice(0, 80))
  return hits.slice(0, max)
}

/* ============================ API pública ============================ */

/* ============================ SearXNG (primário em prod) ============================ */

/**
 * Wrapper sobre `searchSearx` que aplica filtro de domínio
 * client-side. Em IPs de cloud, é a fonte que mais consistentemente
 * retorna resultados reais.
 */
async function searchViaSearx(
  query: string,
  domain: string | null,
  max: number,
): Promise<SerpHit[]> {
  const q = domain ? `site:${domain} ${query}` : query
  const raw = await searchSearx(q, max * 2).catch(() => [])

  // Pós-filtro defensivo de domínio quando especificado: alguns motores
  // que o SearXNG agrega não respeitam `site:` 100%.
  const filtered = domain
    ? raw.filter((h) => {
        try {
          const u = new URL(h.link)
          return (
            u.hostname.endsWith(domain) ||
            u.hostname === domain ||
            u.hostname.includes(`.${domain}`)
          )
        } catch {
          return false
        }
      })
    : raw

  return filtered.slice(0, max).map((h) => ({
    title: h.title,
    snippet: h.snippet,
    link: h.link,
    source: "searxng" as const,
  }))
}

/* ============================ API pública ============================ */

/**
 * Roda SearXNG + Bing + DDG em paralelo, deduplica por URL e devolve
 * no máximo `max` hits. `domain` quando definido restringe estritamente
 * os resultados àquele domínio (ex.: tjrs.jus.br).
 *
 * Ordem de prioridade no merge: SearXNG → Bing → DDG. SearXNG primeiro
 * porque é a fonte mais confiável em IPs de cloud — quando ele retorna
 * algo, costuma ser de alta qualidade. Bing/DDG diretos são fallback
 * adicional para os casos em que todas as instâncias SearXNG estão
 * fora do ar simultaneamente.
 */
export async function searchSerp(
  query: string,
  domain: string | null,
  max = 8,
): Promise<SerpHit[]> {
  const cap = Math.max(1, Math.min(20, max))
  const cleanQuery = query.trim().slice(0, 220)
  if (!cleanQuery) return []

  const [searx, bing, ddg] = await Promise.all([
    searchViaSearx(cleanQuery, domain, cap).catch(() => [] as SerpHit[]),
    searchBing(cleanQuery, domain, cap).catch(() => [] as SerpHit[]),
    searchDuck(cleanQuery, domain, cap).catch(() => [] as SerpHit[]),
  ])

  const seen = new Set<string>()
  const merged: SerpHit[] = []
  // SearXNG primeiro (mais confiável em cloud), depois Bing, depois DDG.
  for (const h of [...searx, ...bing, ...ddg]) {
    if (seen.has(h.link)) continue
    seen.add(h.link)
    merged.push(h)
    if (merged.length >= cap) break
  }
  console.log(
    "[v0] SERP merged:",
    merged.length,
    "hits | searxng:",
    searx.length,
    "bing:",
    bing.length,
    "ddg:",
    ddg.length,
  )
  return merged
}
