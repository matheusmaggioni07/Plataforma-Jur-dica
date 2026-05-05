import { NextResponse } from "next/server"
import type { UIMessage } from "ai"
import { createClient } from "@/lib/supabase/server"
import type { CreateConversationPayload } from "@/lib/conselho/types"

/**
 * GET /api/conselho/conversations
 * Lista conversas do usuário, ordenadas por updated_at desc.
 * Retorna apenas o resumo (sem o jsonb `messages`) para listas leves.
 */
export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  const { data, error } = await supabase
    .from("conselho_conversations")
    .select(
      "id,title,donna_client_id,donna_workflow_id,message_count,created_at,updated_at",
    )
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(100)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ conversations: data ?? [] })
}

/**
 * POST /api/conselho/conversations
 * Cria uma conversa. Se o cliente passar mensagens já existentes, persiste-as.
 */
export async function POST(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  let body: CreateConversationPayload = {}
  try {
    body = (await request.json()) as CreateConversationPayload
  } catch {
    /* corpo vazio aceitável — cria conversa em branco */
  }

  const messages = Array.isArray(body.messages) ? body.messages : ([] as UIMessage[])

  const { data, error } = await supabase
    .from("conselho_conversations")
    .insert({
      user_id: user.id,
      title: (body.title ?? "Conversa").slice(0, 200),
      donna_client_id: body.donna_client_id ?? null,
      donna_workflow_id: body.donna_workflow_id ?? null,
      messages,
      message_count: messages.length,
    })
    .select("*")
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ conversation: data })
}
