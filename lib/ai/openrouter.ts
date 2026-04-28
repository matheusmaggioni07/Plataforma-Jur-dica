import {
  generateText,
  streamText,
  convertToModelMessages,
  type LanguageModel,
  type UIMessage,
} from "ai"
import { createOpenRouter } from "@openrouter/ai-sdk-provider"
import { createGroq } from "@ai-sdk/groq"

/**
 * ============================================================================
 *  Better Call AI — Camada de IA com cadeia híbrida + cooldown automático
 * ============================================================================
 *
 *  Estratégia de resiliência (abril/2026):
 *
 *    PROBLEMA: o Groq free tem 100k tokens/dia (TPD). Sob uso real, isso
 *    esgota em poucas horas de uso de chat. O OpenRouter free tem cotas
 *    DIFERENTES por modelo, então com uma rede ampla de modelos `:free`
 *    sempre há um disponível.
 *
 *    SOLUÇÃO:
 *      - Cooldown automático em memória: quando um modelo retorna 429/TPD,
 *        ele é marcado como esgotado pelo tempo do "retry after" e pulado
 *        em todas as requisições seguintes até a expiração.
 *      - Três cadeias especializadas:
 *          • `default` — tarefas pesadas (Ross, Harvey, Louis): Groq primeiro
 *          • `chat`    — alta frequência (Conselho IA): OpenRouter primeiro
 *          • `html`    — geração longa (Architect): OpenRouter Nemotron/DeepSeek
 *      - Cada modelo tem timeout de 18s para o primeiro byte. Se falhar,
 *        marca cooldown se for rate-limit, e segue para o próximo.
 *      - Mensagem genérica para o usuário — nunca vaza erro técnico.
 * ============================================================================
 */

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY
const GROQ_API_KEY = process.env.GROQ_API_KEY

const HEADERS_EXTRA = {
  "HTTP-Referer": "https://better-call-ai.vercel.app",
  "X-Title": "Better Call AI",
}

const FIRST_CHUNK_TIMEOUT_MS = 18_000

/* ============================ Providers ================================== */

const openrouter = createOpenRouter({
  apiKey: OPENROUTER_API_KEY ?? "",
  headers: HEADERS_EXTRA,
})

const groq = GROQ_API_KEY ? createGroq({ apiKey: GROQ_API_KEY }) : null

type ProviderId = "groq" | "openrouter"

interface Candidate {
  provider: ProviderId
  slug: string
}

function labelOf(c: Candidate) {
  return `${c.provider}:${c.slug}`
}

function resolveModel(c: Candidate): LanguageModel | null {
  if (c.provider === "groq") {
    return groq ? (groq(c.slug) as unknown as LanguageModel) : null
  }
  return OPENROUTER_API_KEY
    ? (openrouter.chat(c.slug) as unknown as LanguageModel)
    : null
}

/**
 * Helper público para uso direto (compatibilidade retroativa).
 *  - `model("openrouter/free")`  → roteia para OpenRouter
 *  - `model("groq:llama-3.3-70b-versatile")` → roteia para Groq
 */
export function model(slug: string): LanguageModel {
  if (slug.startsWith("groq:")) {
    if (!groq) throw new Error("GROQ_API_KEY não configurada.")
    return groq(slug.slice(5)) as unknown as LanguageModel
  }
  if (!OPENROUTER_API_KEY) {
    throw new Error("OPENROUTER_API_KEY não configurada.")
  }
  return openrouter.chat(slug) as unknown as LanguageModel
}

export const MODELS = {
  WRITER: "groq:llama-3.3-70b-versatile",
  REASONER: "groq:llama-3.3-70b-versatile",
  CHAT: "openrouter/free",
} as const

/* ===================== Registry de cooldown em memória =================== */

/** Map<label, expiryTimestampMs> — labels marcadas estão indisponíveis até a expiração. */
const cooldownRegistry = new Map<string, number>()

function isCooledDown(label: string): boolean {
  const exp = cooldownRegistry.get(label)
  if (!exp) return false
  if (Date.now() >= exp) {
    cooldownRegistry.delete(label)
    return false
  }
  return true
}

