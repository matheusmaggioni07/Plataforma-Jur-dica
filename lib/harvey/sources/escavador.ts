/**
 * Escavador — Scraping da busca pública de pessoas/perfis.
 *
 *  Fonte gratuita. O Escavador mantém páginas públicas de pessoas
 *  (advogados, magistrados, partes) e processos. A SERP pública pode ser
 *  acessada sem login.
 *
 *  Endpoints públicos:
 *    - https://www.escavador.com/busca?q={query}
 *    - https://www.escavador.com/sobre/{slug}
 *
 *  Cooldown defensivo de 60s em caso de 403/429/503.
 */

const QUERY_TIMEOUT_MS = 10_000
const COOLDOWN_MS = 60_000

let cooldownUntil = 0
function isOnCooldown(): boolean {
  return Date.now() < cooldownUntil
}
function markCooldown() {
  cooldownUntil = Date.now() + COOLDOWN_MS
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

async function fetchWithTimeout(url: string): Promise<Response | null> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), QUERY_TIMEOUT_MS)
  try {
    return await fetch(url, {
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
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

export interface EscavadorHit {
  title: string
  link: string
  snippet: string
  source: string
}

export type EscavadorStatus =
  | { ok: true; hits: EscavadorHit[] }
  | { ok: false; reason: "rate_limited" | "error" | "cooldown" }

export async function searchEscavador(
  query: string,
  max = 8,
): Promise<EscavadorStatus> {
  if (isOnCooldown()) return { ok: false, reason: "cooldown" }

  const url = `https://www.escavador.com/busca?q=${encodeURIComponent(query)}`
  const res = await fetchWithTimeout(url)
  if (!res) return { ok: false, reason: "error" }
  if (res.status === 403 || res.status === 429 || res.status === 503) {
    markCooldown()
    return { ok: false, reason: "rate_limited" }
  }
  if (!res.ok) return { ok: false, reason: "error" }

  let html = ""
  try {
    html = await res.text()
  } catch {
    return { ok: false, reason: "error" }
  }

  // Captura links para perfis: /sobre/<slug>, /processos/<id>
  const linkRegex =
    /<a[^>]*href="(\/(?:sobre|processos)\/[^"#?]+)"[^>]*>([\s\S]*?)<\/a>/g
  const out: EscavadorHit[] = []
  const seen = new Set<string>()
  let m: RegExpExecArray | null

  while ((m = linkRegex.exec(html)) !== null) {
    if (out.length >= max) break
    const path = m[1]
    if (seen.has(path)) continue
    const title = decodeHtml(stripTags(m[2])).replace(/\s+/g, " ").trim()
    if (!title || title.length < 4) continue
    seen.add(path)

    const after = html.slice(
      (m.index ?? 0) + m[0].length,
      (m.index ?? 0) + m[0].length + 500,
    )
    const snippetMatch = after.match(/<p[^>]*>([\s\S]*?)<\/p>/)
    const snippet = snippetMatch
      ? decodeHtml(stripTags(snippetMatch[1])).replace(/\s+/g, " ").trim().slice(0, 280)
      : ""

    out.push({
      title,
      link: `https://www.escavador.com${path}`,
      snippet,
      source: "escavador.com",
    })
  }

  return { ok: true, hits: out }
}
