import { generateText } from "ai"
import { createGroq } from "@ai-sdk/groq"

/**
 * /api/refine — endpoint do botão "Aprimorar" do Conselho.
 *
 * Recebe o texto que o advogado digitou no prompt e devolve uma
 * versão reescrita: mais precisa juridicamente, com termos técnicos
 * adequados, contexto faltante explicitado, sem floreios. É o
 * equivalente ao "Improve" do harvey.ai — não responde a pergunta,
 * só lapida o pedido para o LLM principal trabalhar melhor.
 */

const groq = createGroq({ apiKey: process.env.GROQ_API_KEY })

const SYSTEM = `Você é um lapidador de prompts jurídicos. Recebe um pedido de um advogado e devolve a MESMA pergunta reescrita com:
- Vocabulário jurídico preciso (substitua termos vagos pelo termo técnico correto).
- Estrutura clara: contexto → fato → pedido.
- Lacunas óbvias preenchidas com placeholders explícitos como [parte autora] ou [comarca] quando o original não informar.
- Mantenha a intenção original e a língua portuguesa.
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

    const { text } = await generateText({
      model: groq("llama-3.3-70b-versatile"),
      system: SYSTEM,
      prompt: value,
      temperature: 0.2,
    })

    return Response.json({ refined: text.trim() })
  } catch (error) {
    console.log("[v0] /api/refine error:", error)
    return Response.json(
      { error: "Não foi possível aprimorar o texto agora." },
      { status: 500 },
    )
  }
}
