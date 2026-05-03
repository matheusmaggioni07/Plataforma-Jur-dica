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

/**
 * Garante que campos obrigatórios estejam presentes, preenchendo com valores
 * razoáveis derivados do input do usuário caso a IA tenha omitido algo.
 */
function sanitizeContent(
  data: Partial<SiteContent>,
  input: ArchitectInput,
): SiteContent {
  const initial =
    (data.firmInitial && data.firmInitial[0]) ?? input.firmName.trim()[0]?.toUpperCase() ?? "A"

  return {
    firmName: data.firmName ?? input.firmName,
    firmInitial: initial,
    firmSubtitle: data.firmSubtitle ?? "Advogados Associados",

    metaTitle: data.metaTitle ?? `${input.firmName} — Advocacia de elite`,
    metaDescription:
      data.metaDescription ??
      `${input.firmName} é uma banca de advocacia especializada em ${input.areas || "direito empresarial"}.`,

    heroEyebrow: data.heroEyebrow ?? "ADVOCACIA EMPRESARIAL",
    heroHeadline: data.heroHeadline ?? "Decisões à altura.",
    heroHighlight: data.heroHighlight ?? "altura",
    heroSubhead:
      data.heroSubhead ??
      `Estratégia jurídica de elite para ${input.audience || "decisores corporativos"}.`,
    ctaPrimaryLabel: data.ctaPrimaryLabel ?? "Falar com a banca",
    ctaSecondaryLabel: data.ctaSecondaryLabel ?? "Conhecer áreas",

    trustVehicles:
      data.trustVehicles && data.trustVehicles.length >= 3
        ? data.trustVehicles
        : ["VALOR ECONÔMICO", "MIGALHAS", "JOTA", "CONJUR", "LATIN LAWYER"],

    aboutEyebrow: data.aboutEyebrow ?? "A BANCA",
    aboutTitle: data.aboutTitle ?? "Tradição em decisões críticas.",
    aboutBody:
      data.aboutBody && data.aboutBody.length > 0
        ? data.aboutBody
        : [
            `${input.firmName} reúne advogados de carreira sólida em direito ${input.areas || "empresarial"}.`,
            "Atuamos com método: cada caso recebe diagnóstico técnico, estratégia documentada e execução rastreável.",
          ],
    stats:
      data.stats && data.stats.length >= 2
        ? data.stats
        : [
            { value: "20+", label: "Anos de atuação" },
            { value: "+R$ 2bi", label: "Em teses vitoriosas" },
            { value: "98%", label: "Taxa de sucesso" },
          ],

    areasEyebrow: data.areasEyebrow ?? "01 / EXPERTISE",
    areasTitle: data.areasTitle ?? "Áreas de atuação",
    areasIntro: data.areasIntro,
    areas:
      data.areas && data.areas.length >= 3
        ? data.areas
        : [
            { icon: "scale", title: "Direito Empresarial", desc: "Estruturação societária e contratos complexos." },
            { icon: "briefcase", title: "Tributário", desc: "Planejamento e contencioso tributário estratégico." },
            { icon: "gavel", title: "Contencioso", desc: "Litígio cível e empresarial em todas as instâncias." },
            { icon: "users", title: "Trabalhista", desc: "Defesa estratégica em reclamações e ações coletivas." },
            { icon: "landmark", title: "Regulatório", desc: "Compliance e relacionamento com órgãos reguladores." },
            { icon: "file-text", title: "Consultivo", desc: "Pareceres e suporte jurídico continuado." },
          ],

    pillarsEyebrow: data.pillarsEyebrow ?? "MÉTODO",
    pillarsTitle: data.pillarsTitle ?? "Como entregamos resultado.",
    pillars:
      data.pillars && data.pillars.length >= 2
        ? data.pillars
        : [
            { num: "01", title: "Diagnóstico técnico", desc: "Mapeamos o caso em 360º antes de qualquer mensagem ao mercado ou ao juízo." },
            { num: "02", title: "Estratégia documentada", desc: "Memorando interno com cenários, riscos e plano de execução." },
            { num: "03", title: "Execução rastreável", desc: "Cliente acompanha cada movimento com prazos, decisões e métricas." },
          ],

    team: data.team,
    testimonials: data.testimonials,

    ctaFinalEyebrow: data.ctaFinalEyebrow ?? "PRÓXIMO PASSO",
    ctaFinalTitle: data.ctaFinalTitle ?? "Pronto para decisões à altura.",
    ctaFinalSubhead:
      data.ctaFinalSubhead ??
      "Agende uma reunião confidencial. Diagnóstico em até 48 horas.",

    contact: {
      email: data.contact?.email ?? input.contactEmail ?? "contato@example.com.br",
      phone: data.contact?.phone ?? input.contactPhone ?? "(11) 3000-0000",
      city: data.contact?.city ?? input.contactCity ?? "São Paulo",
      address: data.contact?.address,
    },

    footerTagline:
      data.footerTagline ??
      `${input.firmName} — advocacia de alta intensidade técnica.`,
    oabNumber: data.oabNumber ?? "OAB/SP 12.345",
  }
}
