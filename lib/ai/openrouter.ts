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
  // O primário é o roteador free do OpenRouter — ele decide qual modelo usar
  // a cada requisição com base nos requisitos. Os slugs específicos abaixo
  // são fallbacks documentais para auditoria.
  WRITER: "openrouter/free",
  REASONER: "openrouter/free",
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
  return /\b(401|403|invalid_api_key|no auth|api key.*invalid|unauthorized)\b/i.test(
    reason,
  )
}

/**
 * 402 Payment Required / saldo insuficiente — não é fatal global (a
 * chave funciona), mas o slug em questão exige saldo que não temos.
 * Cooldown médio (1h) para evitar repetir nesse mesmo slug logo.
 */
function isInsufficientBalanceError(reason: string): boolean {
  return /\b(402|payment.?required|insufficient.?balance|insufficient.?credits|requires.?credits|out.?of.?credits)\b/i.test(
    reason,
  )
}

/**
 * Detecta erros de modelo inválido/descontinuado/mal formado.
 * Não é rate-limit nem é fatal de auth — é específico do slug.
 *
 * IMPORTANTE: a regex foi endurecida para NÃO mais casar `400` ou `404`
 * sozinhos, porque OpenRouter devolve esses códigos para vários problemas
 * temporários (formato de prompt, JSON inválido, parâmetro fora de range)
 * que NÃO indicam slug morto. Casar números soltos antes deixava todo
 * modelo em cooldown de 12h após um único Bad Request, esvaziando a chain.
 */
function isInvalidModelError(reason: string): boolean {
  return /\b(model.?not.?found|no endpoints found|not a valid model|unknown.?model|model.?deprecated|unsupported.?model|invalid.?model.?id|model.?does.?not.?exist)\b/i.test(
    reason,
  )
}

/* ============================== Cadeias =================================== */

/**
 * Catálogo (abril/2026) — três camadas:
 *
 *   1) META-ROUTERS DO OPENROUTER (primários — sempre tentar primeiro)
 *      - openrouter/auto   → roteia para QUALQUER modelo disponível
 *                            (free + paid). Caso o nosso saldo permita.
 *      - openrouter/free   → roteia apenas entre modelos FREE disponíveis,
 *                            seleciona com base nos requisitos da requisição.
 *                            Recomendado oficialmente pelo OpenRouter (página
 *                            "Free AI Models", abr/2026): "the simplest way to
 *                            get started ... a router that automatically
 *                            selects from available free models based on your
 *                            request's requirements".
 *      Vantagem decisiva: o próprio OpenRouter alterna entre modelos free e
 *      reseta cota INTERNAMENTE — nunca caímos em "cota esgotada do
 *      modelo X".
 *
 *   2) CATÁLOGO MANUAL FREE (rede de segurança caso os roteadores caiam)
 *      Slugs validados via OpenRouter API (abril/2026):
 *      - tencent/hy3-preview:free                       (1.32T tokens, #1 weekly)
 *      - nvidia/nemotron-3-super-120b-a12b:free         (737B, 120B MoE, 1M ctx)
 *      - inclusionai/ling-2.6-1t:free                   (478B, 1T params)
 *      - openai/gpt-oss-120b:free                       (104B, 117B MoE)
 *      - z-ai/glm-4.5-air:free                          (79.2B, hybrid thinking)
 *      - openai/gpt-oss-20b:free                        (23.4B, low-latency)
 *      - google/gemma-4-31b-it:free                     (18.5B, 256K ctx, 140 idiomas)
 *      - nvidia/nemotron-nano-9b-v2:free                (15.8B, 128K ctx)
 *      - google/gemma-4-26b-a4b-it:free                 (9.33B, MoE)
 *      - deepseek/deepseek-chat-v3-0324:free            (proven em PT-BR)
 *      - deepseek/deepseek-r1:free                      (chain-of-thought)
 *      - meta-llama/llama-3.3-70b-instruct:free         (histórico estável)
 *
 *   3) Modelos descontinuados/anunciados para remoção NÃO entram no catálogo.
 */

