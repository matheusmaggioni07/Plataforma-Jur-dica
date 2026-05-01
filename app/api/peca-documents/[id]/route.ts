import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(
  _request: Request,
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

  const { data, error } = await supabase
    .from("peca_documents")
    .select("id, module, peca_type, title, content, meta, created_at")
    .eq("user_id", user.id)
    .eq("id", id)
    .maybeSingle()

  if (error || !data) {
    return NextResponse.json({ error: "not_found" }, { status: 404 })
  }
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } })
}

/**
 * PATCH /api/peca-documents/[id]
 *
 * Persiste edições do advogado feitas na página
 * `/dashboard/peca/[eventId]`. Recebe parcialmente `content` e/ou `title`
 * — qualquer outro campo é ignorado por segurança. RLS no Supabase
 * garante que só o dono da peça consegue atualizar; mesmo assim
 * filtramos por `user_id` no WHERE como defesa em profundidade.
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
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 })
  }

  const payload = body as { content?: unknown; title?: unknown }
  const update: { content?: string; title?: string } = {}

  if (typeof payload.content === "string") {
    // Limite defensivo de 200k chars para não estourar payload do Postgres.
    update.content = payload.content.slice(0, 200_000)
  }
  if (typeof payload.title === "string") {
    update.title = payload.title.slice(0, 240).trim() || "Peça sem título"
  }

  if (!Object.keys(update).length) {
    return NextResponse.json(
      { error: "no_fields_to_update" },
      { status: 400 },
    )
  }

  const { data, error } = await supabase
    .from("peca_documents")
    .update(update)
    .eq("user_id", user.id)
    .eq("id", id)
    .select("id, title, content, created_at")
    .maybeSingle()

  if (error || !data) {
    return NextResponse.json(
      { error: "update_failed", detail: error?.message ?? null },
      { status: 500 },
    )
  }
  return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } })
}
