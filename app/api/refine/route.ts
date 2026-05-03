import { generateText } from "ai"
import { model, STREAM_CHAINS } from "@/lib/ai/openrouter"

/**
 * /api/refine — endpoint do botão "Aprimorar" do Conselho.
 *
 * Recebe o texto que o advogado digitou no prompt e devolve uma
 * versão reescrita: mais precisa juridicamente, com termos técnicos
 * adequados, contexto faltante explicitado, sem floreios. É o
 * equivalente ao "Improve" do harvey.ai — não responde a pergunta,
 * só lapida o pedido para o LLM principal trabalhar melhor.
 *
 * Roda na frota free do OpenRouter via `lib/ai/openrouter.ts`. Como é
 * um one-shot rápido (não-streaming) e o output é curto, tentamos a
 * cadeia `chat` (modelos de baixa latência) com fallback automático.
 */

export const maxDuration = 30

const SYSTEM = `Você é um lapidador de prompts jurídicos. Recebe um pedido de um advogado brasileiro e devolve a MESMA pergunta reescrita com:
- Vocabulário jurídico preciso (substitua termos vagos pelo termo técnico correto: "processo" → "feito", "pessoa" → "parte autora/ré", etc).
- Estrutura clara: contexto → fato → tese → pedido.
- Lacunas óbvias preenchidas com placeholders explícitos como [parte autora] ou [comarca] quando o original não informar.
- Mantenha a intenção original e o português brasileiro.
- NÃO responda à pergunta. Apenas reescreva.
- Devolva APENAS o texto reescrito, sem aspas, sem comentários, sem prefixos como "Versão aprimorada:".`

export async function POST(req: Request) {
  try {
    const { prompt } = (await req.json()) as { prompt?: string }
    const value = (prompt ?? "").trim()

    if (value.length === 0) {
      return Response.json({ refined: "" })
    }
    if (value.length > 4000) {
      return Response.json(
        { error: "Texto muito longo para aprimorar." },
        { status: 400 },
      )
    }

    // Usa a cadeia `chat` (modelos rápidos) — refinar é one-shot curto.
    // Itera o catálogo até encontrar um modelo livre.
    const candidates = STREAM_CHAINS.chat
    let lastError: unknown = null

    for (const candidate of candidates) {
      if (candidate.provider !== "openrouter") continue
      try {
        const { text } = await generateText({
          model: model(candidate.slug),
          system: SYSTEM,
          prompt: value,
          temperature: 0.2,
          maxOutputTokens: 800,
        })
        if (text && text.trim()) {
          return Response.json({ refined: text.trim() })
        }
      } catch (err) {
        lastError = err
        continue
      }
    }

    console.log("[v0] /api/refine all candidates failed:", lastError)
    return Response.json(
      { error: "Não foi possível aprimorar o texto agora." },
      { status: 503 },
    )
  } catch (error) {
    console.log("[v0] /api/refine fatal:", error)
    return Response.json(
      { error: "Não foi possível aprimorar o texto agora." },
      { status: 500 },
    )
  }
}
