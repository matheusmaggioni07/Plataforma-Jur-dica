/**
 * JusBrasil — Scraping da SERP pública de jurisprudência.
 *
 *  Fonte gratuita e pública. O JusBrasil oferece páginas web públicas
 *  com listagem de jurisprudência por nome de magistrado/parte/relator.
 *
 *  Estratégia: GET na página de busca pública e parsing dos blocos de
 *  resultado (sem dependência de DOM, regex defensiva). Sem cota oficial,
 *  apenas rate-limit por IP em caso de abuso.
 *
 *  Endpoints públicos:
 *    - https://www.jusbrasil.com.br/jurisprudencia/busca?q={query}
 *    - https://www.jusbrasil.com.br/busca?q={query}
 *
 *  Cooldown defensivo de 60s em caso de 403/429/503.
 */

const QUERY_TIMEOUT_MS = 10_000

/**
 * Cooldown LOCAL (e curto) para evitar spam consecutivo. Antes era
 * global e por 60s, o que penalizava todos os usuários por causa de
 * um único 403. Agora o cooldown é apenas para a chamada subsequente
 * imediata e expira em 8s — tempo suficiente para a tela do usuário
 * atualizar com hits de outras fontes.
 */
const COOLDOWN_MS = 8_000

let cooldownUntil = 0
function isOnCooldown(): boolean {
  if (Date.now() >= cooldownUntil) return false
  return true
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

export interface JusBrasilHit {
  title: string
  link: string
  snippet: string
  source: string
}

export type JusBrasilStatus =
  | { ok: true; hits: JusBrasilHit[] }
  | { ok: false; reason: "rate_limited" | "error" | "cooldown" }

/**
 * Busca jurisprudência pelo nome do magistrado. Combina dois endpoints
 * (jurisprudência + busca geral) para maximizar coleta.
 */
export async function searchJusBrasil(
  query: string,
  max = 8,
): Promise<JusBrasilStatus> {
  if (isOnCooldown()) return { ok: false, reason: "cooldown" }

  const endpoints = [
    `https://www.jusbrasil.com.br/jurisprudencia/busca?q=${encodeURIComponent(query)}`,
    `https://www.jusbrasil.com.br/busca?q=${encodeURIComponent(query)}`,
  ]

  const out: JusBrasilHit[] = []
  let anyOk = false

  for (const url of endpoints) {
    if (out.length >= max) break

    const res = await fetchWithTimeout(url)
    if (!res) continue
    if (res.status === 403 || res.status === 429 || res.status === 503) {
      markCooldown()
      // Se já temos algo de outro endpoint, devolve ok com o que tem.
      if (out.length > 0) break
      return { ok: false, reason: "rate_limited" }
    }
    if (!res.ok) continue
    anyOk = true

    let html = ""
    try {
      html = await res.text()
    } catch {
      continue
    }

    // Estratégia 1: blocos com data-testid="search-result-card" (versão atual)
    const cardRegex =
      /<a[^>]*href="(\/(?:jurisprudencia|noticias|artigos)\/[^"#]+)"[^>]*>([\s\S]*?)<\/a>/g
    let match: RegExpExecArray | null
    const seen = new Set<string>()
    while ((match = cardRegex.exec(html)) !== null) {
      if (out.length >= max) break
      const path = match[1]
      const title = decodeHtml(stripTags(match[2])).replace(/\s+/g, " ").trim()
      if (!title || title.length < 8) continue
      if (seen.has(path)) continue
      seen.add(path)

      const fullLink = `https://www.jusbrasil.com.br${path}`
      // Tenta capturar snippet próximo (200 chars depois do </a>)
      const after = html.slice(
        (match.index ?? 0) + match[0].length,
        (match.index ?? 0) + match[0].length + 600,
      )
      const snippetMatch = after.match(/<p[^>]*>([\s\S]*?)<\/p>/)
      const snippet = snippetMatch
        ? decodeHtml(stripTags(snippetMatch[1])).replace(/\s+/g, " ").trim().slice(0, 280)
        : ""

      out.push({
        title,
        link: fullLink,
        snippet,
        source: "jusbrasil.com.br",
      })
    }
  }

  if (!anyOk && out.length === 0) return { ok: false, reason: "error" }
  return { ok: true, hits: out }
}
