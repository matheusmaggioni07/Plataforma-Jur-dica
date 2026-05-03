import { after } from "next/server"
import { generateLegalJson } from "@/lib/ai/openrouter"
import {
  buildSystemPrompt,
  buildUserPrompt,
  getTemplate,
  type ArchitectInput,
  type TemplateId,
} from "@/lib/architect/templates"
import { renderSite } from "@/lib/architect/skeletons"
import type { SiteContent } from "@/lib/architect/types"
import { sanitizeContent } from "@/lib/architect/sanitize"
import { logActivity, savePeca } from "@/lib/activity/logger"
import { createClient } from "@/lib/supabase/server"

export const maxDuration = 60

interface ArchitectBody extends Partial<ArchitectInput> {
  templateId?: TemplateId
}

export async function POST(req: Request) {
  try {
    // Captura user.id ENQUANTO os cookies estão vivos. O log via after()
    // pode rodar depois da Response, então usamos admin client passando o id.
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    const userId = user?.id ?? null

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

    // Tenta gerar via IA. Se falhar (cota, timeout, slug inválido, etc.),
    // ENTREGAMOS MESMO ASSIM um site com a copy padrão derivada dos campos
    // do form — `sanitizeContent({}, input)` produz uma cópia decente que
    // o usuário pode editar no painel. Nenhuma falha de IA bloqueia o
    // produto: o Architect SEMPRE devolve um site renderizável.
    let aiData: Partial<SiteContent> = {}
    let usedModel = "fallback:static-template"
    let usedFallback = true
    try {
      const result = await generateLegalJson<SiteContent>({
        system,
        prompt,
        temperature: 0.65,
        // 2800 tokens é o sweet-spot: cabe o JSON completo do site nos
        // modelos free menores sem truncar (motivo principal de falhas
        // antes — modelos com output cap ~3K cortavam o JSON antes de
        // fechar e o parser retornava null em sequência).
        maxOutputTokens: 2800,
        chain: "html",
      })
      aiData = result.data
      usedModel = result.usedModel
      usedFallback = false
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      console.log("[v0] architect IA falhou, usando fallback estático:", msg)
      // Mantém aiData vazio → sanitizeContent preenche tudo com defaults.
    }

    // Aplica fallbacks defensivos para o caso do modelo omitir campos.
    const safeContent = sanitizeContent(aiData, input)
    const html = renderSite(input.templateId, safeContent)

    // Registra atividade e arquiva o HTML gerado APÓS a Response — `after()`
    // do Next 16 garante que o Vercel mantenha a função viva até o trabalho
    // terminar. O logger usa admin client (não depende de cookies).
    after(async () => {
      try {
        const { id } = await logActivity({
          userId,
          module: "architect",
          kind: "site_built",
          title: input.firmName,
          detail: `Site institucional · template ${input.templateId}`,
          meta: { templateId: input.templateId, usedModel },
          notify: {
            title: `Architect entregou o site de ${input.firmName}`,
            detail: `Template ${input.templateId} pronto para personalização.`,
            link: "/dashboard/architect",
          },
        })
        await savePeca({
          userId,
          module: "architect",
          eventId: id ?? null,
          pecaType: "site",
          title: `Site — ${input.firmName}`,
          content: html,
          meta: { templateId: input.templateId, content: safeContent, usedModel },
        })
      } catch (err) {
        console.log(
          "[v0] architect log/save erro:",
          err instanceof Error ? err.message : String(err),
        )
      }
    })

    return Response.json(
      { html, usedModel, content: safeContent, usedFallback },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    )
  } catch (err) {
    console.log("[v0] architect route fatal:", err)
    const message =
      err instanceof Error ? err.message : "Erro inesperado no Architect."
    return Response.json({ error: message }, { status: 503 })
  }
}


