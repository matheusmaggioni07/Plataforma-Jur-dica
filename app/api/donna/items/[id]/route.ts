import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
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

  const { data, error } = await supabase
    .from("donna_items")
    .update(patch)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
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
