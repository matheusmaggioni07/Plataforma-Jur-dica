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
 *  Specter — Camada de IA via OpenRouter free (com cooldown automático)
 * ============================================================================
 *
 *  Estratégia (abril/2026):
 *
 *    OBJETIVO: usar apenas a frota free do OpenRouter para Ross/Harvey/Sherlock/
 *    Architect/Conselho IA. O Saul (análise tática de audiência) é a única
 *    exceção — ele fala direto com Groq via HTTP em sua própria rota,
 *    porque devolve JSON pequeno e a latência precisa ser mínima.
 *
 *    Por que OpenRouter free para o resto?
 *      - Qualidade superior em texto longo em PT-BR (Nemotron 3 Super,
 *        gpt-oss-120b, GLM 4.5 Air, MiniMax M2.5, Gemma 4 31B).
 *      - Cada modelo `:free` tem cota INDEPENDENTE — uma chain ampla com
 *        8-10 slugs garante que sempre haja um disponível.
 *      - Sem cap diário compartilhado como o Groq TPD.
 *
 *    Resiliência:
 *      - Cooldown em memória: 429/TPD marca o modelo como indisponível pelo
 *        retry-after e pula em todas as chamadas seguintes.
 *      - Timeout de 18s no primeiro byte; falha aciona o próximo da chain.
 *      - Três cadeias especializadas:
 *          • `default` — peças longas (Ross/Harvey/Sherlock): reasoning forte
 *          • `chat`    — Conselho IA: latência mais baixa, modelos rápidos
 *          • `html`    — Architect: contexto/output grande para HTML
 *      - Mensagem genérica ao usuário — nunca vaza erro técnico.
 * ============================================================================
 */

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY
const GROQ_API_KEY = process.env.GROQ_API_KEY

const HEADERS_EXTRA = {
  "HTTP-Referer": "https://specter.legal",
  "X-Title": "Specter",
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
  WRITER: "nvidia/nemotron-3-super:free",
  REASONER: "openai/gpt-oss-120b:free",
  CHAT: "z-ai/glm-4.5-air:free",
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
 * `default` — peças longas e reasoning forte (Ross / Harvey / Sherlock).
 * Lideram modelos com reasoning de ponta e janela de contexto ampla.
 * Sem Groq aqui: ele fica reservado ao Saul.
 */
const DEFAULT_CHAIN: Candidate[] = [
  // ── Top tier reasoning (abril/2026) ────────────────────────────────────
  { provider: "openrouter", slug: "nvidia/nemotron-3-super:free" },        // 120B MoE · 1M ctx · #1 weekly
  { provider: "openrouter", slug: "openai/gpt-oss-120b:free" },            // 117B MoE · reasoning configurável
  { provider: "openrouter", slug: "z-ai/glm-4.5-air:free" },               // hybrid thinking mode · agent-centric
  { provider: "openrouter", slug: "minimax/minimax-m2.5:free" },           // SOTA · 197K ctx
  { provider: "openrouter", slug: "google/gemma-4-31b:free" },             // 30.7B · 256K ctx · multilingual 140+
  // ── Reasoning estabilizado (fallbacks confiáveis) ──────────────────────
  { provider: "openrouter", slug: "deepseek/deepseek-chat-v3-0324:free" },
  { provider: "openrouter", slug: "nvidia/llama-3.1-nemotron-70b-instruct:free" },
  { provider: "openrouter", slug: "meta-llama/llama-3.3-70b-instruct:free" },
  // ── Auto-router como rede final ────────────────────────────────────────
  { provider: "openrouter", slug: "openrouter/free" },
]

/**
 * `chat` — Conselho IA, alta frequência. Prioriza modelos rápidos com
 * thinking mode opcional. Cada `:free` tem cota independente.
 */
const CHAT_CHAIN: Candidate[] = [
  // ── Rápidos e sólidos ──────────────────────────────────────────────────
  { provider: "openrouter", slug: "z-ai/glm-4.5-air:free" },               // baixa latência · agente
  { provider: "openrouter", slug: "openai/gpt-oss-20b:free" },             // 21B MoE · single-GPU · low latency
  { provider: "openrouter", slug: "google/gemma-4-31b:free" },             // novo (abr/2026)
  { provider: "openrouter", slug: "minimax/minimax-m2.5:free" },
  // ── Top tier (se os rápidos cairem) ────────────────────────────────────
  { provider: "openrouter", slug: "nvidia/nemotron-3-super:free" },
  { provider: "openrouter", slug: "openai/gpt-oss-120b:free" },
  // ── Fallbacks proven ───────────────────────────────────────────────────
  { provider: "openrouter", slug: "meta-llama/llama-3.3-70b-instruct:free" },
  { provider: "openrouter", slug: "deepseek/deepseek-chat-v3-0324:free" },
  { provider: "openrouter", slug: "google/gemma-3-27b-it:free" },
  { provider: "openrouter", slug: "qwen/qwen-2.5-7b-instruct:free" },
  { provider: "openrouter", slug: "mistralai/mistral-7b-instruct:free" },
  // ── Auto-router ────────────────────────────────────────────────────────
  { provider: "openrouter", slug: "openrouter/free" },
]

/**
 * `html` — Architect (HTML longo + JSON estruturado). Prioriza modelos
 * com contexto grande e output extenso, com expertise em código.
 */
const HTML_CHAIN: Candidate[] = [
  { provider: "openrouter", slug: "nvidia/nemotron-3-super:free" },        // 1M ctx, ideal pra HTML longo
  { provider: "openrouter", slug: "openai/gpt-oss-120b:free" },            // structured output forte
  { provider: "openrouter", slug: "z-ai/glm-4.5-air:free" },
  { provider: "openrouter", slug: "qwen/qwen-2.5-coder-32b-instruct:free" }, // coder dedicado
  { provider: "openrouter", slug: "nvidia/llama-3.1-nemotron-70b-instruct:free" },
  { provider: "openrouter", slug: "deepseek/deepseek-chat-v3-0324:free" },
  { provider: "openrouter", slug: "meta-llama/llama-3.3-70b-instruct:free" },
  { provider: "openrouter", slug: "openrouter/free" },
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
