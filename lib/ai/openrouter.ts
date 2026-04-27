import { createOpenRouter } from "@openrouter/ai-sdk-provider"

/**
 * ============================================================================
 *  Better Call AI — Camada de IA gratuita (OpenRouter)
 * ============================================================================
 *
 *  Estratégia blindada para garantir que SEMPRE uma resposta chegue ao usuário
 *  usando exclusivamente modelos `:free` do OpenRouter.
 *
 *  Para as peças (Closer/Julgador/Dossiê/Architect) falamos DIRETO com a API
 *  REST do OpenRouter — sem o `@openrouter/ai-sdk-provider` no caminho —
 *  porque já vimos casos em que o adaptador silenciosamente engole o stream.
 *
 *  Estratégia em 3 fases (todas usando *só* modelos free):
 *    Fase A · STREAM 1 a 1   → tenta cada modelo da lista WRITER/REASONER em
 *                              série com `stream: true`. O limite do OR é
 *                              `models[3]`; portanto NÃO usamos esse
 *                              parâmetro — vamos com `model: "<slug>"`.
 *    Fase B · NON-STREAM 1 a 1 → mesmos modelos em `stream: false`. Em
 *                                horários de pico do free tier o stream cai
 *                                mas a chamada normal funciona.
 *    Fase C · MICRO-FALLBACK OR → última cartada com `models: [a,b,c]`
 *                                (3 modelos) deixando o OR escolher.
 *
 *  Para o `chat` (que usa `useChat` do AI SDK), mantemos `model(slug)`
 *  baseado no `@openrouter/ai-sdk-provider`.
 * ============================================================================
 */

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"

const HEADERS_EXTRA = {
  "HTTP-Referer": "https://better-call-ai.vercel.app",
  "X-Title": "Better Call AI",
}

const FIRST_TOKEN_TIMEOUT_MS = 22_000
const NON_STREAM_TIMEOUT_MS = 90_000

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
 * Usamos `openrouter/free` (meta-router oficial) como modelo principal:
 * o próprio OpenRouter escolhe um dos 30 modelos free disponíveis e
 * automaticamente desvia de modelos sob rate-limit.
 */
export const MODELS = {
  WRITER: "openrouter/free",
  REASONER: "openrouter/free",
  CHAT: "openrouter/free",
} as const

/* ============================ Lista de modelos =========================== */
/*  Slugs `:free` REAIS confirmados em abril/2026 via openrouter.ai/models.
 *  Cada entrada é tentada individualmente (sem o array `models`).
 *
 *  PRIMEIRA TENTATIVA: `openrouter/free` — meta-router oficial do OpenRouter
 *  que seleciona automaticamente entre os 30 modelos free disponíveis,
 *  filtrando pelos que estão saudáveis no momento. É o caminho mais
 *  confiável (rate-limits, indisponibilidades e troca de slugs ficam
 *  invisíveis para o cliente).
 *
 *  Os demais entram como redundância caso o meta-router esteja saturado.
 *  Lista ordenada por capacidade × estabilidade observada nos free tier.   */

const WRITER_CHAIN: string[] = [
  // Meta-router oficial do OpenRouter (escolhe um dos ~30 free disponíveis,
  // já considerando saúde do upstream). Sempre PRIMEIRA tentativa.
  "openrouter/free",
  // Tier 1 — verificados ativos no OpenRouter (abril/2026):
  "nvidia/nemotron-3-super-120b-a12b:free", // MoE 120B/12B, 262K context
  "tencent/hy3-preview:free", // MoE, 262K context, agentic
  "google/gemma-4-26b-a4b-it:free", // MoE Gemma 4
  "google/gemma-3n-e4b-it:free", // estável, multimodal
  "google/gemma-3-27b-it:free", // baseline robusto
  "google/gemma-3n-e2b-it:free", // leve, ultra estável
  "meta-llama/llama-3.3-70b-instruct:free",
  "qwen/qwen3-coder:free",
]

