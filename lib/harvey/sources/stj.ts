/**
 * STJ — Jurisprudência via SERP focada em domínios oficiais.
 *
 *  Por que NÃO scraping direto do SCON:
 *    O SCON exige cookies de sessão JSP que mudam dinamicamente. Em
 *    `fetch` sem sessão, o portal frequentemente retorna página de
 *    erro/redirect. Além disso, os blocos `<div class="documento">`
 *    são preenchidos por JavaScript no cliente.
 *
 *  Estratégia:
 *    1) Bing/DDG com `site:scon.stj.jus.br OR site:processo.stj.jus.br
 *       OR site:stj.jus.br <termos>`
 *    2) Heurística para extrair siglas processuais (REsp, AgRg, HC, MS,
 *       AREsp, AgInt, EREsp, RHC, RMS, CC) e número.
 *    3) Snippet do Bing/DDG já costuma trazer o início da ementa.
 */

import { searchSerp } from "@/lib/harvey/sources/serp"

export interface StjHit {
  title: string
  snippet: string
  link: string
  numeroProcesso: string | null
  date: string | null
  source: "stj-oficial"
}

function extractStjProcesso(text: string): string | null {
  // Formatos: "REsp 1.234.567/SP", "AgInt no AREsp 1234.567/RS",
  // "HC 123456-78.2024.3.00.0000".
  const m =
    text.match(
      /\b(?:REsp|AREsp|AgInt|AgRg|HC|MS|RHC|RMS|EREsp|EAREsp|CC|RHC|MS|EDcl|RE no)\s*[\dA-Z./-]+/i,
    ) ?? text.match(/\b\d{4,7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}\b/)
  return m ? m[0].replace(/\s+/g, " ").trim() : null
}

function extractDate(text: string): string | null {
  const m = text.match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/)
  return m ? `${m[1]}/${m[2]}/${m[3]}` : null
}

/**
 * Busca jurisprudência REAL do STJ via SERP em domínios oficiais.
 */
export async function searchSTJ(query: string, max = 6): Promise<StjHit[]> {
  const cleanQuery = query.trim().slice(0, 220)
  if (!cleanQuery) return []

  const stjDomains = [
    "scon.stj.jus.br",
    "processo.stj.jus.br",
    "stj.jus.br",
  ]

  const lists = await Promise.all(
    stjDomains.map((d) =>
      searchSerp(cleanQuery, d, Math.max(2, Math.ceil(max / 2))).catch(
        () => [],
      ),
    ),
  )

  const allRaw = lists.flat()
  const seen = new Set<string>()
  const out: StjHit[] = []

  for (const h of allRaw) {
    if (out.length >= max) break
    if (seen.has(h.link)) continue
    seen.add(h.link)
    const text = `${h.title} ${h.snippet}`
    const numero = extractStjProcesso(text)
    const date = extractDate(text)

    out.push({
      title: numero ? `STJ — ${numero}` : h.title.slice(0, 200),
      snippet: h.snippet || h.title,
      link: h.link,
      numeroProcesso: numero,
      date,
      source: "stj-oficial",
    })
  }

  console.log("[v0] STJ via SERP:", out.length, "hits")
  return out
}
