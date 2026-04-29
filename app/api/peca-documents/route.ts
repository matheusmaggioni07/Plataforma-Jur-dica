import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ items: [] }, { headers: { "Cache-Control": "no-store" } })
  }

  const { data } = await supabase
    .from("peca_documents")
    .select("id, module, peca_type, title, created_at, meta")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50)

  return NextResponse.json(
    { items: data ?? [] },
    { headers: { "Cache-Control": "no-store" } },
  )
}
