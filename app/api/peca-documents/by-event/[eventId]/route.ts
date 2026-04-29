import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/**
 * Busca o documento de peça associado a um activity_event.
 *
 * Existe porque o client conhece apenas o id do evento (que aparece em
 * "Atividade recente"), enquanto o conteúdo persistido em peca_documents
 * está vinculado ao evento via FK event_id. Esse endpoint resolve a ponte:
 *
 *   activity_events.id  ──FK──>  peca_documents.event_id
 *
 * Retorna 404 quando o evento existe mas não gerou peça (ex.: cálculo,
 * análise de áudio) — o client mostra um fallback elegante nesse caso.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ eventId: string }> },
) {
  const { eventId } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  const { data: event } = await supabase
    .from("activity_events")
    .select("id, module, kind, title, detail, meta, created_at")
    .eq("user_id", user.id)
    .eq("id", eventId)
    .maybeSingle()

  if (!event) {
    return NextResponse.json({ error: "event_not_found" }, { status: 404 })
  }

  const { data: peca } = await supabase
    .from("peca_documents")
    .select("id, module, peca_type, title, content, meta, created_at")
    .eq("user_id", user.id)
    .eq("event_id", eventId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle()

  return NextResponse.json(
    { event, peca: peca ?? null },
    { headers: { "Cache-Control": "no-store" } },
  )
}
