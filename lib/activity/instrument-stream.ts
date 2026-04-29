/**
 * Instrumented streaming response.
 *
 * Envolve um ReadableStream<Uint8Array> de texto puro (UTF-8) num
 * TransformStream que repassa intacto para o cliente, mas acumula uma cópia
 * em memória. Quando o stream termina (flush), invoca um callback com o
 * texto completo — onde fazemos logActivity / savePeca / notify.
 *
 * Importante: a chamada de log é fire-and-forget. Erros não devem afetar
 * a entrega do stream para o cliente.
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
    flush(controller) {
      try {
        accumulated += decoder.decode()
      } catch {
        /* noop */
      }
      // Fire-and-forget logging (não bloqueia o cliente)
      const min = opts.minOutputChars ?? 200
      if (accumulated.trim().length >= min) {
        void (async () => {
          try {
            const { id } = await logActivity(opts.activity)
            if (opts.savePecaAs) {
              await savePeca({
                ...opts.savePecaAs,
                eventId: id ?? null,
                content: accumulated,
              })
            }
          } catch {
            /* swallow */
          }
        })()
      }
      controller.terminate()
    },
  })

  return stream.pipeThrough(transform)
}
