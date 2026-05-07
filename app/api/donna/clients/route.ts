import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { logClientEvent } from "@/lib/donna/events"
import type { CreateClientPayload, DonnaClientStatus } from "@/lib/donna/types"

const VALID_STATUS: DonnaClientStatus[] = ["ativo", "inativo", "prospect"]

export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const { data, error } = await supabase
    .from("donna_clients")
    .select("*")
    .eq("user_id", user.id)
    .order("name", { ascending: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ clients: data ?? [] })
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const body = (await request.json()) as CreateClientPayload
  if (!body.name?.trim()) {
    return NextResponse.json({ error: "name_required" }, { status: 400 })
  }

  const status: DonnaClientStatus = VALID_STATUS.includes(
    body.status as DonnaClientStatus,
  )
    ? (body.status as DonnaClientStatus)
    : "ativo"

  const { data, error } = await supabase
    .from("donna_clients")
    .insert({
      user_id: user.id,
      name: body.name.trim(),
      document: body.document ?? null,
      email: body.email ?? null,
      phone: body.phone ?? null,
      birthday: body.birthday ?? null,
      notes: body.notes ?? "",
      tags: body.tags ?? [],
      status,
    })
    .select("*")
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Marca o nascimento da memória do cliente. Útil para o usuário ver
  // "Cliente cadastrado em DD/MM" no topo da timeline.
  if (data) {
    await logClientEvent(supabase, {
      user_id: user.id,
      client_id: data.id,
      event_type: "client_created",
      title: data.name,
      description: data.notes ?? "",
    })
  }

  return NextResponse.json({ client: data })
}
