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
import { logActivity } from "@/lib/activity/logger"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"

export const maxDuration = 60

interface ArchitectBody extends Partial<ArchitectInput> {
  templateId?: TemplateId
}

/* ----------------------- helpers locais ----------------------- */

function slugifyFirm(firmName: string): string {
  return firmName
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 40)
}

function randomSuffix(len = 6): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789"
  let out = ""
  const bytes = new Uint8Array(len)
  crypto.getRandomValues(bytes)
  for (let i = 0; i < len; i++) out += alphabet[bytes[i] % alphabet.length]
  return out
}

function buildSlug(firmName: string): string {
  const base = slugifyFirm(firmName) || "site"
  return `${base}-${randomSuffix(6)}`
}

/**
 * Persiste o site recém-gerado em `published_sites` ANTES de devolver a
 * Response — assim o cliente recebe imediatamente `siteId` e `ownerToken`
 * para amarrar os auto-saves subsequentes (PATCH /api/architect/sites).
 *
 * Se a persistência falhar (admin client ausente, RLS, slug colide 5 vezes),
 * retornamos null e o cliente continua usando o caminho legado de
 * `persistDraft` no client. O site nunca é perdido.
 */
async function persistSiteRow(args: {
  html: string
  firmName: string
  templateId: string
  input: ArchitectInput
  userId: string | null
}): Promise<{
  id: string
  slug: string
  ownerToken: string
} | null> {
  const admin = createAdminClient()
  if (!admin) return null

  let slug = buildSlug(args.firmName)
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: existing } = await admin
      .from("published_sites")
      .select("id")
      .eq("slug", slug)
      .maybeSingle()
    if (!existing) break
    slug = buildSlug(args.firmName)
  }

  const { data, error } = await admin
    .from("published_sites")
    .insert({
      slug,
      firm_name: args.firmName.trim().slice(0, 200),
      html: args.html,
      user_id: args.userId,
      // Sites Architect já entram publicados — esse é o comportamento
      // histórico do produto e o que aparece na URL pública /s/<slug>.
      // O usuário pode despublicar via PATCH se quiser deixar como rascunho.
      is_published: true,
      template_id: args.templateId,
      input: args.input,
    })
    .select("id, slug, owner_token")
    .single()

  if (error || !data) {
    console.log("[v0] architect persistSiteRow falhou:", error?.message ?? error)
    return null
  }

  return {
    id: data.id as string,
    slug: data.slug as string,
    ownerToken: data.owner_token as string,
  }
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
        maxOutputTokens: 2800,
        chain: "html",
      })
      aiData = result.data
      usedModel = result.usedModel
      usedFallback = false
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      console.log("[v0] architect IA falhou, usando fallback estático:", msg)
    }

    const safeContent = sanitizeContent(aiData, input)
    const html = renderSite(input.templateId, safeContent)

    // ====================================================================
    // PERSISTÊNCIA — síncrona, antes da Response, para que o client receba
    // siteId/ownerToken e os auto-saves do editor amarrem corretamente.
    // ====================================================================
    const persisted = await persistSiteRow({
      html,
      firmName: input.firmName,
      templateId: input.templateId,
      input,
      userId,
    })

    // Registra o evento de Atividade APÓS a Response. Carrega o siteId no
    // meta para que o feed "Atividade recente" possa rotear o clique
    // diretamente para o Architect (em vez do editor de peças).
    after(async () => {
      try {
        await logActivity({
          userId,
          module: "architect",
          kind: "site_built",
          title: input.firmName,
          detail: `Site institucional · template ${input.templateId}`,
          meta: {
            templateId: input.templateId,
            usedModel,
            siteId: persisted?.id ?? null,
            slug: persisted?.slug ?? null,
          },
          notify: {
            title: `Architect entregou o site de ${input.firmName}`,
            detail: `Template ${input.templateId} pronto para personalização.`,
            link: persisted?.id
              ? `/dashboard/architect?siteId=${persisted.id}`
              : "/dashboard/architect",
          },
        })
        // NÃO salvamos mais em `peca_documents`. Sites têm seu próprio
        // domínio (`published_sites`) e seu próprio editor (Architect).
        // Salvar como peça causava a regressão de abrir HTML cru no
        // editor de peças jurídicas.
      } catch (err) {
        console.log(
          "[v0] architect log/save erro:",
          err instanceof Error ? err.message : String(err),
        )
      }
    })

    return Response.json(
      {
        html,
        usedModel,
        content: safeContent,
        usedFallback,
        // Identificadores para o cliente amarrar o editor ao registro novo.
        siteId: persisted?.id ?? null,
        slug: persisted?.slug ?? null,
        ownerToken: persisted?.ownerToken ?? null,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    )
  } catch (err) {
    console.log("[v0] architect route fatal:", err)
    const message =
      err instanceof Error ? err.message : "Erro inesperado no Architect."
    return Response.json({ error: message }, { status: 503 })
  }
}
