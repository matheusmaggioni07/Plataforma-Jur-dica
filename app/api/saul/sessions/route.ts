import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

/**
 * /api/saul/sessions
 *
 * GET  → lista as sessões do usuário autenticado, ordenadas por
 *        `updated_at desc` (sessão mais recente primeiro). Retorna apenas
 *        os metadados necessários para a tela de histórico — a coluna
 *        `entries`/`upload_result`/`documents`/`report` (que pode ter
 *        megabytes) só é trazida quando o usuário abre uma sessão
 *        específica via `[id]/route.ts`.
 *
 * POST → cria uma nova sessão vazia para o usuário e devolve o id.
 *        O body aceita um título inicial e o modo ("live" | "upload");
 *        ambos são opcionais e podem ser atualizados depois via PATCH.
 */

export const dynamic = "force-dynamic"

export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  const { data, error } = await supabase
    .from("saul_sessions")
    .select(
      "id, title, mode, transcript_text, duration_seconds, segment_count, word_count, document_count, has_report, created_at, updated_at",
    )
    .order("updated_at", { ascending: false })
    .limit(200)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ sessions: data ?? [] })
}

export async function POST(req: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  let body: { title?: string; mode?: "live" | "upload" } = {}
  try {
    body = await req.json()
  } catch {
    /* body opcional */
  }

  const mode = body.mode === "upload" ? "upload" : "live"
  const title = (body.title ?? "").slice(0, 200)

  const { data, error } = await supabase
    .from("saul_sessions")
    .insert({
      user_id: user.id,
      title,
      mode,
    })
    .select("id")
    .single()

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message ?? "failed_to_create" },
      { status: 500 },
    )
  }

  return NextResponse.json({ id: data.id })
}