/**
 * Meta-router oficial gratuito do OpenRouter, primário em todas as chains.
 * Caso ele rejeite (cota global do free/200K context excedido), caímos no
 * catálogo manual abaixo.
 *
 * IMPORTANTE: NÃO usamos mais `openrouter/auto`. Ele tem "Pricing varied" e
 * roteia para modelos PAGOS — sem saldo na conta, todo request retorna 402
 * Payment Required, fazendo cada interação gastar uma rodada de probe
 * inútil antes de cair no fallback. `openrouter/free` é o único meta-router
 * apropriado para 100% gratuito.
 */
const META_ROUTERS: Candidate[] = [
  { provider: "openrouter", slug: "openrouter/free" },
]

/**
 * `default` — peças longas e reasoning forte (Ross / Harvey / Sherlock).
 * Após os meta-routers, prioriza reasoning SOTA e contexto amplo.
 */
const DEFAULT_CHAIN: Candidate[] = [
  ...META_ROUTERS,
  // ── Top tier reasoning (abril/2026, ranked por uso real) ───────────────
  { provider: "openrouter", slug: "tencent/hy3-preview:free" },                       // #1 weekly — 1.32T tokens
  { provider: "openrouter", slug: "nvidia/nemotron-3-super-120b-a12b:free" },         // 120B MoE · 1M ctx
  { provider: "openrouter", slug: "inclusionai/ling-2.6-1t:free" },                   // 1T params · raciocínio rápido
  { provider: "openrouter", slug: "openai/gpt-oss-120b:free" },                       // 117B MoE · reasoning configurável
  { provider: "openrouter", slug: "z-ai/glm-4.5-air:free" },                          // hybrid thinking mode
  { provider: "openrouter", slug: "deepseek/deepseek-r1:free" },                      // chain-of-thought
  // ── Proven em PT-BR (alta confiabilidade) ──────────────────────────────
  { provider: "openrouter", slug: "deepseek/deepseek-chat-v3-0324:free" },
  { provider: "openrouter", slug: "google/gemma-4-31b-it:free" },
  { provider: "openrouter", slug: "meta-llama/llama-3.3-70b-instruct:free" },
  // ── Compactos como rede final ──────────────────────────────────────────
  { provider: "openrouter", slug: "nvidia/nemotron-nano-9b-v2:free" },
  { provider: "openrouter", slug: "openai/gpt-oss-20b:free" },
]

/**
 * `chat` — Conselho IA, alta frequência. Prioriza low-latency após os meta-routers.
 */
const CHAT_CHAIN: Candidate[] = [
  ...META_ROUTERS,
  // ── Rápidos e sólidos ──────────────────────────────────────────────────
  { provider: "openrouter", slug: "z-ai/glm-4.5-air:free" },                          // hybrid thinking · agent-centric
  { provider: "openrouter", slug: "openai/gpt-oss-20b:free" },                        // 21B MoE · single-GPU low-latency
  { provider: "openrouter", slug: "nvidia/nemotron-nano-9b-v2:free" },                // 9B compact · 128K ctx
  { provider: "openrouter", slug: "google/gemma-4-26b-a4b-it:free" },                 // MoE 3.8B ativos
  // ── Top tier se os rápidos cairem ──────────────────────────────────────
  { provider: "openrouter", slug: "tencent/hy3-preview:free" },
  { provider: "openrouter", slug: "openai/gpt-oss-120b:free" },
  // ── Fallbacks proven ───────────────────────────────────────────────────
  { provider: "openrouter", slug: "google/gemma-4-31b-it:free" },
  { provider: "openrouter", slug: "deepseek/deepseek-chat-v3-0324:free" },
  { provider: "openrouter", slug: "meta-llama/llama-3.3-70b-instruct:free" },
]

/**
 * `html` — Architect (HTML longo + JSON estruturado).
 * Após meta-routers, prioriza contexto/output grande e structured output confiável.
 */
