import { NextResponse, type NextRequest } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { generateLegalJson } from "@/lib/ai/openrouter"
import type {
  DonnaItem,
  DonnaItemKind,
  DonnaItemPriority,
  DonnaWorkflow,
} from "@/lib/donna/types"

/**
 * Donna · /api/donna/suggestions  (Sprint 2 · Caderno Vivo)
 *
 * GET ?workflow=&status= — lista sugestões do workflow.
 *   Default `status=pending` para que a UI mostre só o que precisa
 *   de decisão.
 *
 * POST { workflow_id } — gera 1-3 sugestões IA do "próximo passo"
 *   para o workflow. Persiste em `donna_suggestions` com source='ai'.
 *
 *   A geração é SOB DEMANDA (e não por hook automático em criação
 *   de item) por dois motivos:
 *     1. Custo previsível — o usuário escolhe quando consultar.
 *     2. Qualidade — a Donna precisa olhar o WORKFLOW INTEIRO, não
 *        reagir a um item isolado.
 */

const VALID_KINDS: DonnaItemKind[] = ["deadline", "task", "event", "reminder", "note"]
const VALID_PRIORITIES: DonnaItemPriority[] = ["baixa", "media", "alta", "critica"]

export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const { searchParams } = request.nextUrl
  const workflow = searchParams.get("workflow")
  const status = searchParams.get("status") ?? "pending"

  let q = supabase
    .from("donna_suggestions")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })

  if (workflow) q = q.eq("workflow_id", workflow)
  if (status !== "all") q = q.eq("status", status)

  const { data, error } = await q
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ suggestions: data ?? [] })
}

interface AiSuggestion {
  title: string
  rationale: string
  kind: DonnaItemKind
  priority: DonnaItemPriority
  due_offset_days: number | null
}

interface AiResponse {
  suggestions: AiSuggestion[]
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const body = (await request.json().catch(() => ({}))) as { workflow_id?: string }
  if (!body.workflow_id) {
    return NextResponse.json({ error: "missing_workflow" }, { status: 400 })
  }

  // Busca o workflow + items para alimentar a IA com contexto.
  const [{ data: workflow }, { data: items }] = await Promise.all([
    supabase
      .from("donna_workflows")
      .select("*")
      .eq("id", body.workflow_id)
      .eq("user_id", user.id)
      .single<DonnaWorkflow>(),
    supabase
      .from("donna_items")
      .select("*")
      .eq("workflow_id", body.workflow_id)
      .eq("user_id", user.id)
      .order("position", { ascending: true })
      .returns<DonnaItem[]>(),
  ])

  if (!workflow) return NextResponse.json({ error: "forbidden" }, { status: 403 })

  // Monta um prompt curto com snapshot do workflow.
  const itemsBlock = (items ?? [])
    .map((it) => {
      const due = it.due_at
        ? new Date(it.due_at).toISOString().slice(0, 10)
        : "sem data"
      const status = it.completed ? "[concluído]" : "[pendente]"
      return `- ${status} ${it.kind.toUpperCase()} · ${it.title} (prazo: ${due}, prioridade: ${it.priority})`
    })
    .join("\n") || "(nenhum item ainda)"

  const system = `Você é Donna, secretária jurídica sênior de um escritório de advocacia brasileiro. Sua missão é antecipar próximos passos práticos em um workflow forense — sempre olhando o quadro inteiro, não só o último item.

Regras de saída:
- Devolva 1 a 3 sugestões realmente úteis. Prefira QUALIDADE a quantidade.
- Cada sugestão deve ser uma AÇÃO concreta que o advogado ainda não tem na lista.
- "kind" deve ser um de: deadline, task, event, reminder, note.
- "priority" deve ser um de: baixa, media, alta, critica.
- "due_offset_days" é o número de dias a partir de hoje (use null para sugestões sem prazo).
- "rationale" explica em UMA frase POR QUE você está sugerindo isso, citando algum item específico do workflow se fizer sentido.
- Responda EXCLUSIVAMENTE no formato JSON pedido. Nada de markdown, nada de prosa fora do JSON.`

  const prompt = `Workflow: "${workflow.title}"
Descrição: ${workflow.description || "(sem descrição)"}

Itens atuais:
${itemsBlock}

Hoje é ${new Date().toISOString().slice(0, 10)}.

Devolva no schema:
{
  "suggestions": [
    {
      "title": "string curto, imperativo",
      "rationale": "frase única explicando o porquê",
      "kind": "deadline|task|event|reminder|note",
      "priority": "baixa|media|alta|critica",
      "due_offset_days": number|null
    }
  ]
}`

  let aiResult: { data: AiResponse; usedModel: string }
  try {
    aiResult = await generateLegalJson<AiResponse>({
      system,
      prompt,
      temperature: 0.4,
      maxOutputTokens: 900,
      chain: "chat",
    })
  } catch (err) {
    console.log(
      "[v0] donna suggestions AI failed:",
      err instanceof Error ? err.message : String(err),
    )
    return NextResponse.json(
      {
        error: "ai_unavailable",
        message:
          "Estamos com sobrecarga momentânea. Aguarde alguns segundos e tente novamente.",
      },
      { status: 503 },
    )
  }

  const raw = aiResult.data?.suggestions ?? []
  // Sanitização de cada sugestão antes de persistir.
  const sanitized = raw
    .filter((s) => s && typeof s.title === "string" && s.title.trim().length > 0)
    .slice(0, 3)
    .map((s) => ({
      user_id: user.id,
      workflow_id: workflow.id,
      trigger_event: "manual",
      title: s.title.trim().slice(0, 200),
      rationale: (s.rationale ?? "").trim().slice(0, 600),
      suggested_kind: VALID_KINDS.includes(s.kind) ? s.kind : "task",
      suggested_priority: VALID_PRIORITIES.includes(s.priority)
        ? s.priority
        : "media",
      suggested_due_offset_days:
        typeof s.due_offset_days === "number" &&
        Number.isFinite(s.due_offset_days)
          ? Math.max(-365, Math.min(365, Math.round(s.due_offset_days)))
          : null,
      source: "ai" as const,
    }))

  if (sanitized.length === 0) {
    return NextResponse.json({ suggestions: [], note: "nothing_to_suggest" })
  }

  const { data, error } = await supabase
    .from("donna_suggestions")
    .insert(sanitized)
    .select("*")

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ suggestions: data ?? [], usedModel: aiResult.usedModel })
}
