/**
 * Ross — Busca de JURISPRUDÊNCIA REAL para um tópico da estrutura.
 *
 *  Recebe o título/estratégia de um tópico e os tribunais selecionados,
 *  devolve uma lista de hits com link verificável (JusBrasil + scraping
 *  por domínio do tribunal). NUNCA inventa ementa, número de processo
 *  ou data — apenas devolve o que foi efetivamente coletado.
 */

import { NextResponse } from "next/server"
import { searchJurisprudence } from "@/lib/ross/jurisprudence"

// Múltiplas fontes em paralelo (DataJud, STF API, STJ SCON, Bing+DDG,
// JusBrasil) podem totalizar até ~25s no pior caso (cold start CNJ).
// Damos folga generosa pra que o usuário receba pelo menos uma fonte.
export const maxDuration = 45

interface Body {
  query?: string
  topicTitle?: string
  topicStrategy?: string
  tribunals?: string[]
  max?: number
}

export async function POST(req: Request) {
  let body: Body = {}
  try {
    body = (await req.json()) as Body
  } catch {
    return NextResponse.json({ error: "Payload inválido." }, { status: 400 })
  }

  // Aceita tanto `query` direta quanto deriva de title+strategy.
  const query = (
    body.query?.trim() ||
    [body.topicTitle, body.topicStrategy].filter(Boolean).join(" ").trim()
  ).trim()

  if (!query) {
    return NextResponse.json(
      { error: "Informe um termo ou título do tópico para a busca." },
      { status: 400 },
    )
  }

  const tribunals = (body.tribunals ?? []).map((t) => t.toString().toUpperCase())
  const max = Math.max(2, Math.min(10, body.max ?? 6))

  try {
    const hits = await searchJurisprudence({ query, tribunals, max })
    return NextResponse.json({ hits })
  } catch (err) {
    console.log(
      "[v0] ross jurisprudence fail:",
      err instanceof Error ? err.message : err,
    )
    return NextResponse.json({ hits: [] })
  }
}
