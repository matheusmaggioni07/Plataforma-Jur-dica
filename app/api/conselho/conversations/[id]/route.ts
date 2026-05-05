import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import type { UpdateConversationPayload } from "@/lib/conselho/types"

/**
 * GET /api/conselho/conversations/:id
 * Devolve a conversa completa (com messages jsonb).
 * RLS garante que só dono lê — mas filtramos por user_id também
 * para defesa em profundidade.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  const { data, error } = await supabase
    .from("conselho_conversations")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  if (!data) {
    return NextResponse.json({ error: "not_found" }, { status: 404 })
  }
  return NextResponse.json({ conversation: data })
}

/**
 * PATCH /api/conselho/conversations/:id
 * Atualiza title / cliente Donna / workflow Donna / mensagens.
 * Tipicamente chamado pelo cliente após cada turno do Conselho concluir.
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  const body = (await request.json()) as UpdateConversationPayload

  const update: Record<string, unknown> = {}
  if (typeof body.title === "string") update.title = body.title.slice(0, 200)
  if ("donna_client_id" in body) update.donna_client_id = body.donna_client_id ?? null
  if ("donna_workflow_id" in body) update.donna_workflow_id = body.donna_workflow_id ?? null
  if (Array.isArray(body.messages)) {
    update.messages = body.messages
    update.message_count = body.messages.length
  }

  if (Object.keys(update).length === 0) {
    return NextResponse.json({ error: "no_fields" }, { status: 400 })
  }

  const { data, error } = await supabase
    .from("conselho_conversations")
    .update(update)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .maybeSingle()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  if (!data) {
    return NextResponse.json({ error: "not_found" }, { status: 404 })
  }
  return NextResponse.json({ conversation: data })
}

/**
 * DELETE /api/conselho/conversations/:id
 */
export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  const { error } = await supabase
    .from("conselho_conversations")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
