import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { logClientEvent } from "@/lib/donna/events"
import type {
  CreateItemPayload,
  DonnaItemKind,
  DonnaItemPriority,
} from "@/lib/donna/types"

const VALID_KINDS: DonnaItemKind[] = [
  "deadline",
  "task",
  "event",
  "reminder",
  "note",
]
const VALID_PRIORITIES: DonnaItemPriority[] = [
  "baixa",
  "media",
  "alta",
  "critica",
]

/**
 * GET /api/donna/items
 * Pode filtrar por workflow_id (?workflow=...). Sem filtro, devolve
 * todos os itens do usuário — usado pela página /agenda futura.
 */
export async function GET(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const url = new URL(request.url)
  const workflowId = url.searchParams.get("workflow")

  let q = supabase
    .from("donna_items")
    .select("*")
    .eq("user_id", user.id)
    .order("position", { ascending: true })

  if (workflowId) q = q.eq("workflow_id", workflowId)

  const { data, error } = await q
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ items: data ?? [] })
}

/** POST /api/donna/items — cria item dentro de um workflow. */
export async function POST(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const body = (await request.json()) as CreateItemPayload
  if (!body.workflow_id || !body.title || !VALID_KINDS.includes(body.kind)) {
    return NextResponse.json({ error: "invalid_payload" }, { status: 400 })
  }

  // Confirma que o workflow pertence ao usuário (RLS já protege, mas
  // vamos falhar com 403 explícito em vez de erro genérico).
  const { data: workflow } = await supabase
    .from("donna_workflows")
    .select("id")
    .eq("id", body.workflow_id)
    .eq("user_id", user.id)
    .single()
  if (!workflow) return NextResponse.json({ error: "forbidden" }, { status: 403 })

  // Próxima `position` no fim da lista para manter ordem estável.
  const { data: last } = await supabase
    .from("donna_items")
    .select("position")
    .eq("workflow_id", body.workflow_id)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle()
  const nextPosition = (last?.position ?? -1) + 1

  const priority: DonnaItemPriority = VALID_PRIORITIES.includes(
    body.priority as DonnaItemPriority,
  )
    ? (body.priority as DonnaItemPriority)
    : "media"

  const { data, error } = await supabase
    .from("donna_items")
    .insert({
      user_id: user.id,
      workflow_id: body.workflow_id,
      client_id: body.client_id ?? null,
      kind: body.kind,
      title: body.title.trim(),
      description: body.description ?? "",
      due_at: body.due_at ?? null,
      location: body.location ?? null,
      process_number: body.process_number ?? null,
      priority,
      position: body.position ?? nextPosition,
    })
    .select("*")
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Timeline append-only: registra a criação se houver cliente vinculado.
  // Best-effort — falhas não derrubam a request principal.
  if (data?.client_id) {
    await logClientEvent(supabase, {
      user_id: user.id,
      client_id: data.client_id,
      event_type: "item_created",
      title: data.title,
      description: data.description ?? "",
      workflow_id: data.workflow_id,
      item_id: data.id,
      metadata: { kind: data.kind, priority: data.priority },
    })
  }

  return NextResponse.json({ item: data })
}
