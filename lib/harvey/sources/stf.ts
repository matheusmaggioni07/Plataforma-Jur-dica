/**
 * STF — Jurisprudência via SERP focada em domínios oficiais.
 *
 *  Por que NÃO scraping direto do portal:
 *    O portal jurisprudencia.stf.jus.br é uma SPA (Angular). `fetch`
 *    do servidor recebe apenas o shell HTML inicial sem ementas. A
 *    única maneira robusta de descobrir URLs reais de acórdãos do STF
 *    do servidor é via motor de busca (que tem o conteúdo já
 *    pré-renderizado pelo Googlebot/Bingbot e indexado).
 *
 *  Estratégia:
 *    1) Bing/DDG com `site:portal.stf.jus.br OR site:redir.stf.jus.br
 *       OR site:jurisprudencia.stf.jus.br <termos>`
 *    2) Heurística para extrair número de processo do título quando
 *       presente (HC 123456, RE 123456, ADI 1234, etc.)
 *    3) Trecho da SERP usado como snippet aproximado da ementa.
 */

import { searchSerp } from "@/lib/harvey/sources/serp"

export interface StfHit {
  title: string
  snippet: string
  link: string
  numeroProcesso: string | null
  date: string | null
  source: "stf-oficial"
}

/** Identifica número de processo do STF a partir do texto. */
function extractStfProcesso(text: string): string | null {
  const m = text.match(
    /\b(?:HC|RE|ARE|AI|MS|ADI|ADC|ADO|ADPF|RHC|MI|AC|CC|EXT|PET|RCL|SS|STA|RHC|HD|MC)\s*[\dA-Z./-]+/i,
  )
  return m ? m[0].replace(/\s+/g, " ").trim() : null
}

/** Identifica data dd/mm/aaaa em snippet/título. */
function extractDate(text: string): string | null {
  const m = text.match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/)
  return m ? `${m[1]}/${m[2]}/${m[3]}` : null
}

/**
 * Busca jurisprudência REAL do STF via SERP em domínios oficiais.
 * Retorna `[]` em qualquer falha — nunca lança.
 */
export async function searchSTF(query: string, max = 6): Promise<StfHit[]> {
  const cleanQuery = query.trim().slice(0, 220)
  if (!cleanQuery) return []

  // Combinamos os 3 domínios oficiais do STF em uma só query OR.
  // Bing aceita esse operador OR perfeitamente.
  const stfDomains = [
    "jurisprudencia.stf.jus.br",
    "portal.stf.jus.br",
    "redir.stf.jus.br",
  ]

  // Rodamos uma query por domínio (mais robusto que OR num único Bing,
  // e força Bing a indexar especificamente cada domínio).
  const lists = await Promise.all(
    stfDomains.map((d) =>
      searchSerp(cleanQuery, d, Math.max(2, Math.ceil(max / 2))).catch(
        () => [],
      ),
    ),
  )

  const allRaw = lists.flat()
  const seen = new Set<string>()
  const out: StfHit[] = []

  for (const h of allRaw) {
    if (out.length >= max) break
    if (seen.has(h.link)) continue
    seen.add(h.link)
    const text = `${h.title} ${h.snippet}`
    const numero = extractStfProcesso(text)
    const date = extractDate(text)

    out.push({
      title: numero ? `STF — ${numero}` : h.title.slice(0, 200),
      snippet: h.snippet || h.title,
      link: h.link,
      numeroProcesso: numero,
      date,
      source: "stf-oficial",
    })
  }

  console.log("[v0] STF via SERP:", out.length, "hits")
  return out
}
