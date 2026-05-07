import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { logClientEvent } from "@/lib/donna/events"
import type { UpdateItemPayload } from "@/lib/donna/types"

/** PATCH /api/donna/items/[id] — whitelist de campos editáveis. */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const body = (await request.json().catch(() => ({}))) as UpdateItemPayload
  const patch: Record<string, unknown> = {}
  const allow = [
    "kind",
    "title",
    "description",
    "due_at",
    "location",
    "process_number",
    "priority",
    "client_id",
    "completed",
    "position",
  ] as const
  for (const k of allow) {
    if (k in body) patch[k] = body[k]
  }
  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "empty_patch" }, { status: 400 })
  }

  // Lemos o estado anterior para detectar transição "pendente → concluído"
  // — só nesse caso registramos `item_completed` na timeline. Sem isso,
  // qualquer toggle/reabertura geraria evento ruidoso.
  const { data: previous } = await supabase
    .from("donna_items")
    .select("completed, client_id")
    .eq("id", id)
    .eq("user_id", user.id)
    .single()

  // Se o usuário marcar concluído, define `completed_at`. Se reabrir,
  // limpa. Mantemos a coluna em sincronia mesmo com PATCH parcial.
  if ("completed" in patch) {
    patch.completed_at = patch.completed ? new Date().toISOString() : null
  }

  const { data, error } = await supabase
    .from("donna_items")
    .update(patch)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Timeline: só dispara na transição false→true e se houver cliente.
  if (
    data?.client_id &&
    previous &&
    previous.completed === false &&
    data.completed === true
  ) {
    await logClientEvent(supabase, {
      user_id: user.id,
      client_id: data.client_id,
      event_type: "item_completed",
      title: data.title,
      description: "",
      workflow_id: data.workflow_id,
      item_id: data.id,
    })
  }

  return NextResponse.json({ item: data })
}

/** DELETE /api/donna/items/[id] */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const { error } = await supabase
    .from("donna_items")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
