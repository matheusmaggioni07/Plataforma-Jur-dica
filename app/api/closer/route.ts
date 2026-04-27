import { streamText } from "ai"
import { MODELS, model } from "@/lib/ai/openrouter"
import {
  buildPecaPrompt,
  buildPecaSystemPrompt,
  getPecaById,
} from "@/lib/ai/peca-catalog"

export const maxDuration = 60

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}))
    const { pecaId, values } = body as {
      pecaId?: string
      values?: Record<string, string>
    }

    if (!pecaId) {
      return Response.json({ error: "Tipo de peça é obrigatório." }, { status: 400 })
    }

    const peca = getPecaById(pecaId)
    if (!peca) {
      return Response.json({ error: "Peça não encontrada no catálogo." }, { status: 400 })
    }

    const userValues = values ?? {}

    // Validar campos required
    const missing = peca.fields
      .filter((f) => f.required && !(userValues[f.id] ?? "").trim())
      .map((f) => f.label)

    if (missing.length > 0) {
      return Response.json(
        { error: `Preencha os campos obrigatórios: ${missing.join(", ")}.` },
        { status: 400 },
      )
    }

    const system = buildPecaSystemPrompt(peca)
    const prompt = buildPecaPrompt(peca, userValues)

    if (!process.env.OPENROUTER_API_KEY) {
      return Response.json(
        {
          error:
            "OPENROUTER_API_KEY não configurada. Adicione em Vars no canto superior direito.",
        },
        { status: 500 },
      )
    }

    const result = streamText({
      model: model(MODELS.WRITER),
      system,
      prompt,
      temperature: 0.55,
      onError({ error }) {
        console.log("[v0] closer streamText error:", error)
      },
    })

    return result.toTextStreamResponse({
      headers: {
        "Cache-Control": "no-store, no-transform",
        "X-Accel-Buffering": "no",
      },
    })
  } catch (err) {
    console.log("[v0] closer route fatal:", err)
    const message =
      err instanceof Error ? err.message : "Erro inesperado na geração da peça."
    return Response.json({ error: message }, { status: 500 })
  }
}