function markCooldown(label: string, retryAfterMs: number) {
  // Mínimo 30s de cooldown, máximo 24h (impede que um erro mal parseado deixe modelo fora pra sempre).
  const ms = Math.min(Math.max(retryAfterMs, 30_000), 24 * 60 * 60 * 1000)
  cooldownRegistry.set(label, Date.now() + ms)
  console.log(
    `[v0] ai cooldown — ${label} por ${Math.round(ms / 1000)}s (retry após ${new Date(Date.now() + ms).toISOString()})`,
  )
}

/**
 * Parseia "Please try again in 35m12.48s" / "in 1h20m" / "in 45.2s" para ms.
 * Default 5min se não conseguir parsear mas detectou rate limit.
 */
function parseRetryAfterMs(msg: string): number {
  const hMatch = msg.match(/(\d+(?:\.\d+)?)\s*h\b/i)
  const mMatch = msg.match(/(\d+(?:\.\d+)?)\s*m(?!s)\b/i)
  const sMatch = msg.match(/(\d+(?:\.\d+)?)\s*s\b/i)
  const hours = hMatch ? parseFloat(hMatch[1]) : 0
  const minutes = mMatch ? parseFloat(mMatch[1]) : 0
  const seconds = sMatch ? parseFloat(sMatch[1]) : 0
  const total = (hours * 3600 + minutes * 60 + seconds) * 1000
  return total > 0 ? total : 5 * 60_000
}

function isRateLimitError(msg: string): boolean {
  return /\b(429|rate.?limit|rate_limit_exceeded|tpd|tpm|quota.?exceeded|too.?many.?requests)\b/i.test(
    msg,
  )
}

function isFatal(reason: string): boolean {
  return /\b(401|403|invalid_api_key|insufficient_quota|no auth)\b/i.test(reason)
}

/* ============================== Cadeias =================================== */

/**
 * `default` — tarefas pesadas one-shot (Ross/Harvey/Louis): Groq primeiro
 * porque qualidade alta é crítica e cada chamada é única (não esgota cota).
 */
const DEFAULT_CHAIN: Candidate[] = [
  { provider: "groq", slug: "llama-3.3-70b-versatile" },
  { provider: "groq", slug: "openai/gpt-oss-20b" },
  { provider: "openrouter", slug: "nvidia/llama-3.1-nemotron-70b-instruct:free" },
  { provider: "openrouter", slug: "deepseek/deepseek-chat-v3-0324:free" },
  { provider: "openrouter", slug: "meta-llama/llama-3.3-70b-instruct:free" },
  { provider: "openrouter", slug: "google/gemma-3-27b-it:free" },
  { provider: "openrouter", slug: "qwen/qwen-2.5-7b-instruct:free" },
  { provider: "openrouter", slug: "openrouter/free" },
  { provider: "groq", slug: "llama-3.1-8b-instant" },
  { provider: "groq", slug: "gemma2-9b-it" },
]

/**
 * `chat` — uso de alta frequência (Conselho IA). OpenRouter primeiro
 * para preservar a cota diária do Groq, que esgota rápido em chat. Cada
 * modelo `:free` no OpenRouter tem cota INDEPENDENTE, então com 10+ slugs
 * temos rede de segurança ampla.
 */
const CHAT_CHAIN: Candidate[] = [
  { provider: "openrouter", slug: "openrouter/free" },
  { provider: "openrouter", slug: "meta-llama/llama-3.3-70b-instruct:free" },
  { provider: "openrouter", slug: "deepseek/deepseek-chat-v3-0324:free" },
  { provider: "openrouter", slug: "google/gemma-3-27b-it:free" },
  { provider: "openrouter", slug: "google/gemma-2-9b-it:free" },
  { provider: "openrouter", slug: "qwen/qwen-2.5-7b-instruct:free" },
  { provider: "openrouter", slug: "mistralai/mistral-7b-instruct:free" },
  { provider: "openrouter", slug: "meta-llama/llama-3.2-3b-instruct:free" },
  { provider: "openrouter", slug: "nvidia/llama-3.1-nemotron-70b-instruct:free" },
  // Groq como fallback final — se OpenRouter inteiro estiver fora.
  { provider: "groq", slug: "llama-3.3-70b-versatile" },
  { provider: "groq", slug: "llama-3.1-8b-instant" },
  { provider: "groq", slug: "gemma2-9b-it" },
]