const REASONER_CHAIN: string[] = [
  "openrouter/free",
  "nvidia/nemotron-3-super-120b-a12b:free", // 1M context, reasoning forte
  "tencent/hy3-preview:free", // reasoning configurável
  "google/gemma-4-26b-a4b-it:free",
  "google/gemma-3n-e4b-it:free",
  "google/gemma-3-27b-it:free",
  "meta-llama/llama-3.3-70b-instruct:free",
  "qwen/qwen3-coder:free",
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

  const chain =
    opts.mode === "reasoner" ? REASONER_CHAIN : WRITER_CHAIN
  const failures: string[] = []
  const temperature = opts.temperature ?? 0.55
  const maxTokens = opts.maxOutputTokens ?? 4000
  const dedupChain = Array.from(new Set(chain))

  // ─────────── Fase A · STREAM 1 a 1 ───────────
  for (const modelId of dedupChain) {
    const result = await tryStreamModel({
      modelId,
      system: opts.system,
      prompt: opts.prompt,
      temperature,
      maxTokens,
    })
    if (result.kind === "ok") {
      console.log(`[v0] openrouter STREAM ok — ${modelId}`)
      return { stream: result.stream, usedModel: modelId }
    }
    if (isFatal(result.reason)) {
      throw new Error(result.reason)
    }
    console.log(`[v0] openrouter STREAM fail [${modelId}] — ${result.reason}`)
    failures.push(`stream[${shortId(modelId)}]: ${result.reason}`)
  }

  // ─────────── Fase B · NON-STREAM 1 a 1 ───────────
  for (const modelId of dedupChain) {
    const result = await tryNonStream({
      modelId,
      system: opts.system,
      prompt: opts.prompt,
      temperature,
      maxTokens,
    })
    if (result.kind === "ok") {
      console.log(`[v0] openrouter NON-STREAM ok — ${modelId}`)
      return { stream: textToStream(result.text), usedModel: modelId }
    }
    if (isFatal(result.reason)) {
      throw new Error(result.reason)
    }
    console.log(
      `[v0] openrouter NON-STREAM fail [${modelId}] — ${result.reason}`,
    )
    failures.push(`oneshot[${shortId(modelId)}]: ${result.reason}`)
  }

  // ─────────── Fase C · Micro-fallback do OR (3 por vez) ───────────
  for (let i = 0; i < dedupChain.length; i += 3) {
    const trio = dedupChain.slice(i, i + 3)
    const result = await tryNonStreamGroup({
      models: trio,
      system: opts.system,
      prompt: opts.prompt,
      temperature,
      maxTokens,
    })
    if (result.kind === "ok") {
      console.log(`[v0] openrouter GROUP ok — used=${result.usedModel}`)
      return {
        stream: textToStream(result.text),
        usedModel: result.usedModel,
      }
    }
    failures.push(`group[${shortId(trio[0])}+]: ${result.reason}`)
  }

  throw new Error(
    `Todos os modelos gratuitos do OpenRouter estão indisponíveis no momento. Aguarde alguns segundos e tente novamente. Detalhes: ${failures.slice(-6).join(" | ")}`,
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

/* ============================ Heurísticas ============================== */

/**
 * Erros fatais (configuração, autenticação, créditos) devem abortar antes
 * de tentar modelos seguintes — não adianta varrer 14 modelos se a chave
 * é inválida.
 */
function isFatal(reason: string): boolean {
  return /\b(401|403|insufficient_quota|invalid_api_key|no auth)\b/i.test(
    reason,
  )
}

function shortId(id: string): string {
  const slash = id.indexOf("/")
  return slash > -1 ? id.slice(slash + 1) : id
}

/* ========================= Fase A · STREAM ============================= */

type TryOk = {
  kind: "ok"
  stream: ReadableStream<Uint8Array>
}
type TryFail = { kind: "fail"; reason: string }
type TryResult = TryOk | TryFail

async function tryStreamModel(args: {
  modelId: string
  system: string
  prompt: string
  temperature: number
  maxTokens: number
}): Promise<TryResult> {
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
        model: args.modelId,
        messages: [
          { role: "system", content: args.system },
          { role: "user", content: args.prompt },
        ],
        stream: true,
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

  if (!upstream.ok || !upstream.body) {
    const text = await upstream.text().catch(() => "")
    return {
      kind: "fail",
      reason: `HTTP ${upstream.status}: ${text.slice(0, 180)}`,
    }
  }

  return await openSseTextStream(upstream.body)
}

async function openSseTextStream(
  body: ReadableStream<Uint8Array>,
): Promise<TryResult> {
  const events = sseEvents(body)
  let firstDelta = ""
  const start = Date.now()

  while (true) {
    const elapsed = Date.now() - start
    if (elapsed >= FIRST_TOKEN_TIMEOUT_MS) {
      try {
        await events.return?.(undefined as never)
      } catch {}
      return { kind: "fail", reason: "timeout 22s sem token" }
    }
    const remaining = FIRST_TOKEN_TIMEOUT_MS - elapsed

    type RaceResult =
      | { kind: "iter"; result: IteratorResult<SseChunk> }
      | { kind: "timeout" }

    const result = await Promise.race<RaceResult>([
      events.next().then((r) => ({ kind: "iter", result: r }) as const),
      new Promise<RaceResult>((resolve) =>
        setTimeout(() => resolve({ kind: "timeout" }), remaining),
      ),
    ])

    if (result.kind === "timeout") {
      try {
        await events.return?.(undefined as never)
      } catch {}
      return { kind: "fail", reason: "timeout 22s sem token" }
    }
    if (result.result.done) {
      try {
        await events.return?.(undefined as never)
      } catch {}
      return { kind: "fail", reason: "stream encerrado vazio" }
    }
    const chunk = result.result.value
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
        }
        controller.close()
      } catch (err) {
        controller.error(err)
      }
    },
  })

  return { kind: "ok", stream }
}

