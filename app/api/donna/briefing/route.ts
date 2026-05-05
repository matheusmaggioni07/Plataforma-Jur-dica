import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { daysBetween, upcomingBirthdays } from "@/lib/donna/utils"
import type { DonnaBriefing } from "@/lib/donna/types"

/**
 * GET /api/donna/briefing
 *
 * Endpoint "secretária": agrega tudo que o advogado precisa ver ao
 * abrir o terminal pela manhã.
 *
 * Lógica:
 *  - itens críticos = pendentes com `due_at` em até 72h ou já vencidos
 *  - aniversários nos próximos 14 dias
 *  - eventos (audiências/reuniões) nos próximos 7 dias
 *  - 6 workflows mais recentes
 *  - métricas agregadas
 *
 * É feito em uma única chamada de servidor para evitar 5 round-trips
 * do client. RLS garante isolamento por usuário.
 */
export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const now = new Date()
  const in72h = new Date(now.getTime() + 72 * 60 * 60 * 1000)
  const in7d = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)

  const [
    { data: workflows },
    { data: clients },
    { data: items },
  ] = await Promise.all([
    supabase
      .from("donna_workflows")
      .select("*")
      .eq("user_id", user.id)
      .eq("archived", false)
      .order("updated_at", { ascending: false }),
    supabase.from("donna_clients").select("*").eq("user_id", user.id),
    supabase
      .from("donna_items")
      .select("*")
      .eq("user_id", user.id),
  ])

  const allItems = items ?? []
  const allWorkflows = workflows ?? []
  const allClients = clients ?? []

  const workflowsById = new Map(allWorkflows.map((w) => [w.id, w]))
  const clientsById = new Map(allClients.map((c) => [c.id, c]))

  // Index de contagem
  const counts = new Map<string, { total: number; pending: number }>()
  let pendingItems = 0
  let overdueItems = 0
  for (const it of allItems) {
    const c = counts.get(it.workflow_id) ?? { total: 0, pending: 0 }
    c.total += 1
    if (!it.completed) {
      c.pending += 1
      pendingItems += 1
      if (it.due_at && new Date(it.due_at) < now) overdueItems += 1
    }
    counts.set(it.workflow_id, c)
  }

  // Itens críticos: vencidos + vencendo em até 72h
  const criticalItems = allItems
    .filter(
      (it) =>
        !it.completed &&
        it.due_at &&
        new Date(it.due_at) <= in72h,
    )
    .sort((a, b) => +new Date(a.due_at!) - +new Date(b.due_at!))
    .map((it) => ({
      ...it,
      workflow_title: workflowsById.get(it.workflow_id)?.title ?? "—",
      client_name: it.client_id ? clientsById.get(it.client_id)?.name ?? null : null,
      daysUntil: daysBetween(now, new Date(it.due_at!)),
    }))

  // Eventos próximos 7 dias (kind = 'event')
  const upcomingEvents = allItems
    .filter(
      (it) =>
        it.kind === "event" &&
        !it.completed &&
        it.due_at &&
        new Date(it.due_at) >= now &&
        new Date(it.due_at) <= in7d,
    )
    .sort((a, b) => +new Date(a.due_at!) - +new Date(b.due_at!))
    .map((it) => ({
      ...it,
      workflow_title: workflowsById.get(it.workflow_id)?.title ?? "—",
      client_name: it.client_id ? clientsById.get(it.client_id)?.name ?? null : null,
    }))

  // Aniversários nos próximos 14 dias
  const birthdays = upcomingBirthdays(allClients, 14, now)

  // 6 workflows mais recentes para atalho
  const recentWorkflows = allWorkflows.slice(0, 6).map((w) => ({
    ...w,
    item_count: counts.get(w.id)?.total ?? 0,
    pending_count: counts.get(w.id)?.pending ?? 0,
  }))

  const briefing: DonnaBriefing = {
    generatedAt: now.toISOString(),
    criticalItems,
    upcomingBirthdays: birthdays,
    upcomingEvents,
    recentWorkflows,
    stats: {
      activeWorkflows: allWorkflows.length,
      totalClients: allClients.length,
      pendingItems,
      overdueItems,
    },
  }

  return NextResponse.json(briefing)
}
