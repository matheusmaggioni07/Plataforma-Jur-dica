import { streamText, type LanguageModel } from "ai"
import { createOpenRouter } from "@openrouter/ai-sdk-provider"

/**
 * ============================================================================
 *  Better Call AI — Camada de IA gratuita (OpenRouter)
 * ============================================================================
 *
 *  Estratégia mínima e blindada:
 *
 *    1) `openrouter/free` — meta-router OFICIAL do OpenRouter (lançado em
 *       fev/2026). Ele já escolhe internamente um dos ~30 modelos `:free`
 *       disponíveis, considerando saúde do upstream e capacidades exigidas
 *       pelo prompt (200K de contexto). Esta é a primeira tentativa e
 *       resolve a maioria dos casos.
 *    2) `meta-llama/llama-3.3-70b-instruct:free` — fallback robusto e
 *       universalmente disponível na comunidade OpenRouter.
 *    3) `google/gemma-3-27b-it:free` — fallback final, leve e estável.
 *
 *  Cada tentativa tem timeout de 18s para o primeiro byte do stream;
 *  no pior caso (todas falham), 18s × 3 = 54s — dentro do
 *  `maxDuration = 60` das rotas Next.js.
 *
 *  Toda a infra de SSE parsing, retries e abort fica delegada ao
 *  `streamText` da AI SDK 6 + `@openrouter/ai-sdk-provider`, que são
 *  testados em produção, em vez de um parser caseiro.
 * ============================================================================
 */

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY

const HEADERS_EXTRA = {
  "HTTP-Referer": "https://better-call-ai.vercel.app",
  "X-Title": "Better Call AI",
}

/** Tempo máximo aguardando o primeiro chunk de cada modelo. */
const FIRST_CHUNK_TIMEOUT_MS = 18_000

/* ============================ Provider ================================== */

const provider = createOpenRouter({
  apiKey: OPENROUTER_API_KEY ?? "",
  headers: HEADERS_EXTRA,
})

/** Helper para o Conselho IA (chat com `useChat`). */
export function model(slug: string) {
  return provider.chat(slug)
}

/**
 * Catálogo público — informativo.
 * Em runtime usamos `openrouter/free` como entrada principal, com fallbacks.
 */
export const MODELS = {
  WRITER: "openrouter/free",
  REASONER: "openrouter/free",
  CHAT: "openrouter/free",
} as const

/** Cadeia mínima e enxuta — máximo 3 tentativas. */
const FALLBACK_CHAIN: string[] = [
  "openrouter/free",
  "meta-llama/llama-3.3-70b-instruct:free",
  "google/gemma-3-27b-it:free",
]

/* ============================== API pública ============================== */

export type StreamMode = "writer" | "reasoner" | "chat"

export interface StreamLegalArgs {
  system: string
  prompt: string
  mode?: StreamMode
  temperature?: number
  maxOutputTokens?: number
}

export interface StreamLegalResult {
  stream: ReadableStream<Uint8Array>
  usedModel: string
}

/**
 * Tenta gerar texto em streaming usando `openrouter/free` e, em fallback,
 * dois modelos `:free` confiáveis. Retorna o primeiro stream que comece
 * a emitir tokens dentro de FIRST_CHUNK_TIMEOUT_MS.
 */
export async function streamLegalText(
  opts: StreamLegalArgs,
): Promise<StreamLegalResult> {
  if (!OPENROUTER_API_KEY) {
    throw new Error(
      "OPENROUTER_API_KEY não configurada. Adicione em Vars no canto superior direito.",
    )
  }

  const temperature = opts.temperature ?? 0.55
  const maxTokens = opts.maxOutputTokens ?? 4000
  const failures: string[] = []

  for (const slug of FALLBACK_CHAIN) {
    const attempt = await tryModel({
      slug,
      system: opts.system,
      prompt: opts.prompt,
      temperature,
      maxOutputTokens: maxTokens,
    })

    if (attempt.ok) {
      console.log(`[v0] openrouter ok — ${slug}`)
      return { stream: attempt.stream, usedModel: slug }
    }

    console.log(`[v0] openrouter fail [${slug}] — ${attempt.reason}`)
    failures.push(`${shortId(slug)}: ${attempt.reason}`)

    if (isFatal(attempt.reason)) {
      throw new Error(attempt.reason)
    }
  }

  throw new Error(
    `Os modelos gratuitos do OpenRouter estão indisponíveis no momento. Aguarde alguns segundos e tente novamente. Detalhes: ${failures.join(" | ")}`,
  )
}