/**
 * `html` — geração longa (Architect). Modelos com janela de output grande
 * e qualidade em código. Nemotron/DeepSeek lideram.
 */
const HTML_CHAIN: Candidate[] = [
  { provider: "openrouter", slug: "nvidia/llama-3.1-nemotron-70b-instruct:free" },
  { provider: "openrouter", slug: "deepseek/deepseek-chat-v3-0324:free" },
  { provider: "openrouter", slug: "deepseek/deepseek-r1-0528:free" },
  { provider: "openrouter", slug: "meta-llama/llama-3.3-70b-instruct:free" },
  { provider: "openrouter", slug: "qwen/qwen-2.5-coder-32b-instruct:free" },
  { provider: "openrouter", slug: "google/gemma-3-27b-it:free" },
  { provider: "openrouter", slug: "openrouter/free" },
  { provider: "groq", slug: "llama-3.3-70b-versatile" },
]

export const STREAM_CHAINS = {
  default: DEFAULT_CHAIN,
  chat: CHAT_CHAIN,
  html: HTML_CHAIN,
} as const

export type StreamChainId = keyof typeof STREAM_CHAINS

/** Filtra modelos sem API key configurada e modelos em cooldown ativo. */
function liveCandidates(chain: readonly Candidate[]): Candidate[] {
  return chain.filter((c) => {
    if (c.provider === "groq" && !groq) return false
    if (c.provider === "openrouter" && !OPENROUTER_API_KEY) return false
    if (isCooledDown(labelOf(c))) {
      console.log(`[v0] ai skip cooldown — ${labelOf(c)}`)
      return false
    }
    return true
  })
}

/* ============================== API pública ============================== */

export type StreamMode = "writer" | "reasoner" | "chat"

export interface StreamLegalArgs {
  system: string
  prompt: string
  mode?: StreamMode
  temperature?: number
  maxOutputTokens?: number
  chain?: StreamChainId
}

export interface StreamLegalResult {
  stream: ReadableStream<Uint8Array>
  usedModel: string
}