const HTML_CHAIN: Candidate[] = [
  ...META_ROUTERS,
  { provider: "openrouter", slug: "openai/gpt-oss-120b:free" },                       // structured output nativo
  { provider: "openrouter", slug: "tencent/hy3-preview:free" },                       // programming #2 · 262K ctx
  { provider: "openrouter", slug: "nvidia/nemotron-3-super-120b-a12b:free" },         // 1M ctx — HTML longo cabe
  { provider: "openrouter", slug: "z-ai/glm-4.5-air:free" },                          // agent + tool calling
  { provider: "openrouter", slug: "deepseek/deepseek-chat-v3-0324:free" },            // proven em JSON em PT-BR
  { provider: "openrouter", slug: "google/gemma-4-31b-it:free" },                     // structured output + 256K
  { provider: "openrouter", slug: "meta-llama/llama-3.3-70b-instruct:free" },
  { provider: "openrouter", slug: "openai/gpt-oss-20b:free" },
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

    // Slug realmente inválido/depreciado (regex endurecida) — 1h de
    // cooldown. Antes era 12h, mas isso vinha esvaziando a chain após
    // qualquer Bad Request mal classificado.
    if (isInvalidModelError(attempt.reason)) {
      markCooldown(labelOf(candidate), 60 * 60 * 1000)
    } else if (isInsufficientBalanceError(attempt.reason)) {
      // 402 — slug exige saldo. Bloqueia por 1h.
      markCooldown(labelOf(candidate), 60 * 60 * 1000)
    }

    if (isFatal(attempt.reason)) {
      // Auth global quebrada. Não revela detalhe ao cliente.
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
 * da cadeia.
 *
 * Estratégia (revisada): usamos `generateText` (non-stream) para validar o
 * candidato — se ele responder com sucesso, materializamos o texto em um
 * UI Message Stream sintético. Isso elimina a necessidade de fazer 2
 * chamadas (probe + stream) por interação, que dobrava o consumo de cota
 * e ainda deixava brechas em que o probe passava mas o stream estourava.
 *
 * Trade-off: perde-se o efeito "palavra-a-palavra" — a UI recebe o texto
 * de uma vez. Em troca, ganhamos confiabilidade total e meia cota de
 * gasto. O efeito é compensado por um typing-indicator no front.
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

    const abort = new AbortController()
    const timer = setTimeout(() => abort.abort(), FIRST_CHUNK_TIMEOUT_MS + 8_000)

    try {
      const { text } = await generateText({
        model: lm,
        system: opts.system,
        messages: modelMessages,
        temperature,
        maxOutputTokens: maxTokens,
        abortSignal: abort.signal,
      })
      clearTimeout(timer)

      if (!text || !text.trim()) {
        console.log(`[v0] chat empty response [${labelOf(candidate)}] — pulando`)
        continue
      }

      console.log(`[v0] chat ok via ${labelOf(candidate)}`)
      return {
        response: streamTextAsUIMessage(text),
        usedModel: labelOf(candidate),
      }
    } catch (err) {
      clearTimeout(timer)
      const msg = err instanceof Error ? err.message : String(err)
      console.log(`[v0] chat fail [${labelOf(candidate)}]:`, msg.slice(0, 220))

      if (isRateLimitError(msg)) {
        markCooldown(labelOf(candidate), parseRetryAfterMs(msg))
      } else if (isInsufficientBalanceError(msg)) {
        markCooldown(labelOf(candidate), 60 * 60 * 1000)
      } else if (isInvalidModelError(msg)) {
        markCooldown(labelOf(candidate), 60 * 60 * 1000)
      } else if (isFatal(msg)) {
        // Auth global — interrompe a chain.
        break
      }
      continue
    }
  }

  // Mensagem genérica — nunca expõe erro técnico para o usuário.
  throw new Error(
    "Estamos com sobrecarga momentânea. Aguarde alguns segundos e tente novamente.",
  )
}

/**
 * Converte um texto pronto em UI Message Stream Response no protocolo
 * que o `useChat` do AI SDK espera. Emite o texto em chunks de ~64 chars
 * para preservar o efeito de digitação, sem precisar manter conexão real
 * com o provedor.
 */