export function legalTextResponse(
  stream: ReadableStream<Uint8Array>,
  usedModel: string,
): Response {
  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
      "X-Used-Model": usedModel,
    },
  })
}

/* ========================== Heurísticas ================================= */

function isFatal(reason: string): boolean {
  return /\b(401|403|invalid_api_key|insufficient_quota|no auth)\b/i.test(reason)
}

function shortId(id: string): string {
  const slash = id.indexOf("/")
  return slash > -1 ? id.slice(slash + 1) : id
}

/* ====================== Tentativa única por modelo ====================== */

type TryOk = { ok: true; stream: ReadableStream<Uint8Array> }
type TryFail = { ok: false; reason: string }
type TryRes = TryOk | TryFail

async function tryModel(args: {
  slug: string
  system: string
  prompt: string
  temperature: number
  maxOutputTokens: number
}): Promise<TryRes> {
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), FIRST_CHUNK_TIMEOUT_MS + 4_000)

  try {
    const result = streamText({
      model: provider.chat(args.slug) as unknown as LanguageModel,
      system: args.system,
      prompt: args.prompt,
      temperature: args.temperature,
      maxOutputTokens: args.maxOutputTokens,
      abortSignal: abort.signal,
    })

    // Espera até o primeiro chunk REAL (com texto) chegar dentro do timeout.
    const iterator = result.textStream[Symbol.asyncIterator]()

    const firstChunk = await Promise.race<
      | { kind: "chunk"; value: IteratorResult<string> }
      | { kind: "timeout" }
      | { kind: "error"; err: unknown }
    >([
      iterator
        .next()
        .then(
          (value) =>
            ({ kind: "chunk", value }) as {
              kind: "chunk"
              value: IteratorResult<string>
            },
        )
        .catch((err) => ({ kind: "error", err }) as const),
      new Promise<{ kind: "timeout" }>((resolve) =>
        setTimeout(
          () => resolve({ kind: "timeout" as const }),
          FIRST_CHUNK_TIMEOUT_MS,
        ),
      ),
    ])

    if (firstChunk.kind === "timeout") {
      abort.abort()
      return { ok: false, reason: "timeout 18s sem primeiro token" }
    }

    if (firstChunk.kind === "error") {
      abort.abort()
      const msg =
        firstChunk.err instanceof Error
          ? firstChunk.err.message
          : String(firstChunk.err)
      return { ok: false, reason: msg.slice(0, 220) }
    }

    if (firstChunk.value.done) {
      return { ok: false, reason: "stream encerrado vazio" }
    }

    const firstText = firstChunk.value.value

    // Constrói um stream que emite o primeiro chunk + restante.
    const encoder = new TextEncoder()
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          if (firstText) controller.enqueue(encoder.encode(firstText))
          while (true) {
            const next = await iterator.next()
            if (next.done) break
            if (next.value) controller.enqueue(encoder.encode(next.value))
          }
          controller.close()
        } catch (err) {
          controller.error(err)
        } finally {
          clearTimeout(timer)
        }
      },
      cancel() {
        abort.abort()
        clearTimeout(timer)
      },
    })

    return { ok: true, stream }
  } catch (err) {
    clearTimeout(timer)
    const msg = err instanceof Error ? err.message : String(err)
    return { ok: false, reason: msg.slice(0, 220) }
  }
}
