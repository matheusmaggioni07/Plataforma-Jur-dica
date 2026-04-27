import { createOpenRouter } from "@openrouter/ai-sdk-provider"

/**
 * Cliente OpenRouter centralizado.
 * Toda a IA da Better Call AI passa por aqui — somente modelos FREE.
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
 * Catálogo de modelos FREE selecionados — todos com excelente desempenho
 * em português brasileiro e raciocínio jurídico.
 *
 * - WRITER: redação formal, peças processuais, copy. PT-BR de alto padrão.
 * - REASONER: chain-of-thought para análise preditiva, dossiê e estratégia.
 * - CHAT: equilíbrio velocidade/qualidade para conversa em tempo real.
 *
 * Todos são roteados via :free no OpenRouter (custo zero por token).
 */
export const MODELS = {
  /** DeepSeek V3.1 — escrita formal, jurídica e criativa em PT-BR. */
  WRITER: "deepseek/deepseek-chat-v3.1:free",
  /** DeepSeek R1 — reasoning model com chain-of-thought, ideal para análise. */
  REASONER: "deepseek/deepseek-r1-0528:free",
  /** DeepSeek V3.1 — também usado no chat por velocidade. */
  CHAT: "deepseek/deepseek-chat-v3.1:free",
} as const

/**
 * Helper que devolve uma instância do modelo para passar diretamente
 * ao streamText / generateText do AI SDK.
 */
export function model(slug: (typeof MODELS)[keyof typeof MODELS]) {
  return openrouter.chat(slug)
}
