/**
 * Instrumented streaming response.
 *
 * Envolve um ReadableStream<Uint8Array> de texto puro (UTF-8) num
 * TransformStream que repassa intacto para o cliente, mas acumula uma cópia
 * em memória. Quando o stream termina (flush), invoca logActivity/savePeca
 * com o texto completo.
 *
 * IMPORTANTE: o callback de log é AWAITED dentro do flush — não é
 * fire-and-forget. Isso mantém o request "vivo" até a persistência ocorrer,
 * impedindo que o runtime (Vercel Fluid Compute) corte o trabalho em
 * background. A latência adicional para o cliente é desprezível (a Response
 * já fechou os bytes antes do flush completar; só o status final é
 * postergado em alguns ms).
 *
 * IMPORTANTE 2: para garantir que o log NÃO dependa de cookies (que ficam
 * indisponíveis após a resposta começar a fluir em alguns runtimes), as
 * rotas DEVEM passar `activity.userId` e `savePecaAs.userId` capturados
 * antes do streaming. O logger usa admin client (service-role) quando o
 * userId é fornecido.
 */

import { logActivity, savePeca, type ActivityInput, type PecaInput } from "@/lib/activity/logger"

export interface InstrumentOpts {
  /** Evento a registrar em activity_events. */
  activity: ActivityInput
  /** Se fornecido, salva o conteúdo em peca_documents vinculado ao evento. */
  savePecaAs?: Omit<PecaInput, "content" | "eventId">
  /** Tamanho mínimo do output (chars) para considerar sucesso e logar. */
  minOutputChars?: number
}

export function instrumentTextStream(
  stream: ReadableStream<Uint8Array>,
  opts: InstrumentOpts,
): ReadableStream<Uint8Array> {
  const decoder = new TextDecoder("utf-8")
  let accumulated = ""

  const transform = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      try {
        accumulated += decoder.decode(chunk, { stream: true })
      } catch {
        // ignore decoding errors
      }
      controller.enqueue(chunk)
    },
    async flush(controller) {
      try {
        accumulated += decoder.decode()
      } catch {
        /* noop */
      }
      const min = opts.minOutputChars ?? 200
      if (accumulated.trim().length >= min) {
        try {
          const { id, ok } = await logActivity(opts.activity)
          if (!ok) {
            console.log(
              "[v0] instrumentTextStream: logActivity NÃO persistiu",
              { module: opts.activity.module, kind: opts.activity.kind },
            )
          }
          if (opts.savePecaAs) {
            await savePeca({
              ...opts.savePecaAs,
              eventId: id ?? null,
              content: accumulated,
            })
          }
        } catch (err) {
          console.log(
            "[v0] instrumentTextStream: erro registrando atividade:",
            err instanceof Error ? err.message : String(err),
          )
        }
      } else {
        console.log(
          "[v0] instrumentTextStream: output curto demais para log",
          { chars: accumulated.trim().length, min, module: opts.activity.module },
        )
      }
      controller.terminate()
    },
  })

  return stream.pipeThrough(transform)
}
