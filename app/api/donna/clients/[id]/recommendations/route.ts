import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { generateLegalJson } from "@/lib/ai/openrouter"
import {
  DONNA_TOOLS,
  getDonnaTool,
  toolsPromptCatalog,
  type DonnaToolId,
} from "@/lib/donna/tools-catalog"

/**
 * POST /api/donna/clients/[id]/recommendations
 *
 * A "Sugestão da Donna": com base no perfil do cliente — itens em
 * aberto, prazos próximos, tags, notas, comunicações recentes — a IA
 * escolhe 1 a 3 ferramentas da plataforma e justifica o porquê,
 * inclusive devolvendo um `prompt_seed` que o front pode passar para
 * a ferramenta (ex: pré-preencher o prompt do Ross com o contexto do
 * caso).
 *
 * O endpoint é POST (não GET) porque consome IA e tem efeito mensurável
 * no orçamento de modelos free — não queremos que ele seja chamado
 * em revalidação automática do SWR. Sempre dispara só sob clique
 * explícito do usuário.
 *
 * O resultado NÃO é persistido. Se virar feature recorrente, dá para
 * cachear em `donna_suggestions` no futuro, mas hoje seria gold-plating.
 */

export const maxDuration = 45

interface AIRecommendation {
  tool_id: string
  reason: string
  /** Prompt curto que o usuário pode levar para a ferramenta. */
  prompt_seed: string
  /** Confiança entre 0 e 1. */
  confidence: number
}

interface AIPayload {
  recommendations: AIRecommendation[]
}

