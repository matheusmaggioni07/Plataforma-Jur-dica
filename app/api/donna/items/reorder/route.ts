import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

/**
 * POST /api/donna/items/reorder
 *
 * Body: `{ workflow_id: string, item_ids: string[] }`
 * — `item_ids` é a lista na NOVA ordem desejada (top → bottom).
 *
 * Faz UPDATE em batch atribuindo `position = idx`. RLS + filtro
 * explícito por `user_id` garante que ninguém reordene fora do
 * próprio escopo.
 *
 * Limitação aceita: enviamos N updates (Supabase JS não suporta
 * `update ... case when` direto). Para listas reais (≤ ~100 items),
 * a latência é negligível.
 */
export async function POST(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const body = (await request.json().catch(() => ({}))) as {
    workflow_id?: string
    item_ids?: string[]
  }
  if (!body.workflow_id || !Array.isArray(body.item_ids)) {
    return NextResponse.json({ error: "invalid_payload" }, { status: 400 })
  }

  // Confirma ownership do workflow.
  const { data: wf } = await supabase
    .from("donna_workflows")
    .select("id")
    .eq("id", body.workflow_id)
    .eq("user_id", user.id)
    .single()
  if (!wf) return NextResponse.json({ error: "forbidden" }, { status: 403 })

  // Atualiza posições em paralelo (o Supabase JS não tem batch update).
  // Filtramos sempre por workflow_id + user_id para que um id
  // forjado não consiga subir a posição de algo de outro workflow.
  const updates = body.item_ids.map((id, idx) =>
    supabase
      .from("donna_items")
      .update({ position: idx })
      .eq("id", id)
      .eq("user_id", user.id)
      .eq("workflow_id", body.workflow_id!),
  )

  const results = await Promise.all(updates)
  const firstError = results.find((r) => r.error)?.error
  if (firstError) {
    return NextResponse.json({ error: firstError.message }, { status: 500 })
  }

  return NextResponse.json({ ok: true, count: body.item_ids.length })
}
