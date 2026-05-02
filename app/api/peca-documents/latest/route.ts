/**
 * /api/peca-documents/latest
 *
 * Retorna o id e metadata da peça MAIS RECENTE do usuário autenticado,
 * opcionalmente filtrada por `peca_type` (slug do catálogo).
 *
 * Existe para o fluxo `/dashboard/closer`: depois que o stream do
 * `/api/closer` termina, o `instrumentTextStream` persiste o documento via
 * `savePeca()`. O cliente, no entanto, não recebe o id no stream (que só
 * carrega texto). Em vez de mudar o protocolo de streaming, este endpoint
 * dá ao cliente uma forma simples de descobrir o id da peça que acabou de
 * ser criada — basta consultar logo após o stream fechar.
 *
 * RLS no Supabase + filtro explícito por `user_id` garantem isolamento.
 */

import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const pecaType = searchParams.get("peca_type")

  let q = supabase
    .from("peca_documents")
    .select("id, module, peca_type, title, content, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)

  if (pecaType) q = q.eq("peca_type", pecaType)

  const { data, error } = await q.maybeSingle()
  if (error) {
    console.log("[v0] /peca-documents/latest erro:", error.message)
    return NextResponse.json({ error: "query_failed" }, { status: 500 })
  }
  return NextResponse.json(
    { peca: data ?? null },
    { headers: { "Cache-Control": "no-store" } },
  )
}
