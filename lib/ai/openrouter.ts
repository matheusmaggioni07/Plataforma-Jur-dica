import { createOpenRouter } from "@openrouter/ai-sdk-provider"

/**
 * ============================================================================
 *  Better Call AI — Camada de IA gratuita (OpenRouter)
 * ============================================================================
 *
 *  Para as peças (Closer/Julgador/Dossiê/Architect) conversamos DIRETO com a
 *  API REST do OpenRouter, sem o adaptador do AI SDK no caminho crítico.
 *  O motivo: alguns `:free` da OpenRouter mudam de protocolo SSE com
 *  frequência e o provider do AI SDK 6 às vezes recebe chunks que não
 *  decodifica, resultando em "stream vazio" no front. Indo direto na REST
 *  controlamos o parser SSE e garantimos que o primeiro token chegue.
 *
 *  Estratégia de robustez (3 camadas):
 *   1) Server-side fallback do OpenRouter via `models: [...]` — OR tenta
 *      cada modelo do array em ordem se o anterior estiver fora.
 *   2) Client-side fallback em pools — temos vários pools. Se um pool
 *      inteiro ficar mudo (timeout 25s no primeiro token), passamos pro
 *      próximo.
 *   3) Última cartada NON-STREAM — se nenhum pool conseguir streaming,
 *      pedimos a resposta inteira e re-emitimos em chunks pro cliente
 *      sentir streaming.
 *
 *  Para o `chat` (que usa `useChat` do AI SDK), mantemos o helper legacy
 *  `model(slug)` baseado em `@openrouter/ai-sdk-provider`.
 * ============================================================================
 */

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"

const HEADERS_EXTRA = {
  "HTTP-Referer": "https://better-call-ai.vercel.app",
  "X-Title": "Better Call AI",
}

const FIRST_TOKEN_TIMEOUT_MS = 25_000

/* ============================ AI SDK (chat) ============================== */

const provider = createOpenRouter({
  apiKey: OPENROUTER_API_KEY ?? "",
  headers: HEADERS_EXTRA,
})

/**
 * Helper legacy para o Conselho IA (AI SDK + `useChat`).
 * Não use para gerar peças — use `streamLegalText` que é blindado.
 */
export function model(slug: string) {
  return provider.chat(slug)
}

/**
 * Catálogo público — informativo, não é o motor real.
 */
export const MODELS = {
  WRITER: "deepseek/deepseek-chat-v3.1:free",
  REASONER: "deepseek/deepseek-r1-0528:free",
  CHAT: "deepseek/deepseek-chat-v3.1:free",
} as const

/* ============================ Pools de modelos =========================== */

const WRITER_POOLS: string[][] = [
  // Tier 1 — pesados, ótimos em PT-BR formal
  [
    "deepseek/deepseek-chat-v3.1:free",
    "deepseek/deepseek-chat:free",
    "meta-llama/llama-3.3-70b-instruct:free",
    "qwen/qwen-2.5-72b-instruct:free",
    "qwen/qwen3-235b-a22b:free",
  ],
  // Tier 2 — sólidos médios
  [
    "mistralai/mistral-small-3.2-24b-instruct:free",
    "mistralai/mistral-nemo:free",
    "google/gemma-2-9b-it:free",
    "nvidia/llama-3.1-nemotron-70b-instruct:free",
  ],
  // Tier 3 — última camada
  [
    "microsoft/mai-ds-r1:free",
    "tngtech/deepseek-r1t-chimera:free",
    "qwen/qwen3-coder:free",
    "meta-llama/llama-3.1-405b-instruct:free",
  ],
]