export async function streamLegalText(
  opts: StreamLegalArgs,
): Promise<StreamLegalResult> {
  if (!GROQ_API_KEY && !OPENROUTER_API_KEY) {
    throw new Error(
      "Nenhuma chave de IA configurada. Adicione GROQ_API_KEY ou OPENROUTER_API_KEY em Vars.",
    )
  }

  const temperature = opts.temperature ?? 0.55
  const maxTokens = opts.maxOutputTokens ?? 4000
  const chain = liveCandidates(STREAM_CHAINS[opts.chain ?? "default"])

  if (chain.length === 0) {
    throw new Error(
      "Estamos com sobrecarga momentânea. Aguarde alguns segundos e tente novamente.",
    )
  }

  for (const candidate of chain) {
    const lm = resolveModel(candidate)
    if (!lm) continue

    const attempt = await tryModelText({
      languageModel: lm,
      candidate,
      system: opts.system,
      prompt: opts.prompt,
      temperature,
      maxOutputTokens: maxTokens,
    })

    if (attempt.ok) {
      console.log(`[v0] ai ok — ${labelOf(candidate)}`)
      return { stream: attempt.stream, usedModel: labelOf(candidate) }
    }

    console.log(`[v0] ai fail [${labelOf(candidate)}] — ${attempt.reason}`)

    if (isFatal(attempt.reason)) {
      // Não revela ao cliente — usa mensagem genérica.
      break
    }
  }

  throw new Error(
    "Estamos com sobrecarga momentânea. Aguarde alguns segundos e tente novamente.",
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

/* ====================== Stream de chat (UIMessage) ====================== */

export interface StreamChatArgs {
  system: string
  messages: UIMessage[]
  temperature?: number
  maxOutputTokens?: number
  chain?: StreamChainId
}

/**
 * Tenta gerar resposta de chat (UI Message Stream) com fallback REAL através
 * da cadeia. Diferente de simplesmente chamar `streamText().toUIMessageStreamResponse()`,
 * aqui provamos o primeiro chunk com `generateText` curto antes de comprometer
 * o stream para a UI — assim erros 429/TPD que ocorrem em runtime acionam o
 * fallback corretamente.
 */
export async function streamChatWithFallback(
  opts: StreamChatArgs,
): Promise<{ response: Response; usedModel: string }> {
  if (!GROQ_API_KEY && !OPENROUTER_API_KEY) {
    throw new Error(
      "Nenhuma chave de IA configurada. Adicione GROQ_API_KEY ou OPENROUTER_API_KEY em Vars.",
    )
  }

  const temperature = opts.temperature ?? 0.5
  const maxTokens = opts.maxOutputTokens ?? 1500
  const chain = liveCandidates(STREAM_CHAINS[opts.chain ?? "chat"])
  const modelMessages = await convertToModelMessages(opts.messages)

  for (const candidate of chain) {
    const lm = resolveModel(candidate)
    if (!lm) continue

    // 1) Prova o modelo com uma chamada CURTA non-stream (16 tokens).
    //    Isso detecta 429/TPD/auth ANTES de comprometer o stream para a UI.
    const probe = await probeChatModel({
      languageModel: lm,
      candidate,
      system: opts.system,
      messages: modelMessages,
      temperature,
    })

    if (!probe.ok) {
      console.log(
        `[v0] chat probe fail [${labelOf(candidate)}] — ${probe.reason}`,
      )
      continue
    }

    // 2) Probe passou — abrimos o stream real.
    try {
      const result = streamText({
        model: lm,
        system: opts.system,
        messages: modelMessages,
        temperature,
        maxOutputTokens: maxTokens,
        onError({ error }) {
          const msg = error instanceof Error ? error.message : String(error)
          console.log(`[v0] chat onError [${labelOf(candidate)}]:`, msg)
          if (isRateLimitError(msg)) {
            markCooldown(labelOf(candidate), parseRetryAfterMs(msg))
          }
        },
      })
      console.log(`[v0] chat streaming via ${labelOf(candidate)}`)
      return {
        response: result.toUIMessageStreamResponse(),
        usedModel: labelOf(candidate),
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      console.log(`[v0] chat stream construct fail [${labelOf(candidate)}]:`, msg)
      if (isRateLimitError(msg)) {
        markCooldown(labelOf(candidate), parseRetryAfterMs(msg))
      }
      continue
    }
  }

  // Mensagem genérica — nunca expõe erro técnico para o usuário.
  throw new Error(
    "Estamos com sobrecarga momentânea. Aguarde alguns segundos e tente novamente.",
  )
}

/** Probe rápido para detectar rate limit antes de comprometer stream para UI. */
async function probeChatModel(args: {
  languageModel: LanguageModel
  candidate: Candidate
  system: string
  messages: Awaited<ReturnType<typeof convertToModelMessages>>
  temperature: number
}): Promise<{ ok: true } | { ok: false; reason: string }> {
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), FIRST_CHUNK_TIMEOUT_MS)

  try {
    await generateText({
      model: args.languageModel,
      system: args.system,
      messages: args.messages,
      temperature: args.temperature,
      maxOutputTokens: 16,
      abortSignal: abort.signal,
    })
    clearTimeout(timer)
    return { ok: true }
  } catch (err) {
    clearTimeout(timer)
    const msg = err instanceof Error ? err.message : String(err)
    if (isRateLimitError(msg)) {
      markCooldown(labelOf(args.candidate), parseRetryAfterMs(msg))
    }
    return { ok: false, reason: msg.slice(0, 220) }
  }
}

/* ====================== Geração de JSON estruturado ====================== */

export interface GenerateJsonArgs {
  system: string
  prompt: string
  temperature?: number
  maxOutputTokens?: number
  chain?: StreamChainId
}

export interface GenerateJsonResult<T> {
  data: T
  usedModel: string
  raw: string
}

export async function generateLegalJson<T = unknown>(
  opts: GenerateJsonArgs,
): Promise<GenerateJsonResult<T>> {
  if (!GROQ_API_KEY && !OPENROUTER_API_KEY) {
    throw new Error(
      "Nenhuma chave de IA configurada. Adicione GROQ_API_KEY ou OPENROUTER_API_KEY em Vars.",
    )
  }

  const temperature = opts.temperature ?? 0.6
  const maxTokens = opts.maxOutputTokens ?? 3500
  const chain = liveCandidates(STREAM_CHAINS[opts.chain ?? "default"])

  for (const candidate of chain) {
    const lm = resolveModel(candidate)
    if (!lm) continue

    try {
      const { text } = await generateText({
        model: lm,
        system: opts.system,
        prompt: opts.prompt,
        temperature,
        maxOutputTokens: maxTokens,
      })

      const parsed = parseJsonLoose<T>(text)
      if (parsed) {
        const label = labelOf(candidate)
        console.log(`[v0] ai json ok — ${label}`)
        return { data: parsed, usedModel: label, raw: text }
      }
      console.log(`[v0] ai json invalid [${labelOf(candidate)}]`)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      console.log(`[v0] ai json fail [${labelOf(candidate)}]:`, msg.slice(0, 160))
      if (isRateLimitError(msg)) {
        markCooldown(labelOf(candidate), parseRetryAfterMs(msg))
      }
    }
  }

  throw new Error(
    "Estamos com sobrecarga momentânea na geração do conteúdo. Aguarde alguns segundos e tente novamente.",
  )
}

function parseJsonLoose<T>(raw: string): T | null {
  if (!raw) return null
  let text = raw.trim()
  const fenceMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)```/i)
  if (fenceMatch) text = fenceMatch[1].trim()
  const firstBrace = text.indexOf("{")
  const lastBrace = text.lastIndexOf("}")
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return null
  }
  text = text.slice(firstBrace, lastBrace + 1)
  try {
    return JSON.parse(text) as T
  } catch {
    /* fallthrough */
  }
  const normalized = text
    .replace(/\/\/[^\n]*/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/,(\s*[}\]])/g, "$1")
  try {
    return JSON.parse(normalized) as T
  } catch {
    return null
  }
}

/* ====================== Tentativa única por modelo ====================== */

type TryOk = { ok: true; stream: ReadableStream<Uint8Array> }
type TryFail = { ok: false; reason: string }
type TryRes = TryOk | TryFail

async function tryModelText(args: {
  languageModel: LanguageModel
  candidate: Candidate
  system: string
  prompt: string
  temperature: number
  maxOutputTokens: number
}): Promise<TryRes> {
  const abort = new AbortController()
  const timer = setTimeout(() => abort.abort(), FIRST_CHUNK_TIMEOUT_MS + 4_000)

  try {
    const result = streamText({
      model: args.languageModel,
      system: args.system,
      prompt: args.prompt,
      temperature: args.temperature,
      maxOutputTokens: args.maxOutputTokens,
      abortSignal: abort.signal,
      onError({ error }) {
        const msg = error instanceof Error ? error.message : String(error)
        if (isRateLimitError(msg)) {
          markCooldown(labelOf(args.candidate), parseRetryAfterMs(msg))
        }
      },
    })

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
      if (isRateLimitError(msg)) {
        markCooldown(labelOf(args.candidate), parseRetryAfterMs(msg))
      }
      return { ok: false, reason: msg.slice(0, 220) }
    }

    if (firstChunk.value.done) {
      return { ok: false, reason: "stream encerrado vazio" }
    }

    const firstText = firstChunk.value.value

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
    if (isRateLimitError(msg)) {
      markCooldown(labelOf(args.candidate), parseRetryAfterMs(msg))
    }
    return { ok: false, reason: msg.slice(0, 220) }
  }
}
