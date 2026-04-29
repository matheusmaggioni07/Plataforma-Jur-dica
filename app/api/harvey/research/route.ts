/**
 * Harvey — Endpoint de PESQUISA PROFUNDA (streaming SSE).
 *
 *  Recebe identificação do magistrado e dispara mineração paralela em 5
 *  dimensões. Cada dimensão emite dois eventos SSE: `stage:start` e
 *  `stage:done` (com os hits coletados). Ao final emite `result` com o
 *  payload consolidado pronto para alimentar o refino.
 *
 *  Não chama IA aqui — é puramente coleta determinística sobre fontes
 *  públicas brasileiras NATIVAS (DataJud do CNJ, JusBrasil, Escavador)
 *  reforçada por CSE/DDG/Wikipedia. Latência típica: 6–12 segundos.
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
        // Capacidades pormenorizadas — não enviadas mas úteis para futuro
        // diagnóstico via /api/harvey/diagnostic
        void getResearchCapabilities()
        const warnings: string[] = []

        // Não avisamos mais "CSE off" como se fosse problema: o Harvey
        // tem 4 passes (fontes diretas + multi-engine + queries abertas
        // + contexto estrutural), funcionando 100% sem CSE/Brave. O CSE
        // é apenas um acelerador opcional.
        if (!available) {
          const msg =
            "Todos os engines de busca estão temporariamente indisponíveis. As fontes diretas (DataJud CNJ, JusBrasil, Lattes, Escavador) ainda foram consultadas para garantir baseline mínimo."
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
        const directSourcesUsed = new Set<string>()
        let openFallbackHit = false
        let structuralContextHit = false

        // Sequencial para o usuário ver o pipeline progredindo.
        for (let i = 0; i < HARVEY_DIMENSIONS.length; i++) {
          const dim = HARVEY_DIMENSIONS[i]

          send({
            type: "stage:start",
            dimension: dim.id,
            index: i,
            total,
          })

          // searchDimension agora SEMPRE retorna algo: Pass 0 (fontes
          // diretas) garante baseline; Pass 3 (contexto estrutural) é
          // o último recurso quando tudo zerou.
          const res = await searchDimension(dim.id, judge, court, matter)
          findings[dim.id] = res.hits
          allQueries.push(...res.queries)
          res.rateLimited.forEach((p) => rateLimitedAccum.add(p))
          res.directSourcesUsed.forEach((s) => directSourcesUsed.add(s))
          if (res.fellBackToOpen) openFallbackHit = true
          if (res.usedStructuralContext) structuralContextHit = true

          send({
            type: "stage:done",
            dimension: dim.id,
            hits: res.hits,
          })
        }

        const totalHits = Object.values(findings).reduce(
          (acc, arr) => acc + arr.length,
          0,
        )

        // Avisos pós-coleta — informativos, não alarmantes
        if (directSourcesUsed.size > 0) {
          send({
            type: "warning",
            message: `Fontes diretas consultadas: ${Array.from(directSourcesUsed).join(", ")}.`,
          })
        }
        if (rateLimitedAccum.has("google_cse")) {
          // Não é mais um "alerta" — só uma nota: outros engines cobriram
          send({
            type: "warning",
            message:
              "Cota diária do Google CSE atingida — pesquisa coberta por SearXNG/Qwant/Bing/DDG e fontes diretas. Cota CSE reseta à 00:00 PT.",
          })
        }
        if (structuralContextHit) {
          const msg = `Pegada digital pública reduzida para "${judge}". Algumas dimensões foram preenchidas com contexto institucional do tribunal/órgão informados — o Harvey vai inferir perfil baseado em posição estrutural e cânone jurídico da matéria.`
          warnings.push(msg)
          send({ type: "warning", message: msg })
        } else if (totalHits === 0) {
          // Caso extremo (não deve ocorrer com Pass 3 ativo, mas blindamos)
          const msg = `Nenhuma evidência específica capturada para "${judge}". Verifique a grafia exata (com acentos) e tente novamente.`
          warnings.push(msg)
          send({ type: "warning", message: msg })
        }
        if (openFallbackHit && totalHits > 0 && !structuralContextHit) {
          send({
            type: "warning",
            message:
              "Algumas dimensões usaram busca aberta com filtro de whitelist — confirme cada evidência antes de citar em peça.",
          })
        }
        const allQueries: string[] = []
        const total = HARVEY_DIMENSIONS.length
        const rateLimitedAccum = new Set<string>()
        const brSourcesRateLimitedAccum = new Set<string>()
        let openFallbackHit = false

        for (let i = 0; i < HARVEY_DIMENSIONS.length; i++) {
          const dim = HARVEY_DIMENSIONS[i]

          send({
            type: "stage:start",
            dimension: dim.id,
            index: i,
            total,
          })

          const res = await searchDimension(dim.id, judge, court, matter)
          findings[dim.id] = res.hits
          allQueries.push(...res.queries)
          res.rateLimited.forEach((p) => rateLimitedAccum.add(p))
          res.brSourcesRateLimited.forEach((p) => brSourcesRateLimitedAccum.add(p))
          if (res.fellBackToOpen) openFallbackHit = true

          send({
            type: "stage:done",
            dimension: dim.id,
            hits: res.hits,
          })
        }

        const totalHits = Object.values(findings).reduce(
          (acc, arr) => acc + arr.length,
          0,
        )

        // Avisos pós-coleta — informativos, não bloqueantes.
        if (rateLimitedAccum.has("google_cse")) {
          warnings.push(
            "Google CSE atingiu cota diária (100 buscas/dia no plano free). Coleta seguiu via fontes BR nativas (DataJud, JusBrasil, Escavador) + DuckDuckGo. Cota CSE reseta à 00:00 PT.",
          )
          send({ type: "warning", message: warnings[warnings.length - 1] })
        }
        if (rateLimitedAccum.has("duckduckgo")) {
          warnings.push(
            "DuckDuckGo aplicou rate-limit temporário neste IP. Fontes BR nativas continuam ativas.",
          )
          send({ type: "warning", message: warnings[warnings.length - 1] })
        }
        if (brSourcesRateLimitedAccum.has("jusbrasil")) {
          warnings.push(
            "JusBrasil aplicou bloqueio temporário (60s). Cobertura jurisprudencial reduzida nesta rodada.",
          )
          send({ type: "warning", message: warnings[warnings.length - 1] })
        }
        if (brSourcesRateLimitedAccum.has("escavador")) {
          warnings.push(
            "Escavador aplicou bloqueio temporário (60s). Cobertura de perfil reduzida nesta rodada.",
          )
          send({ type: "warning", message: warnings[warnings.length - 1] })
        }
        if (totalHits === 0) {
          // Mensagem útil em vez de alarmista — DataJud só funciona com
          // tribunal correto, então aponta isso primeiro.
          const aliasHint = court
            ? "Verifique se a sigla do tribunal está correta (ex.: TJRS, TJSP, STJ, TRF4, TRT2)."
            : "Informe o tribunal (ex.: TJRS, TJSP) para a busca DataJud do CNJ encontrar processos do magistrado."
          warnings.push(
            `Nenhuma evidência pública encontrada sobre "${judge}". ${aliasHint} Magistrados de instâncias inferiores ou recém-empossados podem ter pegada digital reduzida.`,
          )
          send({ type: "warning", message: warnings[warnings.length - 1] })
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