const REASONER_POOLS: string[][] = [
  [
    "deepseek/deepseek-r1-0528:free",
    "deepseek/deepseek-r1:free",
    "microsoft/mai-ds-r1:free",
    "tngtech/deepseek-r1t-chimera:free",
  ],
  ...WRITER_POOLS,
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

export async function streamLegalText(
  opts: StreamLegalArgs,
): Promise<StreamLegalResult> {
  if (!OPENROUTER_API_KEY) {
    throw new Error(
      "OPENROUTER_API_KEY não configurada. Adicione em Vars no canto superior direito.",
    )
  }

  const pools = opts.mode === "reasoner" ? REASONER_POOLS : WRITER_POOLS
  const failures: string[] = []
  const temperature = opts.temperature ?? 0.55
  const maxTokens = opts.maxOutputTokens ?? 4000

  // Camada 1+2: streaming com fallback de pools (OR fallback dentro,
  // pool fallback fora).
  for (const pool of pools) {
    const result = await tryStreamPool({
      pool,
      system: opts.system,
      prompt: opts.prompt,
      temperature,
      maxTokens,
    })
    if (result.kind === "ok") {
      console.log(
        `[v0] openrouter STREAM ok — pool[${pool[0]}] used=${result.usedModel}`,
      )
      return { stream: result.stream, usedModel: result.usedModel }
    }
    console.log(
      `[v0] openrouter STREAM pool[${pool[0]}] falhou — ${result.reason}`,
    )
    failures.push(`stream[${pool[0]}]: ${result.reason}`)
  }

  // Camada 3: NON-STREAM. Em horários de pico do free, o stream é instável
  // mas a chamada normal funciona. Trazemos o texto e simulamos streaming.
  for (const pool of pools) {
    const result = await tryNonStream({
      pool,
      system: opts.system,
      prompt: opts.prompt,
      temperature,
      maxTokens,
    })
    if (result.kind === "ok") {
      console.log(
        `[v0] openrouter NON-STREAM ok — pool[${pool[0]}] used=${result.usedModel}`,
      )
      return {
        stream: textToStream(result.text),
        usedModel: result.usedModel,
      }
    }
    console.log(
      `[v0] openrouter NON-STREAM pool[${pool[0]}] falhou — ${result.reason}`,
    )
    failures.push(`oneshot[${pool[0]}]: ${result.reason}`)
  }

  throw new Error(
    `Todos os modelos gratuitos do OpenRouter estão indisponíveis no momento. Aguarde alguns segundos e tente novamente. Detalhes: ${failures.slice(0, 8).join(" | ")}`,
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

/* ========================= Streaming (camadas 1+2) ======================= */

type TryPoolOk = {
  kind: "ok"
  stream: ReadableStream<Uint8Array>
  usedModel: string
}
type TryPoolFail = { kind: "fail"; reason: string }
type TryPoolResult = TryPoolOk | TryPoolFail

async function tryStreamPool(args: {
  pool: string[]
  system: string
  prompt: string
  temperature: number
  maxTokens: number
}): Promise<TryPoolResult> {
  let upstream: Response
  try {
    upstream = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        ...HEADERS_EXTRA,
      },
      body: JSON.stringify({
        models: args.pool,
        messages: [
          { role: "system", content: args.system },
          { role: "user", content: args.prompt },
        ],
        stream: true,
        temperature: args.temperature,
        max_tokens: args.maxTokens,
        // strip reasoning tokens (DeepSeek R1 etc.)
        reasoning: { exclude: true },
      }),
    })
  } catch (err) {
    return {
      kind: "fail",
      reason: `network ${err instanceof Error ? err.message : String(err)}`,
    }
  }

  if (!upstream.ok || !upstream.body) {
    const text = await upstream.text().catch(() => "")
    return {
      kind: "fail",
      reason: `HTTP ${upstream.status}: ${text.slice(0, 200)}`,
    }
  }

  return await openSseTextStream(upstream.body)
}

async function openSseTextStream(
  body: ReadableStream<Uint8Array>,
): Promise<TryPoolResult> {
  const events = sseEvents(body)

  let firstDelta = ""
  let usedModel = ""
  const start = Date.now()

  // Peek loop: aguarda o primeiro delta de texto ou detecta falha.
  while (true) {
    const elapsed = Date.now() - start
    if (elapsed >= FIRST_TOKEN_TIMEOUT_MS) {
      try {
        await events.return?.(undefined as never)
      } catch {}
      return { kind: "fail", reason: "timeout 25s sem token" }
    }
    const remaining = FIRST_TOKEN_TIMEOUT_MS - elapsed

    type RaceResult =
      | { kind: "iter"; result: IteratorResult<SseChunk> }
      | { kind: "timeout" }

    const result = await Promise.race<RaceResult>([
      events
        .next()
        .then((r) => ({ kind: "iter", result: r }) as const),
      new Promise<RaceResult>((resolve) =>
        setTimeout(() => resolve({ kind: "timeout" }), remaining),
      ),
    ])

    if (result.kind === "timeout") {
      try {
        await events.return?.(undefined as never)
      } catch {}
      return { kind: "fail", reason: "timeout 25s sem token" }
    }

    if (result.result.done) {
      try {
        await events.return?.(undefined as never)
      } catch {}
      return { kind: "fail", reason: "stream encerrado sem texto" }
    }

    const chunk = result.result.value
    if (chunk.type === "model") {
      usedModel = chunk.id
      continue
    }
    if (chunk.type === "error") {
      try {
        await events.return?.(undefined as never)
      } catch {}
      return { kind: "fail", reason: `provider ${chunk.message}` }
    }
    if (chunk.type === "done") {
      try {
        await events.return?.(undefined as never)
      } catch {}
      return { kind: "fail", reason: "done sem texto" }
    }
    if (chunk.type === "delta") {
      firstDelta = chunk.text
      break
    }
  }

  const encoder = new TextEncoder()
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      controller.enqueue(encoder.encode(firstDelta))
      try {
        for await (const chunk of events) {
          if (chunk.type === "done") break
          if (chunk.type === "error") {
            controller.error(new Error(chunk.message))
            return
          }
          if (chunk.type === "delta") {
            controller.enqueue(encoder.encode(chunk.text))
          }
          // chunks "model" após o peek são ignorados
        }
        controller.close()
      } catch (err) {
        controller.error(err)
      }
    },
  })

  return { kind: "ok", stream, usedModel: usedModel || "(unknown)" }
}