const SYSTEM = `Você é a Donna, assistente do escritório. Conhece o caderno do escritório e o catálogo de ferramentas internas. Recebe o resumo de UM cliente e decide quais ferramentas internas o advogado deveria abrir AGORA para tocar o caso.

Catálogo de ferramentas (use APENAS estes ids):
${toolsPromptCatalog()}

Princípios:
- Recomende 1 a 3 ferramentas, ordenadas pela mais útil primeiro.
- Cada recomendação tem: tool_id (do catálogo), reason curta (1-2 frases, em PT-BR, mencionando o que do contexto justifica), prompt_seed (texto curto pronto para colar na ferramenta) e confidence (0 a 1).
- Não recomende a mesma ferramenta duas vezes.
- Se o contexto for vago, recomende "conselho" para o advogado decidir.
- Não invente fatos do cliente que não estejam no contexto.
- NUNCA peça desculpas, NUNCA explique o que está fazendo.

Devolva APENAS JSON válido neste schema:
{
  "recommendations": [
    {
      "tool_id": "ross" | "harvey" | "louis" | "saul" | "sherlock" | "architect" | "conselho",
      "reason": "string",
      "prompt_seed": "string",
      "confidence": 0.0
    }
  ]
}`

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  // Carrega o cliente. RLS já filtra, mas o eq() explícito devolve 404
  // se for cliente de outro usuário.
  const { data: client, error: clientErr } = await supabase
    .from("donna_clients")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .single()
  if (clientErr || !client) {
    return NextResponse.json({ error: "not_found" }, { status: 404 })
  }

  // Carrega itens em aberto vinculados a este cliente — fonte primária
  // do contexto que a IA usa. Limitamos a 20 mais recentes para não
  // estourar o budget de tokens.
  const { data: items } = await supabase
    .from("donna_items")
    .select("kind, title, description, due_at, priority, completed, process_number")
    .eq("user_id", user.id)
    .eq("client_id", id)
    .order("due_at", { ascending: true, nullsFirst: false })
    .limit(20)

  // Comunicações recentes — dão à IA pistas sobre o que já foi tratado
  // (evita recomendar "mande mensagem" se acabou de ter uma comunicação).
  const { data: comms } = await supabase
    .from("donna_communications")
    .select("kind, channel, status, created_at")
    .eq("user_id", user.id)
    .eq("client_id", id)
    .order("created_at", { ascending: false })
    .limit(5)

  const itemsBlock = (items ?? [])
    .map((it) => {
      const due = it.due_at
        ? `prazo: ${new Date(it.due_at).toLocaleDateString("pt-BR")}`
        : "sem prazo"
      const status = it.completed ? "concluído" : "em aberto"
      const proc = it.process_number ? ` · processo ${it.process_number}` : ""
      return `- [${it.kind}/${it.priority}] ${it.title} — ${status} (${due})${proc}${
        it.description ? `\n    ${it.description.slice(0, 200)}` : ""
      }`
    })
    .join("\n") || "(sem itens registrados)"

  const commsBlock = (comms ?? [])
    .map(
      (c) =>
        `- ${c.kind}/${c.channel} · ${c.status} em ${new Date(
          c.created_at,
        ).toLocaleDateString("pt-BR")}`,
    )
    .join("\n") || "(sem comunicações recentes)"

  const userPrompt = `Cliente: ${client.name}${client.document ? ` · ${client.document}` : ""}
Status: ${client.status}
Tags: ${client.tags?.length ? client.tags.join(", ") : "—"}
Processos vinculados: ${
    client.process_numbers?.length ? client.process_numbers.join(", ") : "—"
  }
Notas internas: ${client.notes?.trim() ? client.notes.trim() : "—"}

Itens (${items?.length ?? 0}):
${itemsBlock}

Comunicações recentes:
${commsBlock}

Quais ferramentas o advogado deve usar AGORA para esse cliente? Responda apenas o JSON.`

  try {
    const { value } = await generateLegalJson<AIPayload>({
      system: SYSTEM,
      prompt: userPrompt,
      // chain default = peças longas (mais reasoning). Recomendação
      // pode envolver raciocínio sobre 20 itens, então vale a pena.
      chain: "default",
      temperature: 0.4,
      maxOutputTokens: 1200,
    })

    // Sanitiza o que veio: descarta tool_ids fora do catálogo, faz
    // cap em 3 recomendações, garante shape mínimo. Confia mas
    // verifica — modelos free às vezes inventam ids.
    const sanitized = (value?.recommendations ?? [])
      .map((r) => {
        const tool = getDonnaTool(String(r?.tool_id ?? ""))
        if (!tool) return null
        return {
          tool_id: tool.id as DonnaToolId,
          reason:
            typeof r.reason === "string" && r.reason.trim()
              ? r.reason.trim().slice(0, 400)
              : tool.pitch,
          prompt_seed:
            typeof r.prompt_seed === "string" ? r.prompt_seed.trim().slice(0, 600) : "",
          confidence:
            typeof r.confidence === "number" &&
            r.confidence >= 0 &&
            r.confidence <= 1
              ? r.confidence
              : 0.6,
        }
      })
      .filter((r): r is NonNullable<typeof r> => r !== null)
      // Dedup por tool_id mantendo a primeira ocorrência (a IA já
      // ordenou pela mais útil).
      .filter(
        (r, i, arr) => arr.findIndex((x) => x.tool_id === r.tool_id) === i,
      )
      .slice(0, 3)

    // Fallback: se a IA não retornou nada utilizável, devolve uma
    // recomendação heurística baseada nos itens. Não deixa o usuário
    // na mão com tela vazia.
    if (sanitized.length === 0) {
      const conselho = DONNA_TOOLS.find((t) => t.id === "conselho")!
      return NextResponse.json({
        recommendations: [
          {
            tool_id: conselho.id,
            reason:
              "Contexto insuficiente para escolher uma ferramenta específica. Use o Conselho IA para pensar a estratégia.",
            prompt_seed: `Estou tocando o caso do cliente ${client.name}. Por onde começo?`,
            confidence: 0.5,
          },
        ],
        fallback: true,
      })
    }

    return NextResponse.json({ recommendations: sanitized })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "ai_unavailable"
    console.log("[v0] /api/donna/recommendations failed:", msg)
    return NextResponse.json(
      { error: "ai_unavailable", message: msg },
      { status: 503 },
    )
  }
}
