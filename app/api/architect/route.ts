import { streamLegalText, legalTextResponse } from "@/lib/ai/openrouter"
import {
  buildSystemPrompt,
  buildUserPrompt,
  getTemplate,
  type ArchitectInput,
  type TemplateId,
} from "@/lib/architect/templates"

export const maxDuration = 90

interface ArchitectBody extends Partial<ArchitectInput> {
  templateId?: TemplateId
}

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as ArchitectBody

    if (!body.firmName) {
      return Response.json(
        { error: "Informe o nome do escritório." },
        { status: 400 },
      )
    }

    const input: ArchitectInput = {
      firmName: body.firmName,
      areas: body.areas ?? "",
      tone: body.tone ?? "Sóbrio e premium",
      audience: body.audience ?? "",
      edge: body.edge ?? "",
      templateId: body.templateId ?? "boutique-classic",
      includeTeam: body.includeTeam ?? false,
      includeTestimonials: body.includeTestimonials ?? true,
      contactEmail: body.contactEmail,
      contactPhone: body.contactPhone,
      contactCity: body.contactCity,
    }

    const template = getTemplate(input.templateId)
    const system = buildSystemPrompt(template)
    const prompt = buildUserPrompt(input)

    const { stream, usedModel } = await streamLegalText({
      system,
      prompt,
      mode: "writer",
      temperature: 0.6,
      maxOutputTokens: 8000,
      chain: "html",
    })

    return legalTextResponse(stream, usedModel)
  } catch (err) {
    console.log("[v0] architect route fatal:", err)
    const message =
      err instanceof Error ? err.message : "Erro inesperado no Architect."
    return Response.json({ error: message }, { status: 503 })
  }
}
