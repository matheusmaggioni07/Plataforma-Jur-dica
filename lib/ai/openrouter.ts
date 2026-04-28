import { generateText, streamText, type LanguageModel } from "ai"
import { createOpenRouter } from "@openrouter/ai-sdk-provider"
import { createGroq } from "@ai-sdk/groq"

/**
 * ============================================================================
 *  Better Call AI — Camada de IA com cadeia híbrida Groq + OpenRouter
 * ============================================================================
 *
 *  Estratégia de resiliência (abril/2026):
 *
 *    PRIMÁRIA — Groq (free tier, latência <500ms TTFT):
 *      1) llama-3.3-70b-versatile  — qualidade alta, 70B, 128K contexto
 *      2) openai/gpt-oss-20b       — alternativa estável e rápida
 *      3) llama-3.1-8b-instant     — fallback ultra-rápido, 8B
 *      4) gemma2-9b-it             — fallback final do free tier Groq
 *
 *    SECUNDÁRIA — OpenRouter `:free` (rede de segurança quando Groq estiver
 *    com rate limit ou indisponível). 3 modelos enxutos.
 *
 *  Cada tentativa tem timeout de 18s para o primeiro byte. Como Groq normalmente
 *  responde em <1s, no caminho feliz a UX é instantânea. A mensagem genérica
 *  "modelos gratuitos indisponíveis" só aparece se TODOS os 7 modelos falharem
 *  em sequência — situação extremamente improvável.
 *
 *  Mantemos o nome do arquivo (`openrouter.ts`) para preservar todos os
 *  imports `@/lib/ai/openrouter` espalhados pelo app.
 * ============================================================================
 */

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY
const GROQ_API_KEY = process.env.GROQ_API_KEY

const HEADERS_EXTRA = {
  "HTTP-Referer": "https://better-call-ai.vercel.app",
  "X-Title": "Better Call AI",
}

/** Tempo máximo aguardando o primeiro chunk de cada modelo. */
const FIRST_CHUNK_TIMEOUT_MS = 18_000

/* ============================ Providers ================================== */

const openrouter = createOpenRouter({
  apiKey: OPENROUTER_API_KEY ?? "",
  headers: HEADERS_EXTRA,
})

const groq = GROQ_API_KEY
  ? createGroq({ apiKey: GROQ_API_KEY })
  : null

/**
 * Mapa explícito provider → slug. Usamos um prefixo `groq:` para diferenciar
 * sem ambiguidade dos slugs do OpenRouter (que sempre contêm `/` e/ou `:free`).
 */
type ProviderId = "groq" | "openrouter"

interface Candidate {
  provider: ProviderId
  slug: string
}

/** Resolve um candidate para um LanguageModel da AI SDK. */
function resolveModel(c: Candidate): LanguageModel | null {
  if (c.provider === "groq") {
    return groq ? (groq(c.slug) as unknown as LanguageModel) : null
  }
  return OPENROUTER_API_KEY
    ? (openrouter.chat(c.slug) as unknown as LanguageModel)
    : null
}

/**
 * Helper público para uso direto (Conselho IA via `useChat`).
 *
 *  - `model("openrouter/free")`  → roteia para OpenRouter
 *  - `model("groq:llama-3.3-70b-versatile")` → roteia para Groq
 *  - Sem prefixo, com `/` ou `:` → OpenRouter (compatibilidade retroativa)
 */
export function model(slug: string): LanguageModel {
  if (slug.startsWith("groq:")) {
    if (!groq) {
      throw new Error("GROQ_API_KEY não configurada.")
    }
    return groq(slug.slice(5)) as unknown as LanguageModel
  }
  if (!OPENROUTER_API_KEY) {
    throw new Error("OPENROUTER_API_KEY não configurada.")
  }
  return openrouter.chat(slug) as unknown as LanguageModel
}

/**
 * Catálogo público — informativo.
 */
export const MODELS = {
  WRITER: "groq:llama-3.3-70b-versatile",
  REASONER: "groq:llama-3.3-70b-versatile",
  CHAT: "groq:llama-3.3-70b-versatile",
} as const

/** Cadeia híbrida — 7 tentativas, Groq primeiro. */
const FALLBACK_CHAIN: Candidate[] = [
  // Cadeia primária — Groq (rápida e estável)
  { provider: "groq", slug: "llama-3.3-70b-versatile" },
  { provider: "groq", slug: "openai/gpt-oss-20b" },
  { provider: "groq", slug: "llama-3.1-8b-instant" },
  { provider: "groq", slug: "gemma2-9b-it" },
  // Cadeia secundária — OpenRouter free (rede de segurança)
  { provider: "openrouter", slug: "openrouter/free" },
  { provider: "openrouter", slug: "meta-llama/llama-3.3-70b-instruct:free" },
  { provider: "openrouter", slug: "google/gemma-3-27b-it:free" },
]

/**
 * Cadeia especializada em geração de código/HTML longo.
 *
 *  Para o Architect (geração de sites HTML completos com 800-1500 linhas)
 *  precisamos de modelos com janela de contexto de saída GRANDE e qualidade
 *  alta em código. Nemotron e DeepSeek são de longe os mais capazes do tier
 *  free do OpenRouter para essa tarefa. Groq fica como último recurso porque
 *  o limite de output do free tier dele costuma cortar HTMLs longos.
 */
