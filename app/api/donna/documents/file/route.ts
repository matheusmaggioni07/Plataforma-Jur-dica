import { type NextRequest, NextResponse } from "next/server"
import { get } from "@vercel/blob"
import { createClient } from "@/lib/supabase/server"

/**
 * Proxy autenticado para baixar/streamar documentos privados do Vercel Blob.
 *
 * Estratégia:
 *  - Cliente NUNCA recebe o `blob_url` do put() — só o `id` do registro.
 *  - Esta rota verifica autenticação + ownership e então usa
 *    `get(pathname, { access: "private" })` para servir o conteúdo.
 *  - Cabeçalho `Cache-Control: private, no-cache` força revalidação
 *    a cada request — o browser cacheia mas não serve sem checar.
 */
export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const id = request.nextUrl.searchParams.get("id")
  if (!id) {
    return NextResponse.json({ error: "missing_id" }, { status: 400 })
  }

  const { data: doc } = await supabase
    .from("donna_documents")
    .select("id, name, blob_pathname, mime_type")
    .eq("id", id)
    .eq("user_id", user.id)
    .single()

  if (!doc) {
    return NextResponse.json({ error: "not_found" }, { status: 404 })
  }

  try {
    const result = await get(doc.blob_pathname, {
      access: "private",
      ifNoneMatch: request.headers.get("if-none-match") ?? undefined,
    })

    if (!result) {
      return new NextResponse("Not found", { status: 404 })
    }

    if (result.statusCode === 304) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          ETag: result.blob.etag,
          "Cache-Control": "private, no-cache",
        },
      })
    }

    // Inline para PDFs/imagens (preview no navegador), attachment para
    // tipos genéricos para forçar download.
    const inline =
      doc.mime_type.startsWith("image/") ||
      doc.mime_type === "application/pdf" ||
      doc.mime_type.startsWith("text/")
    const safeName = doc.name.replace(/"/g, "")
    const disposition = inline
      ? `inline; filename="${safeName}"`
      : `attachment; filename="${safeName}"`

    return new NextResponse(result.stream, {
      headers: {
        "Content-Type": result.blob.contentType || doc.mime_type,
        "Content-Disposition": disposition,
        ETag: result.blob.etag,
        "Cache-Control": "private, no-cache",
      },
    })
  } catch (err) {
    console.log(
      `[v0] donna doc serve failed:`,
      err instanceof Error ? err.message : String(err),
    )
    return NextResponse.json({ error: "serve_failed" }, { status: 500 })
  }
}
