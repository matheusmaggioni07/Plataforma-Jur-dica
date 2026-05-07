import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { logClientEvent } from "@/lib/donna/events"

/**
 * PATCH /api/donna/suggestions/[id]
 *
 * Body: `{ action: "accept" | "dismiss" }`
 *
 * - "dismiss": só marca como dismissed.
 * - "accept": cria um novo `donna_items` baseado nos campos sugeridos
 *   e marca a sugestão como accepted, vinculando ao item criado.
 *   `due_offset_days` (se presente) vira `due_at` em horário comercial.
 */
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

  const body = (await request.json().catch(() => ({}))) as { action?: string }
  if (body.action !== "accept" && body.action !== "dismiss") {
    return NextResponse.json({ error: "invalid_action" }, { status: 400 })
  }

  const { data: sug } = await supabase
    .from("donna_suggestions")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .single()

  if (!sug) return NextResponse.json({ error: "not_found" }, { status: 404 })
  if (sug.status !== "pending") {
    return NextResponse.json({ error: "already_resolved" }, { status: 409 })
  }

  if (body.action === "dismiss") {
    const { error } = await supabase
      .from("donna_suggestions")
      .update({ status: "dismissed", resolved_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", user.id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ ok: true })
  }

  // accept: monta `due_at` se houver offset.
  let due_at: string | null = null
  if (
    typeof sug.suggested_due_offset_days === "number" &&
    Number.isFinite(sug.suggested_due_offset_days)
  ) {
    const due = new Date()
    due.setDate(due.getDate() + sug.suggested_due_offset_days)
    due.setHours(9, 0, 0, 0)
    due_at = due.toISOString()
  }

  // Próxima posição livre no workflow.
  const { data: last } = await supabase
    .from("donna_items")
    .select("position")
    .eq("workflow_id", sug.workflow_id)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle()
  const nextPosition = (last?.position ?? -1) + 1

  const { data: created, error: insErr } = await supabase
    .from("donna_items")
    .insert({
      user_id: user.id,
      workflow_id: sug.workflow_id,
      kind: sug.suggested_kind,
      title: sug.title,
      description: sug.rationale,
      priority: sug.suggested_priority,
      due_at,
      position: nextPosition,
    })
    .select("*")
    .single()

  if (insErr || !created) {
    return NextResponse.json(
      { error: insErr?.message ?? "create_failed" },
      { status: 500 },
    )
  }

  // Marca a sugestão como aceita.
  const { error: updErr } = await supabase
    .from("donna_suggestions")
    .update({
      status: "accepted",
      resolved_at: new Date().toISOString(),
      accepted_item_id: created.id,
    })
    .eq("id", id)
    .eq("user_id", user.id)

  if (updErr) {
    console.log("[v0] donna suggestion accept upd failed:", updErr.message)
  }

  // Timeline best-effort (se item já tem cliente — improvável aqui;
  // sugestões nascem só do contexto do workflow).
  if (created.client_id) {
    await logClientEvent(supabase, {
      user_id: user.id,
      client_id: created.client_id,
      event_type: "item_created",
      title: `Sugestão da Donna aceita · ${created.title}`,
      workflow_id: created.workflow_id,
      item_id: created.id,
      metadata: { from_suggestion: id },
    })
  }

  return NextResponse.json({ item: created })
}
