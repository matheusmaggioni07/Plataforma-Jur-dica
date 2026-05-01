/**
 * TST — Jurisprudência via SERP focada em domínios oficiais.
 *
 *  Por que NÃO scraping direto do portal TST:
 *    `jurisprudencia.tst.jus.br` é uma SPA — fetch do servidor recebe
 *    apenas um shell HTML vazio. Os hits só aparecem quando o JS roda
 *    no cliente, o que não acontece em ambiente Node.
 *
 *  Estratégia:
 *    1) Bing/DDG com `site:tst.jus.br <termos>` cobrindo subdomínios
 *       (jurisprudencia.tst.jus.br, www.tst.jus.br, dejt.tst.jus.br).
 *    2) Heurística para extrair número de processo trabalhista
 *       (RR-, AIRR-, ED-RR-, Ag-AIRR-, AgR-AIRR-, etc.).
 */

import { searchSerp } from "@/lib/harvey/sources/serp"

export interface TstHit {
  title: string
  snippet: string
  link: string
  numeroProcesso: string | null
  date: string | null
  source: "tst-oficial"
}

function extractTstProcesso(text: string): string | null {
  const m =
    text.match(
      /\b(?:Ag|ED|AIRR|AgInt|RR|RO|ED-RR|Ag-AIRR|Ag-ED-AIRR|AgR-AIRR|TST-Ag|RR-A)[\s-]*\d[\d.\-/]+/i,
    ) ?? text.match(/\b\d{4,7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}\b/)
  return m ? m[0].replace(/\s+/g, " ").trim() : null
}

function extractDate(text: string): string | null {
  const m = text.match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/)
  return m ? `${m[1]}/${m[2]}/${m[3]}` : null
}

export async function searchTST(query: string, max = 6): Promise<TstHit[]> {
  const cleanQuery = query.trim().slice(0, 220)
  if (!cleanQuery) return []

  const tstDomains = [
    "jurisprudencia.tst.jus.br",
    "www.tst.jus.br",
    "tst.jus.br",
  ]

  const lists = await Promise.all(
    tstDomains.map((d) =>
      searchSerp(cleanQuery, d, Math.max(2, Math.ceil(max / 2))).catch(
        () => [],
      ),
    ),
  )

  const allRaw = lists.flat()
  const seen = new Set<string>()
  const out: TstHit[] = []

  for (const h of allRaw) {
    if (out.length >= max) break
    if (seen.has(h.link)) continue
    seen.add(h.link)
    const text = `${h.title} ${h.snippet}`
    const numero = extractTstProcesso(text)
    const date = extractDate(text)

    out.push({
      title: numero ? `TST — ${numero}` : h.title.slice(0, 200),
      snippet: h.snippet || h.title,
      link: h.link,
      numeroProcesso: numero,
      date,
      source: "tst-oficial",
    })
  }

  console.log("[v0] TST via SERP:", out.length, "hits")
  return out
}