function streamTextAsUIMessage(text: string): Response {
  const messageId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  const encoder = new TextEncoder()

  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (obj: unknown) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`))
      }

      send({ type: "start" })
      send({ type: "start-step" })
      send({ type: "text-start", id: messageId })

      // Emite o texto em pedaços ~64 chars para sensação de digitação,
      // sem manter conexão com o provedor.
      const chunkSize = 64
      for (let i = 0; i < text.length; i += chunkSize) {
        send({
          type: "text-delta",
          id: messageId,
          delta: text.slice(i, i + chunkSize),
        })
        // Pequeno yield para o browser ir renderizando.
        await new Promise((r) => setTimeout(r, 8))
      }

      send({ type: "text-end", id: messageId })
      send({ type: "finish-step" })
      send({ type: "finish" })
      controller.enqueue(encoder.encode(`data: [DONE]\n\n`))
      controller.close()
    },
  })

  return new Response(body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "x-vercel-ai-ui-message-stream": "v1",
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
 * Geração non-stream de texto livre (sem JSON parsing). Usada pelo Closer
 * para gerar capítulos individuais da peça com chamadas curtas — assim
 * cada capítulo cabe folgadamente no teto interno de output dos modelos
 * free, e a peça final NUNCA fica truncada.
 *
 * Falha em silêncio com fallback através da chain (igual `generateLegalJson`).
 */
export interface GenerateTextArgs {
  system: string
  prompt: string
  temperature?: number
  maxOutputTokens?: number
  chain?: StreamChainId
}

export interface GenerateTextResult {
  text: string
  usedModel: string
}

export async function generateLegalText(
  opts: GenerateTextArgs,
): Promise<GenerateTextResult> {
  if (!GROQ_API_KEY && !OPENROUTER_API_KEY) {
    throw new Error(
      "Nenhuma chave de IA configurada. Adicione GROQ_API_KEY ou OPENROUTER_API_KEY em Vars.",
    )
  }

  const temperature = opts.temperature ?? 0.55
  const maxTokens = opts.maxOutputTokens ?? 2200
  const chainId = opts.chain ?? "default"
  let chain = liveCandidates(STREAM_CHAINS[chainId])

  // Auto-recovery (igual generateLegalJson): se a chain inteira estiver em
  // cooldown, reseta para forçar retry — evita que falhas transientes
  // antigas bloqueiem todas as gerações por 1h.
  if (chain.length === 0) {
    console.log(
      `[v0] ai chain '${chainId}' inteira em cooldown — resetando cooldowns para forçar retry`,
    )
    for (const c of STREAM_CHAINS[chainId]) {
      cooldownRegistry.delete(labelOf(c))
    }
    chain = liveCandidates(STREAM_CHAINS[chainId])
  }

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

      const cleaned = (text ?? "").trim()
      if (cleaned.length > 0) {
        const label = labelOf(candidate)
        console.log(`[v0] ai text ok — ${label} (${cleaned.length} chars)`)
        return { text: cleaned, usedModel: label }
      }
      console.log(`[v0] ai text empty [${labelOf(candidate)}]`)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      console.log(
        `[v0] ai text fail [${labelOf(candidate)}]:`,
        msg.slice(0, 160),
      )
      if (isRateLimitError(msg)) {
        markCooldown(labelOf(candidate), parseRetryAfterMs(msg))
      } else if (isInsufficientBalanceError(msg)) {
        markCooldown(labelOf(candidate), 60 * 60 * 1000)
      } else if (isInvalidModelError(msg)) {
        markCooldown(labelOf(candidate), 60 * 60 * 1000)
      }
    }
  }

  throw new Error(
    "Estamos com sobrecarga momentânea na geração do texto. Aguarde alguns segundos e tente novamente.",
  )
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
  const chainId = opts.chain ?? "default"
  let chain = liveCandidates(STREAM_CHAINS[chainId])

  // Auto-recovery: se TODOS os modelos da chain estão em cooldown, reseta os
  // cooldowns desses modelos e tenta novamente. Isso evita o cenário em que
  // alguns 400/timeouts acumulam cooldowns de 1h e bloqueiam toda a chain.
  if (chain.length === 0) {
    console.log(
      `[v0] ai chain '${chainId}' inteira em cooldown — resetando cooldowns para forçar retry`,
    )
    for (const c of STREAM_CHAINS[chainId]) {
      cooldownRegistry.delete(labelOf(c))
    }
    chain = liveCandidates(STREAM_CHAINS[chainId])
  }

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
      } else if (isInsufficientBalanceError(msg)) {
        markCooldown(labelOf(candidate), 60 * 60 * 1000)
      } else if (isInvalidModelError(msg)) {
        markCooldown(labelOf(candidate), 60 * 60 * 1000)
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
      } else if (isInsufficientBalanceError(msg)) {
        markCooldown(labelOf(args.candidate), 60 * 60 * 1000)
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
