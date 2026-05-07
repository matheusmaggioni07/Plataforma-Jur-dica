import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import type { UpdateClientPayload } from "@/lib/donna/types"

/**
 * GET /api/donna/clients/[id]
 *
 * Retorna o cliente individual, usado pela página de perfil. RLS já
 * limita ao dono, mas a query também filtra por `user_id` para emitir
 * 404 explícito quando o id pertence a outro usuário.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const { data, error } = await supabase
    .from("donna_clients")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .single()

  if (error || !data) {
    return NextResponse.json({ error: "not_found" }, { status: 404 })
  }
  return NextResponse.json({ client: data })
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const body = (await request.json().catch(() => ({}))) as UpdateClientPayload
  const patch: Record<string, unknown> = {}
  const allow = [
    "name",
    "document",
    "email",
    "phone",
    "birthday",
    "birthday_alerts",
    "notes",
    "tags",
    "process_numbers",
    "status",
  ] as const
  for (const k of allow) if (k in body) patch[k] = body[k]

  // Mesma sanitização do POST aplicada quando o PATCH altera os
  // processos: dedup + trim. Mantém o banco limpo de "" e duplicatas
  // mesmo que o front mande sujeira.
  if (Array.isArray(patch.process_numbers)) {
    patch.process_numbers = Array.from(
      new Set(
        (patch.process_numbers as unknown[])
          .map((p) => (typeof p === "string" ? p.trim() : ""))
          .filter(Boolean),
      ),
    )
  }
  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "empty_patch" }, { status: 400 })
  }

  const { data, error } = await supabase
    .from("donna_clients")
    .update(patch)
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ client: data })
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const { error } = await supabase
    .from("donna_clients")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
