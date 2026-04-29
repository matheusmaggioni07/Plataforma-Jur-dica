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
    return NextResponse.json({ events: [] }, { headers: { "Cache-Control": "no-store" } })
  }

  const url = new URL(request.url)
  const limit = Math.max(1, Math.min(50, Number(url.searchParams.get("limit") ?? 8)))

  const { data } = await supabase
    .from("activity_events")
    .select("id, module, kind, title, detail, meta, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(limit)

  return NextResponse.json(
    { events: data ?? [] },
    { headers: { "Cache-Control": "no-store" } },
  )
}
