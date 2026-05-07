import { NextResponse } from "next/server"
import { del } from "@vercel/blob"
import { createClient } from "@/lib/supabase/server"

/**
 * DELETE /api/donna/documents/[id]
 * Remove o registro no banco e o arquivo no Vercel Blob.
 * O delete do Blob é best-effort: se falhar (ex.: arquivo já apagado),
 * limpamos o registro do banco mesmo assim para não deixar órfão.
 */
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

  // Pega antes de apagar para conseguir limpar o blob.
  const { data: doc } = await supabase
    .from("donna_documents")
    .select("id, blob_pathname, blob_url")
    .eq("id", id)
    .eq("user_id", user.id)
    .single()

  if (!doc) {
    return NextResponse.json({ error: "not_found" }, { status: 404 })
  }

  try {
    await del(doc.blob_pathname)
  } catch (err) {
    console.log(
      `[v0] donna doc blob delete failed (${doc.blob_pathname}):`,
      err instanceof Error ? err.message : String(err),
    )
  }

  const { error } = await supabase
    .from("donna_documents")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