/* =========================== Parser SSE puro =========================== */

type SseChunk =
  | { type: "delta"; text: string }
  | { type: "done" }
  | { type: "error"; message: string }

async function* sseEvents(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<SseChunk> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buf = ""
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) {
        if (buf.trim()) {
          const events = parseEvent(buf)
          if (events) for (const e of events) yield e
        }
        return
      }
      buf += decoder.decode(value, { stream: true })
      let idx = buf.indexOf("\n\n")
      while (idx >= 0) {
        const ev = buf.slice(0, idx)
        buf = buf.slice(idx + 2)
        const parsed = parseEvent(ev)
        if (parsed) for (const e of parsed) yield e
        idx = buf.indexOf("\n\n")
      }
    }
  } finally {
    try {
      reader.releaseLock()
    } catch {}
  }
}

function parseEvent(event: string): SseChunk[] | null {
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
  const choices = (
    json as { choices?: Array<{ delta?: { content?: unknown } }> }
  ).choices
  const delta = choices?.[0]?.delta?.content
  if (typeof delta === "string" && delta.length > 0) {
    out.push({ type: "delta", text: delta })
  }
  return out.length ? out : null
}

/* ========================== Fase B · NON-STREAM ========================== */

async function tryNonStream(args: {
  modelId: string
  system: string
  prompt: string
  temperature: number
  maxTokens: number
}): Promise<
  { kind: "ok"; text: string } | { kind: "fail"; reason: string }
> {
  return await fetchNonStream({
    body: {
      model: args.modelId,
      messages: [
        { role: "system", content: args.system },
        { role: "user", content: args.prompt },
      ],
      stream: false,
      temperature: args.temperature,
      max_tokens: args.maxTokens,
      reasoning: { exclude: true },
    },
  }).then((r) => {
    if (r.kind === "ok") return { kind: "ok", text: r.text }
    return r
  })
}

/* ====================== Fase C · grupo de até 3 ======================== */

async function tryNonStreamGroup(args: {
  models: string[]
  system: string
  prompt: string
  temperature: number
  maxTokens: number
}): Promise<
  | { kind: "ok"; text: string; usedModel: string }
  | { kind: "fail"; reason: string }
> {
  return await fetchNonStream({
    body: {
      models: args.models.slice(0, 3),
      messages: [
        { role: "system", content: args.system },
        { role: "user", content: args.prompt },
      ],
      stream: false,
      temperature: args.temperature,
      max_tokens: args.maxTokens,
      reasoning: { exclude: true },
    },
  })
}

async function fetchNonStream(args: {
  body: Record<string, unknown>
}): Promise<
  | { kind: "ok"; text: string; usedModel: string }
  | { kind: "fail"; reason: string }
> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), NON_STREAM_TIMEOUT_MS)
  try {
    const upstream = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        ...HEADERS_EXTRA,
      },
      body: JSON.stringify(args.body),
      signal: ctrl.signal,
    })

    if (!upstream.ok) {
      const text = await upstream.text().catch(() => "")
      return {
        kind: "fail",
        reason: `HTTP ${upstream.status}: ${text.slice(0, 180)}`,
      }
    }

    const json = (await upstream.json()) as Record<string, unknown>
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
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { kind: "fail", reason: "timeout 90s" }
    }
    return {
      kind: "fail",
      reason: `network ${err instanceof Error ? err.message : String(err)}`,
    }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Emite o texto em chunks pequenos para a UI sentir streaming mesmo na
 * fallback non-stream.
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
