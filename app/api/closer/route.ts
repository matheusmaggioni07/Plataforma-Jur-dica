import { streamLegalText, legalTextResponse } from "@/lib/ai/openrouter"
import {
  buildPecaPrompt,
  buildPecaSystemPrompt,
  getPecaById,
} from "@/lib/ai/peca-catalog"
import { instrumentTextStream } from "@/lib/activity/instrument-stream"
import { createClient } from "@/lib/supabase/server"

export const maxDuration = 90

export async function POST(req: Request) {
  try {
    // Captura o user.id ENQUANTO os cookies ainda estão vivos no request
    // scope. Usamos esse id na instrumentação do stream — o log é gravado
    // via admin client (service-role) e NÃO depende de cookies no flush.
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    const userId = user?.id ?? null

    const body = await req.json().catch(() => ({}))
    const { pecaId, values, sherlockIntel } = body as {
      pecaId?: string
      values?: Record<string, string>
      sherlockIntel?: string | null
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
    const prompt = buildPecaPrompt(peca, userValues, sherlockIntel ?? null)

    const { stream, usedModel } = await streamLegalText({
      system,
      prompt,
      mode: "writer",
      temperature: 0.5,
      // 8000 tokens — suficiente para uma inicial completa com cabeçalho,
      // qualificações, fatos numerados, fundamentos com legislação,
      // tutela, pedidos, provas, valor da causa e fecho. Antes era 4500
      // e cortava a peça em "II - DO DIREITO".
      maxOutputTokens: 8000,
    })

    const pecaTitle = peca.label
    const partyHint =
      userValues.parteA ||
      userValues.requerente ||
      userValues.autor ||
      userValues.exequente ||
      userValues.recorrente ||
      userValues.executado ||
      ""
    const detail = partyHint
      ? `Peça gerada · ${pecaTitle} · ${String(partyHint).slice(0, 80)}`
      : `Peça gerada · ${pecaTitle} · pronta para refino com Harvey`

    const instrumented = instrumentTextStream(stream, {
      activity: {
        userId,
        module: "ross",
        kind: "peca_generated",
        title: pecaTitle,
        detail,
        meta: { pecaId, usedModel },
        notify: {
          title: `Ross concluiu: ${pecaTitle}`,
          detail: "Peça gerada e pronta para refino com Harvey.",
          link: "/dashboard/closer",
        },
      },
      savePecaAs: {
        userId,
        module: "ross",
        pecaType: pecaId,
        title: pecaTitle,
        meta: { values: userValues, usedModel },
      },
      minOutputChars: 400,
    })

    return legalTextResponse(instrumented, usedModel)
  } catch (err) {
    console.log("[v0] closer route fatal:", err)
    const message =
      err instanceof Error ? err.message : "Erro inesperado na geração da peça."
    return Response.json({ error: message }, { status: 503 })
  }
}
