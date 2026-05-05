import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

/**
 * /api/saul/sessions/[id]
 *
 * GET    → retorna a sessão completa (entries, upload_result, documents,
 *          report, ...). Use para "abrir" uma sessão antiga.
 * PATCH  → atualiza um subconjunto de campos. É o endpoint que o autosave
 *          chama enquanto o usuário transcreve / anexa documento /
 *          analisa. Aceita parcial — só envia o que mudou.
 * DELETE → remove a sessão. RLS garante que só o dono consegue.
 *
 * Toda autorização vem da RLS do Supabase: o cliente roda com cookie
 * do usuário e a policy `saul_sessions_*_own` faz `auth.uid() = user_id`.
 */

export const dynamic = "force-dynamic"

type Params = { params: Promise<{ id: string }> }

/**
 * Whitelist explícita do que o cliente pode atualizar via PATCH.
 * Tudo o que não estiver aqui é ignorado, blindando contra clientes
 * tentando alterar `user_id` ou `created_at`.
 */
const PATCHABLE_FIELDS = [
  "title",
  "mode",
  "transcript_text",
  "entries",
  "upload_result",
  "documents",
  "context_text",
  "report",
  "duration_seconds",
  "segment_count",
  "word_count",
  "document_count",
  "has_report",
] as const

export async function GET(_req: Request, { params }: Params) {
  const { id } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  const { data, error } = await supabase
    .from("saul_sessions")
    .select("*")
    .eq("id", id)
    .maybeSingle()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  if (!data) {
    return NextResponse.json({ error: "not_found" }, { status: 404 })
  }
  return NextResponse.json({ session: data })
}

export async function PATCH(req: Request, { params }: Params) {
  const { id } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  let body: Record<string, unknown> = {}
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 })
  }

  const update: Record<string, unknown> = {}
  for (const field of PATCHABLE_FIELDS) {
    if (field in body) update[field] = body[field]
  }

  if (Object.keys(update).length === 0) {
    return NextResponse.json({ ok: true, noop: true })
  }

  const { error } = await supabase
    .from("saul_sessions")
    .update(update)
    .eq("id", id)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}

export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  const { error } = await supabase.from("saul_sessions").delete().eq("id", id)
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
