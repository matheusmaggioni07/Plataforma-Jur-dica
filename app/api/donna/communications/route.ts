import { NextResponse, type NextRequest } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { generateLegalText } from "@/lib/ai/openrouter"
import type { DonnaClient, DonnaItem } from "@/lib/donna/types"

/**
 * Donna · /api/donna/communications  (Sprint 3)
 *
 * GET ?client= — lista comunicações geradas para o cliente.
 *
 * POST { client_id, kind, channel?, window_days? }
 *   - kind="daily_summary": agrega itens recentes/pendentes do cliente
 *     e pede para a IA escrever um resumo curto e cordial.
 *   - kind="custom": gera template de aniversário (se passar
 *     metadata.template = "birthday").
 *   Sempre é gravado como `status="draft"` para o usuário revisar.
 */

interface CreatePayload {
  client_id?: string
  kind?: "daily_summary" | "update" | "custom"
  channel?: "whatsapp" | "email" | "manual"
  window_days?: number
  template?: "birthday"
}

export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const client = request.nextUrl.searchParams.get("client")
  let q = supabase
    .from("donna_communications")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })

  if (client) q = q.eq("client_id", client)

  const { data, error } = await q
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ communications: data ?? [] })
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const body = (await request.json().catch(() => ({}))) as CreatePayload
  if (!body.client_id) {
    return NextResponse.json({ error: "missing_client" }, { status: 400 })
  }

  const kind = body.kind ?? "daily_summary"
  const channel = body.channel ?? "whatsapp"

  const { data: client } = await supabase
    .from("donna_clients")
    .select("*")
    .eq("id", body.client_id)
    .eq("user_id", user.id)
    .single<DonnaClient>()

  if (!client) return NextResponse.json({ error: "forbidden" }, { status: 403 })

  // ------------------- montagem do prompt por tipo -------------------

  let system = ""
  let prompt = ""
  let coveredItemIds: string[] = []

  if (body.template === "birthday") {
    // Template de aniversário — não precisa olhar processos.
    system = `Você é Donna, secretária jurídica sênior. Escreva uma mensagem de FELIZ ANIVERSÁRIO para um cliente do escritório, em português brasileiro.

Regras:
- Tom: caloroso, mas profissional. Evite exageros e emojis.
- Curta: 2 a 4 frases. Direta para WhatsApp.
- Sem ofertas comerciais nem assinatura no final (o advogado assina manualmente).
- Não invente fatos sobre o cliente.`
    prompt = `Cliente: ${client.name}
Hoje é o aniversário dele(a). Escreva a mensagem.`
  } else {
    // daily_summary: agrega items do cliente nos últimos `window_days`
    // e pendentes futuros relevantes.
    const window = Math.max(1, Math.min(30, body.window_days ?? 7))
    const since = new Date()
    since.setDate(since.getDate() - window)

    const { data: items } = await supabase
      .from("donna_items")
      .select("*")
      .eq("user_id", user.id)
      .eq("client_id", client.id)
      .order("due_at", { ascending: true, nullsFirst: false })
      .returns<DonnaItem[]>()

    const all = items ?? []
    const completed = all.filter(
      (it) => it.completed && it.completed_at && new Date(it.completed_at) >= since,
    )
    const pendingNext = all.filter(
      (it) =>
        !it.completed &&
        it.due_at &&
        new Date(it.due_at) >= new Date() &&
        new Date(it.due_at) <=
          new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    )

    coveredItemIds = [...completed.map((i) => i.id), ...pendingNext.map((i) => i.id)]

    const completedBlock =
      completed
        .map(
          (it) =>
            `- ${it.title}${it.completed_at ? ` (concluído em ${new Date(it.completed_at).toLocaleDateString("pt-BR")})` : ""}`,
        )
        .join("\n") || "(nenhuma entrega no período)"

    const pendingBlock =
      pendingNext
        .map((it) => {
          const due = it.due_at
            ? new Date(it.due_at).toLocaleDateString("pt-BR")
            : "sem data"
          return `- ${it.kind.toUpperCase()}: ${it.title} (prazo: ${due})`
        })
        .join("\n") || "(nada agendado nos próximos 14 dias)"

    system = `Você é Donna, secretária jurídica sênior. Sua missão é redigir um RESUMO CURTO E CORDIAL, em português brasileiro, ENVIADO DO ADVOGADO PARA O PRÓPRIO CLIENTE, contando o status do(s) processo(s) dele.

Regras absolutas:
- Tom: profissional mas acessível. Evite jargão jurídico que cliente leigo não entende.
- Tamanho: 4 a 7 frases. Bom para WhatsApp e e-mail.
- NÃO invente prazos, audiências ou processos — use APENAS o que estiver listado abaixo.
- Se não houver nada para reportar, escreva uma frase honesta: "nada novo nesta semana, mantemos o acompanhamento".
- NÃO use emojis. NÃO assine no final (o advogado assina manualmente).
- Estruture: saudação curta → o que foi feito → o que vem a seguir → encerramento curto.`

    prompt = `Cliente: ${client.name}
Janela: últimos ${window} dia(s).
Hoje é ${new Date().toLocaleDateString("pt-BR")}.

Concluído no período:
${completedBlock}

Próximos 14 dias (pendentes):
${pendingBlock}

Escreva o resumo agora.`
  }

  let aiText: { text: string; usedModel: string }
  try {
    aiText = await generateLegalText({
      system,
      prompt,
      temperature: 0.55,
      maxOutputTokens: 700,
      chain: "chat",
    })
  } catch (err) {
    console.log(
      "[v0] donna communication AI failed:",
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

  const subject =
    body.template === "birthday"
      ? `Feliz aniversário, ${client.name.split(" ")[0]}`
      : `Atualização do seu processo · ${new Date().toLocaleDateString("pt-BR")}`

  const { data: comm, error } = await supabase
    .from("donna_communications")
    .insert({
      user_id: user.id,
      client_id: client.id,
      channel,
      kind,
      subject,
      body_plain: aiText.text,
      body_html: "",
      status: "draft",
      model_used: aiText.usedModel,
      covered_item_ids: coveredItemIds,
    })
    .select("*")
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ communication: comm })
}
