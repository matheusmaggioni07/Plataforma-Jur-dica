import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/** Lista as últimas 30 notificações do usuário. */
export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json(
      { items: [], unread: 0 },
      { headers: { "Cache-Control": "no-store" } },
    )
  }

  const { data } = await supabase
    .from("notifications")
    .select("id, module, title, detail, link, read_at, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(30)

  const items = data ?? []
  const unread = items.filter((n) => !n.read_at).length

  return NextResponse.json(
    { items, unread },
    { headers: { "Cache-Control": "no-store" } },
  )
}

/** Marca todas as notificações como lidas (POST sem body) ou apenas uma (?id=...). */
export async function POST(request: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ ok: false }, { status: 401 })
  }

  const url = new URL(request.url)
  const id = url.searchParams.get("id")
  const now = new Date().toISOString()

  if (id) {
    await supabase
      .from("notifications")
      .update({ read_at: now })
      .eq("user_id", user.id)
      .eq("id", id)
      .is("read_at", null)
  } else {
    await supabase
      .from("notifications")
      .update({ read_at: now })
      .eq("user_id", user.id)
      .is("read_at", null)
  }

  return NextResponse.json({ ok: true })
}
