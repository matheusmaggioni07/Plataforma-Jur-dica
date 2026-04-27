import { createOpenRouter } from "@openrouter/ai-sdk-provider"
import { streamText } from "ai"

/**
 * Cliente OpenRouter centralizado.
 * Toda a IA da Better Call AI passa por aqui — somente modelos FREE,
 * todos com bom desempenho em português brasileiro e raciocínio jurídico.
 *
 * Headers de attribution recomendados pela própria OpenRouter para
 * aparecer no leaderboard do app.
 */
const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY,
  headers: {
    "HTTP-Referer": "https://better-call-ai.vercel.app",
    "X-Title": "Better Call AI",
  },
})

/**
 * Catálogo público — usado pela UI quando precisa exibir o modelo em
 * funcionamento. O motor real é a cadeia de fallback abaixo.
 */
export const MODELS = {
  WRITER: "deepseek/deepseek-chat-v3.1:free",
  REASONER: "deepseek/deepseek-r1-0528:free",
  CHAT: "deepseek/deepseek-chat-v3.1:free",
} as const

/**
 * Cadeia de fallback para redação jurídica formal (peças, contratos,
 * memoriais, copy institucional). Ordenada por qualidade em PT-BR e
 * estabilidade no plano free.
 */
const WRITER_CHAIN: string[] = [
  "deepseek/deepseek-chat-v3.1:free",
  "meta-llama/llama-3.3-70b-instruct:free",
  "qwen/qwen-2.5-72b-instruct:free",
  "mistralai/mistral-small-3.2-24b-instruct:free",
]

/**
 * Cadeia de fallback para análise (mente do julgador, dossiê, estratégia).
 * Prioriza modelos com chain-of-thought.
 */
const REASONER_CHAIN: string[] = [
  "deepseek/deepseek-r1-0528:free",
  "deepseek/deepseek-chat-v3.1:free",
  "qwen/qwen-2.5-72b-instruct:free",
  "meta-llama/llama-3.3-70b-instruct:free",
]

/**
 * Cadeia para chat conversacional (Conselho IA).
 */
const CHAT_CHAIN: string[] = [
  "deepseek/deepseek-chat-v3.1:free",
  "meta-llama/llama-3.3-70b-instruct:free",
  "qwen/qwen-2.5-72b-instruct:free",
  "mistralai/mistral-small-3.2-24b-instruct:free",
]

export type StreamMode = "writer" | "reasoner" | "chat"

function chainFor(mode: StreamMode): string[] {
  if (mode === "reasoner") return REASONER_CHAIN
  if (mode === "chat") return CHAT_CHAIN
  return WRITER_CHAIN
}

export type StreamLegalArgs = {
  system: string
  prompt: string
  mode?: StreamMode
  temperature?: number
  maxOutputTokens?: number
}

/**
 * Tenta cada modelo da cadeia em ordem. Para cada modelo, aguarda o primeiro
 * chunk de texto — se o modelo falhar antes ou retornar stream vazio, passa
 * para o próximo. Retorna um ReadableStream<Uint8Array> com o texto cru já
 * iniciado pelo primeiro chunk recebido. Se TODOS os modelos falharem,
 * lança erro descritivo.
 */
export async function streamLegalText({
  system,
  prompt,
  mode = "writer",
  temperature = 0.55,
  maxOutputTokens = 4000,
}: StreamLegalArgs): Promise<{ stream: ReadableStream<Uint8Array>; usedModel: string }> {
  if (!process.env.OPENROUTER_API_KEY) {
    throw new Error(
      "OPENROUTER_API_KEY não configurada. Adicione em Vars no canto superior direito.",
    )
  }

  const candidates = chainFor(mode)
  const errors: string[] = []

  for (const slug of candidates) {
    try {
      const result = streamText({
        model: openrouter.chat(slug),
        system,
        prompt,
        temperature,
        maxOutputTokens,
        onError({ error }) {
          console.log(`[v0] stream onError [${slug}]:`, error)
        },
      })

      const iterator = result.textStream[Symbol.asyncIterator]()
      const first = await iterator.next()

      if (first.done) {
        console.log(`[v0] model ${slug} retornou stream vazio — tentando próximo`)
        errors.push(`${slug}: stream vazio`)
        continue
      }

      console.log(`[v0] streaming via ${slug}`)

      const encoder = new TextEncoder()
      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          if (first.value) controller.enqueue(encoder.encode(first.value))
          try {
            while (true) {
              const { done, value } = await iterator.next()
              if (done) break
              if (value) controller.enqueue(encoder.encode(value))
            }
          } catch (err) {
            console.log(`[v0] stream interrompido após início [${slug}]:`, err)
          } finally {
            controller.close()
          }
        },
      })

      return { stream, usedModel: slug }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      console.log(`[v0] model ${slug} failed:`, msg)
      errors.push(`${slug}: ${msg}`)
    }
  }

  throw new Error(
    `Todos os modelos gratuitos do OpenRouter estão indisponíveis no momento (${candidates.length} tentativas). ` +
      `Aguarde alguns segundos e tente novamente. Detalhes: ${errors.join(" | ")}`,
  )
}

/**
 * Resposta HTTP padrão de texto puro (compatível com o useTextStream do client).
 */
export function legalTextResponse(stream: ReadableStream<Uint8Array>, usedModel: string) {
  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
      "X-Used-Model": usedModel,
    },
  })
}

/**
 * Helper para uso direto (compat com chamadas que ainda usam `model(slug)`).
 */
export function model(slug: string) {
  return openrouter.chat(slug)
}
