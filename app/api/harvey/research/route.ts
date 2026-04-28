/**
 * Harvey — Endpoint de PESQUISA PROFUNDA (streaming SSE).
 *
 *  Recebe identificação do magistrado e dispara mineração paralela em 5
 *  dimensões. Cada dimensão emite dois eventos SSE: `stage:start` e
 *  `stage:done` (com os hits coletados). Ao final emite `result` com o
 *  payload consolidado pronto para alimentar o refino.
 *
 *  Não chama IA aqui — é puramente coleta determinística. Latência típica:
 *  6–10 segundos no caminho feliz.
 */

import { HARVEY_DIMENSIONS, type HarveyEvent, type HarveyHit, type HarveyResearchResult } from "@/lib/harvey/types"
import { isResearchAvailable, searchDimension } from "@/lib/harvey/research"

export const maxDuration = 60

interface RequestBody {
  judge?: string
  court?: string | null
  matter?: string | null
}

export async function POST(req: Request) {
  let body: RequestBody = {}
  try {
    body = (await req.json()) as RequestBody
  } catch {
    /* fall through — judge ausente será tratado abaixo */
  }

  const judge = (body.judge || "").trim()
  const court = body.court?.toString().trim() || null
  const matter = body.matter?.toString().trim() || null

  if (!judge) {
    return Response.json(
      { error: "Informe o magistrado para pesquisa profunda." },
      { status: 400 },
    )
  }

  const encoder = new TextEncoder()

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: HarveyEvent) => {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(event)}\n\n`),
        )
      }

      try {
        const available = isResearchAvailable()
        const warnings: string[] = []
        if (!available) {
          warnings.push(
            "Mineração jurídica desativada — adicione GOOGLE_CSE_KEY e GOOGLE_CSE_CX em Vars para habilitar pesquisa em Lattes, ConJur, Migalhas, JOTA, JusBrasil e tribunais.",
          )
          send({
            type: "warning",
            message: warnings[0],
          })
        }

        const findings: HarveyResearchResult["findings"] = {
          dna: [],
          metricas: [],
          reforma: [],
          manias: [],
          academico: [],
        }
        const allQueries: string[] = []
        const total = HARVEY_DIMENSIONS.length

        // Roda dimensões SEQUENCIALMENTE para que o usuário veja o pipeline
        // progredir etapa a etapa (em vez de tudo aparecer junto). Cada
        // dimensão internamente já paraleliza suas queries.
        for (let i = 0; i < HARVEY_DIMENSIONS.length; i++) {
          const dim = HARVEY_DIMENSIONS[i]

          send({
            type: "stage:start",
            dimension: dim.id,
            index: i,
            total,
          })

          let hits: HarveyHit[] = []
          if (available) {
            const res = await searchDimension(dim.id, judge, court, matter)
            hits = res.hits
            allQueries.push(...res.queries)
            findings[dim.id] = hits
          }

          send({
            type: "stage:done",
            dimension: dim.id,
            hits,
          })
        }

        const totalHits = Object.values(findings).reduce(
          (acc, arr) => acc + arr.length,
          0,
        )

        const result: HarveyResearchResult = {
          judge,
          court,
          matter,
          findings,
          queries: allQueries,
          warnings,
          totalHits,
          available,
        }

        send({ type: "result", result })
        controller.close()
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Erro inesperado na pesquisa."
        console.log("[v0] harvey research fatal:", message)
        send({ type: "error", message })
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  })
}
