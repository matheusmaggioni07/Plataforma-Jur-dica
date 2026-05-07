import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import type { CreateWorkflowPayload } from "@/lib/donna/types"

/**
 * GET /api/donna/workflows
 * Lista todos os workflows do usuário ordenados por updated_at,
 * já com contagem de itens e itens pendentes via duas queries
 * paralelas (Supabase ainda não tem GROUP BY confortável via PostgREST,
 * então fazemos JOIN no client e contamos no JS — barato pq são poucos
 * workflows por usuário).
 */
export async function GET(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const url = new URL(request.url)
  const includeArchived = url.searchParams.get("archived") === "1"

  let query = supabase
    .from("donna_workflows")
    .select("*")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false })

  if (!includeArchived) query = query.eq("archived", false)

  const [{ data: workflows, error }, { data: items }] = await Promise.all([
    query,
    supabase
      .from("donna_items")
      .select("workflow_id, completed, priority")
      .eq("user_id", user.id),
  ])

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Conta itens / pendentes / alta prioridade por workflow no JS para
  // devolver tudo em uma única response — economiza round-trips e
  // alimenta o filtro "Alta prioridade" do canvas.
  const counts = new Map<
    string,
    { total: number; pending: number; high: number }
  >()
  for (const it of items ?? []) {
    const c = counts.get(it.workflow_id) ?? { total: 0, pending: 0, high: 0 }
    c.total += 1
    if (!it.completed) {
      c.pending += 1
      if (it.priority === "alta" || it.priority === "critica") c.high += 1
    }
    counts.set(it.workflow_id, c)
  }

  const enriched = (workflows ?? []).map((w) => ({
    ...w,
    item_count: counts.get(w.id)?.total ?? 0,
    pending_count: counts.get(w.id)?.pending ?? 0,
    high_priority_count: counts.get(w.id)?.high ?? 0,
  }))

  return NextResponse.json({ workflows: enriched })
}

/**
 * POST /api/donna/workflows
 * Cria um workflow novo. Aceita defaults vazios — o usuário renomeia
 * no editor.
 */
export async function POST(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const body = (await request.json().catch(() => ({}))) as CreateWorkflowPayload

  const { data, error } = await supabase
    .from("donna_workflows")
    .insert({
      user_id: user.id,
      title: body.title?.trim() || "Novo workflow",
      description: body.description ?? "",
      color: body.color ?? "8b6914",
      tags: body.tags ?? [],
    })
    .select("*")
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ workflow: data })
}
