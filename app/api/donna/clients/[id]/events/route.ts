import { NextResponse, type NextRequest } from "next/server"
import { createClient } from "@/lib/supabase/server"

/**
 * GET /api/donna/clients/[id]/events
 *
 * Retorna a timeline append-only do cliente (mais recentes primeiro).
 * Query: `?limit=` (default 100, máx 500).
 *
 * Sprint 2 — Timeline / Memória do cliente.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const limitRaw = Number(request.nextUrl.searchParams.get("limit") ?? "100")
  const limit = Number.isFinite(limitRaw)
    ? Math.max(1, Math.min(500, Math.floor(limitRaw)))
    : 100

  // Confirma propriedade do cliente — RLS já garante, mas damos
  // 404 explícito para client de outro usuário.
  const { data: client } = await supabase
    .from("donna_clients")
    .select("id")
    .eq("id", id)
    .eq("user_id", user.id)
    .single()

  if (!client) return NextResponse.json({ error: "not_found" }, { status: 404 })

  const { data, error } = await supabase
    .from("donna_client_events")
    .select("*")
    .eq("client_id", id)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(limit)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ events: data ?? [] })
}
