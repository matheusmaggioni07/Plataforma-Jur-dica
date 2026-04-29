/**
 * Harvey — Endpoint de PESQUISA PROFUNDA (streaming SSE).
 *
 *  Recebe identificação do magistrado e dispara mineração paralela em 5
 *  dimensões. Cada dimensão emite dois eventos SSE: `stage:start` e
 *  `stage:done` (com os hits coletados). Ao final emite `result` com o
 *  payload consolidado pronto para alimentar o refino.
 *
 *  Não chama IA aqui — é puramente coleta determinística com cascata de
 *  provedores (Google CSE → DuckDuckGo HTML → Wikipedia). Latência típica:
 *  6–12 segundos no caminho feliz.
 */

import {
  HARVEY_DIMENSIONS,
  type HarveyEvent,
  type HarveyResearchResult,
} from "@/lib/harvey/types"
import {
  getResearchCapabilities,
  isPremiumResearchEnabled,
  isResearchAvailable,
  searchDimension,
} from "@/lib/harvey/research"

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
        const premium = isPremiumResearchEnabled()
        const caps = getResearchCapabilities()
        const warnings: string[] = []

        // Aviso preventivo: CSE off, mas DDG/Wikipedia ainda funcionam.
        if (!premium) {
          warnings.push(
            "Mineração premium do Google CSE não está ativa — operando em modo gratuito (DuckDuckGo + Wikipedia). Para máxima precisão, configure GOOGLE_CSE_KEY e GOOGLE_CSE_CX em Vars.",
          )
          send({ type: "warning", message: warnings[0] })
        }
        if (!available) {
          // Realmente sem nada — não deve acontecer porque DDG sempre está
          // listado salvo cooldown. Mas é bom blindar.
          const msg =
            "Nenhum provedor de busca disponível agora. Aguarde alguns minutos e tente novamente."
          warnings.push(msg)
          send({ type: "warning", message: msg })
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
        const rateLimitedAccum = new Set<string>()
        let openFallbackHit = false

        // Sequencial para o usuário ver o pipeline progredindo.
        for (let i = 0; i < HARVEY_DIMENSIONS.length; i++) {
          const dim = HARVEY_DIMENSIONS[i]

          send({
            type: "stage:start",
            dimension: dim.id,
            index: i,
            total,
          })

          let hits: HarveyResearchResult["findings"][typeof dim.id] = []
          if (available) {
            const res = await searchDimension(dim.id, judge, court, matter)
            hits = res.hits
            allQueries.push(...res.queries)
            findings[dim.id] = hits
            res.rateLimited.forEach((p) => rateLimitedAccum.add(p))
            if (res.fellBackToOpen) openFallbackHit = true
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

        // Avisos pós-coleta
        if (rateLimitedAccum.has("google_cse")) {
          const msg =
            "Cota diária do Google CSE atingida (100 buscas/dia no plano free). Pesquisa concluída via DuckDuckGo. Cota reseta à 00:00 PT."
          warnings.push(msg)
          send({ type: "warning", message: msg })
        }
        if (rateLimitedAccum.has("duckduckgo")) {
          const msg =
            "DuckDuckGo aplicou rate-limit temporário neste IP. Resultados podem estar incompletos."
          warnings.push(msg)
          send({ type: "warning", message: msg })
        }
        if (totalHits === 0 && available) {
          const msg = premium
            ? `Nenhuma evidência pública encontrada sobre "${judge}" nas fontes monitoradas (CSE, DuckDuckGo, Wikipedia). Verifique a grafia exata do nome (com acentos) e o tribunal. Magistrados de instâncias inferiores ou recém-empossados podem ter pegada digital reduzida.`
            : `Nenhuma evidência pública encontrada sobre "${judge}" via DuckDuckGo + Wikipedia. Configure o Google CSE em Vars (GOOGLE_CSE_KEY + GOOGLE_CSE_CX) para acessar Lattes, ConJur, Migalhas, JOTA e tribunais oficiais.`
          warnings.push(msg)
          send({ type: "warning", message: msg })
        }
        if (openFallbackHit && totalHits > 0) {
          send({
            type: "warning",
            message:
              "Algumas dimensões usaram busca aberta com filtro de whitelist — confirme cada evidência antes de citar em peça.",
          })
        }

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
