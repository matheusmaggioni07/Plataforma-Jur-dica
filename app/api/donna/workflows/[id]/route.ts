import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import type { UpdateWorkflowPayload } from "@/lib/donna/types"

/**
 * GET /api/donna/workflows/[id]
 * Devolve workflow + itens (ordenados por position, depois due_at).
 * É o endpoint que abre o editor. RLS garante isolamento.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const [{ data: workflow, error: e1 }, { data: items, error: e2 }] =
    await Promise.all([
      supabase
        .from("donna_workflows")
        .select("*")
        .eq("id", id)
        .eq("user_id", user.id)
        .single(),
      supabase
        .from("donna_items")
        .select("*")
        .eq("workflow_id", id)
        .eq("user_id", user.id)
        .order("position", { ascending: true })
        .order("due_at", { ascending: true, nullsFirst: false }),
    ])

  if (e1 || !workflow) {
    return NextResponse.json({ error: e1?.message ?? "not_found" }, { status: 404 })
  }
  if (e2) return NextResponse.json({ error: e2.message }, { status: 500 })

  return NextResponse.json({ workflow, items: items ?? [] })
}

/**
 * PATCH /api/donna/workflows/[id]
 * Whitelist explícito de campos para que clientes maliciosos não
 * consigam alterar `user_id` ou `created_at`.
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

  const body = (await request.json().catch(() => ({}))) as UpdateWorkflowPayload
  const patch: Record<string, unknown> = {}
  if (typeof body.title === "string") patch.title = body.title
  if (typeof body.description === "string") patch.description = body.description
  if (typeof body.color === "string") patch.color = body.color
  if (typeof body.archived === "boolean") patch.archived = body.archived
  if (Array.isArray(body.tags)) patch.tags = body.tags

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "empty_patch" }, { status: 400 })
  }

  const { data, error } = await supabase
    .from("donna_workflows")
    .update(patch)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ workflow: data })
}

/** DELETE /api/donna/workflows/[id] — cascata limpa todos os itens. */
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
    .from("donna_workflows")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
