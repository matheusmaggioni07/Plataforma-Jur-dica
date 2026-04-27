import { streamLegalText, legalTextResponse } from "@/lib/ai/openrouter"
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

    // Validar campos required (server-side)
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

    const { stream, usedModel } = await streamLegalText({
      system,
      prompt,
      mode: "writer",
      temperature: 0.55,
      maxOutputTokens: 4500,
    })

    return legalTextResponse(stream, usedModel)
  } catch (err) {
    console.log("[v0] closer route fatal:", err)
    const message =
      err instanceof Error ? err.message : "Erro inesperado na geração da peça."
    return Response.json({ error: message }, { status: 503 })
  }
}