/* =========================== Parser SSE puro ============================= */

type SseChunk =
  | { type: "delta"; text: string }
  | { type: "done" }
  | { type: "error"; message: string }
  | { type: "model"; id: string }

async function* sseEvents(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<SseChunk> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buf = ""
  let modelEmitted = false
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) {
        if (buf.trim()) {
          const parsed = parseEvent(buf, modelEmitted)
          if (parsed) {
            for (const c of parsed) {
              if (c.type === "model") modelEmitted = true
              yield c
            }
          }
        }
        return
      }
      buf += decoder.decode(value, { stream: true })
      let idx = buf.indexOf("\n\n")
      while (idx >= 0) {
        const ev = buf.slice(0, idx)
        buf = buf.slice(idx + 2)
        const parsed = parseEvent(ev, modelEmitted)
        if (parsed) {
          for (const c of parsed) {
            if (c.type === "model") modelEmitted = true
            yield c
          }
        }
        idx = buf.indexOf("\n\n")
      }
    }
  } finally {
    try {
      reader.releaseLock()
    } catch {}
  }
}

function parseEvent(
  event: string,
  modelAlreadyEmitted: boolean,
): SseChunk[] | null {
  const dataLines = event
    .split(/\r?\n/)
    .filter((l) => l.startsWith("data:"))
    .map((l) => l.slice(5).trimStart())
  if (!dataLines.length) return null
  const data = dataLines.join("")
  if (!data) return null
  if (data === "[DONE]") return [{ type: "done" }]

  let json: Record<string, unknown>
  try {
    json = JSON.parse(data) as Record<string, unknown>
  } catch {
    return null
  }

  const out: SseChunk[] = []

  const error = (json as { error?: { message?: unknown } }).error
  if (error?.message) {
    out.push({ type: "error", message: String(error.message) })
    return out
  }

  // Surface qual modelo o OR escolheu (uma vez só por stream)
  const modelId = (json as { model?: unknown }).model
  if (
    !modelAlreadyEmitted &&
    typeof modelId === "string" &&
    modelId.length > 0
  ) {
    out.push({ type: "model", id: modelId })
  }

  const choices = (
    json as { choices?: Array<{ delta?: { content?: unknown } }> }
  ).choices
  const delta = choices?.[0]?.delta?.content
  if (typeof delta === "string" && delta.length > 0) {
    out.push({ type: "delta", text: delta })
  }

  return out.length ? out : null
}

/* ====================== NON-STREAM — última cartada ====================== */

async function tryNonStream(args: {
  pool: string[]
  system: string
  prompt: string
  temperature: number
  maxTokens: number
}): Promise<
  | { kind: "ok"; text: string; usedModel: string }
  | { kind: "fail"; reason: string }
> {
  let upstream: Response
  try {
    upstream = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        ...HEADERS_EXTRA,
      },
      body: JSON.stringify({
        models: args.pool,
        messages: [
          { role: "system", content: args.system },
          { role: "user", content: args.prompt },
        ],
        stream: false,
        temperature: args.temperature,
        max_tokens: args.maxTokens,
        reasoning: { exclude: true },
      }),
    })
  } catch (err) {
    return {
      kind: "fail",
      reason: `network ${err instanceof Error ? err.message : String(err)}`,
    }
  }

  if (!upstream.ok) {
    const text = await upstream.text().catch(() => "")
    return {
      kind: "fail",
      reason: `HTTP ${upstream.status}: ${text.slice(0, 200)}`,
    }
  }

  let json: Record<string, unknown>
  try {
    json = (await upstream.json()) as Record<string, unknown>
  } catch (err) {
    return {
      kind: "fail",
      reason: `json ${err instanceof Error ? err.message : String(err)}`,
    }
  }

  const error = (json as { error?: { message?: unknown } }).error
  if (error?.message) {
    return { kind: "fail", reason: `provider ${String(error.message)}` }
  }

  const choices = (
    json as { choices?: Array<{ message?: { content?: unknown } }> }
  ).choices
  const text = choices?.[0]?.message?.content
  if (typeof text !== "string" || !text.trim()) {
    return { kind: "fail", reason: "resposta sem texto" }
  }

  const usedModel = (json as { model?: unknown }).model
  return {
    kind: "ok",
    text,
    usedModel: typeof usedModel === "string" ? usedModel : "(unknown)",
  }
}

/**
 * Converte texto inteiro em ReadableStream emitindo em chunks pequenos
 * para a UI sentir o efeito de streaming mesmo na fallback non-stream.
 */
function textToStream(text: string): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder()
  const CHUNK = 80
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      for (let i = 0; i < text.length; i += CHUNK) {
        controller.enqueue(encoder.encode(text.slice(i, i + CHUNK)))
        await new Promise((r) => setTimeout(r, 12))
      }
      controller.close()
    },
  })
}
