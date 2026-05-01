/**
 * SERP combinado (DuckDuckGo HTML + Bing) — fallback robusto para
 * `site:dominio.jus.br <termos>` em qualquer tribunal oficial.
 *
 *  Estratégia:
 *   1) DuckDuckGo HTML lite (pouco bloqueia tráfego de servidor),
 *   2) Bing Web (mais resiliente quando DDG retorna captcha).
 *
 *  Cada parser tem regex defensiva: aceita variações no markup e cai
 *  silenciosamente em qualquer falha. As duas fontes rodam em paralelo
 *  e os resultados são deduplicados por URL absoluta.
 */

const TIMEOUT_MS = 10_000

export interface SerpHit {
  title: string
  snippet: string
  link: string
  source: "ddg" | "bing"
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

async function fetchHtml(url: string): Promise<string | null> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      cache: "no-store",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
      },
    })
    if (!res.ok) return null
    return await res.text()
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/* ============================ DuckDuckGo ============================ */

/**
 * Parser tolerante para o HTML lite do DDG. Em vez de exigir o markup
 * `result__a` + `result__snippet` em sequência (que mudou ao longo do
 * tempo), capturamos quaisquer âncoras `class="result__..."` e o
 * snippet do bloco `result__body` que vier logo após.
 */
function parseDuckHtml(html: string, domainFilter: string | null): SerpHit[] {
  const out: SerpHit[] = []
  const seen = new Set<string>()

  // Captura cada bloco <div class="result results_links...">.
  const resultBlockRe =
    /<div[^>]*class="[^"]*result(?:\s[^"]*results_links)?[^"]*"[^>]*>([\s\S]*?)<\/div>\s*(?=<div|<\/div)/g
  let mb: RegExpExecArray | null
  while ((mb = resultBlockRe.exec(html)) !== null) {
    const block = mb[1]
    const aMatch = block.match(
      /<a[^>]*class="[^"]*result__(?:a|title|url)[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/,
    )
    if (!aMatch) continue

    let link = aMatch[1]
    const uddg = link.match(/uddg=([^&]+)/)
    if (uddg) {
      try {
        link = decodeURIComponent(uddg[1])
      } catch {
        /* mantém */
      }
    }
    if (!link.startsWith("http")) continue
    if (domainFilter && !link.includes(domainFilter)) continue
    if (seen.has(link)) continue
    seen.add(link)

    const title = decodeHtml(stripTags(aMatch[2])).replace(/\s+/g, " ").trim()
    if (title.length < 6) continue

    const snippetMatch = block.match(
      /<(?:a|div|span)[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/(?:a|div|span)>/,
    )
    const snippet = snippetMatch
      ? decodeHtml(stripTags(snippetMatch[1]))
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 320)
      : ""

    out.push({ title, snippet, link, source: "ddg" })
  }

  // Plano B — se o regex acima falhar (markup mudou), capta qualquer
  // âncora absoluta para o domínio alvo.
  if (out.length === 0 && domainFilter) {
    const fallbackRe = new RegExp(
      `<a[^>]*href="(https?://[^"]*${domainFilter.replace(
        /\./g,
        "\\.",
      )}[^"]*)"[^>]*>([\\s\\S]*?)<\\/a>`,
      "gi",
    )
    let mb2: RegExpExecArray | null
    while ((mb2 = fallbackRe.exec(html)) !== null && out.length < 8) {
      const link = mb2[1]
      if (seen.has(link)) continue
      seen.add(link)
      const title = decodeHtml(stripTags(mb2[2]))
        .replace(/\s+/g, " ")
        .trim()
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
  const q = domain
    ? `site:${domain} jurisprudência ${query}`
    : `jurisprudência ${query}`
  const url = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`
  const html = await fetchHtml(url)
  if (!html) return []
  return parseDuckHtml(html, domain).slice(0, max)
}

/* ============================ Bing ============================ */

function parseBingHtml(html: string, domainFilter: string | null): SerpHit[] {
  const out: SerpHit[] = []
  const seen = new Set<string>()

  // Cada hit do Bing está dentro de <li class="b_algo"> com
  // <h2><a href="...">title</a></h2> e <p>...snippet...</p>.
  const liRe = /<li[^>]*class="[^"]*b_algo[^"]*"[^>]*>([\s\S]*?)<\/li>/g
  let m: RegExpExecArray | null
  while ((m = liRe.exec(html)) !== null) {
    const li = m[1]
    const aMatch = li.match(
      /<h2[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>\s*<\/h2>/,
    )
    if (!aMatch) continue
    const link = aMatch[1]
    if (!link.startsWith("http")) continue
    if (domainFilter && !link.includes(domainFilter)) continue
    if (seen.has(link)) continue
    seen.add(link)

    const title = decodeHtml(stripTags(aMatch[2])).replace(/\s+/g, " ").trim()
    if (title.length < 6) continue

    const pMatch = li.match(/<p[^>]*>([\s\S]*?)<\/p>/)
    const snippet = pMatch
      ? decodeHtml(stripTags(pMatch[1]))
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 320)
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
    ? `site:${domain} jurisprudência ${query}`
    : `jurisprudência ${query}`
  const url = `https://www.bing.com/search?q=${encodeURIComponent(
    q,
  )}&setlang=pt-BR&cc=br`
  const html = await fetchHtml(url)
  if (!html) return []
  return parseBingHtml(html, domain).slice(0, max)
}

/* ============================ API pública ============================ */

/**
 * Roda DDG e Bing em paralelo, deduplica por URL e devolve no máximo
 * `max` hits. `domain` quando definido restringe estritamente os
 * resultados àquele domínio (ex.: tjrs.jus.br).
 */
export async function searchSerp(
  query: string,
  domain: string | null,
  max = 6,
): Promise<SerpHit[]> {
  const cap = Math.max(1, Math.min(12, max))
  const cleanQuery = query.trim().slice(0, 220)
  if (!cleanQuery) return []

  const [ddg, bing] = await Promise.all([
    searchDuck(cleanQuery, domain, cap).catch(() => [] as SerpHit[]),
    searchBing(cleanQuery, domain, cap).catch(() => [] as SerpHit[]),
  ])

  const seen = new Set<string>()
  const merged: SerpHit[] = []
  // Bing primeiro (geralmente devolve resultados mais limpos para `site:`).
  for (const h of [...bing, ...ddg]) {
    if (seen.has(h.link)) continue
    seen.add(h.link)
    merged.push(h)
    if (merged.length >= cap) break
  }
  return merged
}