const HTML_CHAIN: Candidate[] = [
  { provider: "openrouter", slug: "nvidia/llama-3.1-nemotron-70b-instruct:free" },
  { provider: "openrouter", slug: "deepseek/deepseek-chat-v3-0324:free" },
  { provider: "openrouter", slug: "deepseek/deepseek-r1-0528:free" },
  { provider: "openrouter", slug: "meta-llama/llama-3.3-70b-instruct:free" },
  { provider: "openrouter", slug: "qwen/qwen-2.5-coder-32b-instruct:free" },
  { provider: "openrouter", slug: "google/gemma-3-27b-it:free" },
  { provider: "openrouter", slug: "openrouter/free" },
  // Groq como último fallback — limite de output menor, mas se OpenRouter
  // estiver totalmente fora ainda entrega algo.
  { provider: "groq", slug: "llama-3.3-70b-versatile" },
]

export const STREAM_CHAINS = {
  default: FALLBACK_CHAIN,
  html: HTML_CHAIN,
} as const

export type StreamChainId = keyof typeof STREAM_CHAINS

/* ============================== API pública ============================== */

export type StreamMode = "writer" | "reasoner" | "chat"

export interface StreamLegalArgs {
  system: string
  prompt: string
  mode?: StreamMode
  temperature?: number
  maxOutputTokens?: number
  /** Seleciona uma cadeia especializada — padrão "default". Use "html" para Architect. */
  chain?: StreamChainId
}

export interface StreamLegalResult {
  stream: ReadableStream<Uint8Array>
  usedModel: string
}

/**
 * Tenta gerar texto em streaming usando a cadeia híbrida Groq + OpenRouter.
 * Retorna o primeiro stream que comece a emitir tokens dentro do timeout.
 */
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
  const chain = STREAM_CHAINS[opts.chain ?? "default"]

  for (const candidate of chain) {
    const lm = resolveModel(candidate)
    if (!lm) continue // sem chave → pula silenciosamente

    const attempt = await tryModel({
      languageModel: lm,
      providerLabel: candidate.provider,
      slug: candidate.slug,
      system: opts.system,
      prompt: opts.prompt,
      temperature,
      maxOutputTokens: maxTokens,
    })

    if (attempt.ok) {
      console.log(`[v0] ai ok — ${candidate.provider}:${candidate.slug}`)
      return { stream: attempt.stream, usedModel: `${candidate.provider}:${candidate.slug}` }
    }

    console.log(
      `[v0] ai fail [${candidate.provider}:${candidate.slug}] — ${attempt.reason}`,
    )

    if (isFatal(attempt.reason)) {
      throw new Error(attempt.reason)
    }
  }

  // Mensagem genérica e neutra para o usuário final — não expõe providers.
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

/**
 * Gera JSON estruturado tentando a cadeia inteira até obter um JSON parseável.
 *
 *  Estratégia: cada modelo da cadeia é chamado com `generateText` (não-stream),
 *  o output é limpo de cercas markdown, e o resultado é tentado em JSON.parse.
 *  Se falhar, passa para o próximo modelo. Modelos free sob carga frequentemente
 *  retornam JSON levemente quebrado (trailing commas, comentários) — tentamos
 *  uma normalização leve antes de desistir.
 */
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
  const chain = STREAM_CHAINS[opts.chain ?? "default"]

  const errors: string[] = []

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
        const label = `${candidate.provider}:${candidate.slug}`
        console.log(`[v0] ai json ok — ${label}`)
        return { data: parsed, usedModel: label, raw: text }
      }
      errors.push(`${candidate.slug}: JSON inválido`)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      errors.push(`${candidate.slug}: ${msg.slice(0, 120)}`)
      if (isFatal(msg)) {
        console.log(`[v0] ai json fatal: ${msg}`)
      }
    }
  }

  console.log(`[v0] ai json all failed: ${errors.join(" | ")}`)
  throw new Error(
    "Estamos com sobrecarga momentânea na geração do conteúdo. Aguarde alguns segundos e tente novamente.",
  )
}

/**
 * Tenta parsear JSON de forma tolerante:
 *  - remove cercas markdown ```json ... ```
 *  - extrai o primeiro bloco { ... } válido
 *  - aplica normalizações leves (remove trailing commas, comentários // e /*)
 */
function parseJsonLoose<T>(raw: string): T | null {
  if (!raw) return null

  let text = raw.trim()

  // 1) Remove cercas markdown
  const fenceMatch = text.match(/```(?:json)?\s*\n?([\s\S]*?)```/i)
  if (fenceMatch) text = fenceMatch[1].trim()

  // 2) Extrai do primeiro { até o último } correspondente
  const firstBrace = text.indexOf("{")
  const lastBrace = text.lastIndexOf("}")
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return null
  }
  text = text.slice(firstBrace, lastBrace + 1)

  // 3) Tenta parse direto
  try {
    return JSON.parse(text) as T
  } catch {
    /* fall through para normalizações */
  }

  // 4) Normalizações leves
  let normalized = text
    .replace(/\/\/[^\n]*/g, "") // comentários linha
    .replace(/\/\*[\s\S]*?\*\//g, "") // comentários bloco
    .replace(/,(\s*[}\]])/g, "$1") // trailing commas

  try {
    return JSON.parse(normalized) as T
  } catch {
    return null
  }
}

/* ========================== Heurísticas ================================= */

function isFatal(reason: string): boolean {
  return /\b(401|403|invalid_api_key|insufficient_quota|no auth)\b/i.test(reason)
}

/* ====================== Tentativa única por modelo ====================== */

type TryOk = { ok: true; stream: ReadableStream<Uint8Array> }
type TryFail = { ok: false; reason: string }
type TryRes = TryOk | TryFail

async function tryModel(args: {
  languageModel: LanguageModel
  providerLabel: ProviderId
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
      model: args.languageModel,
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
