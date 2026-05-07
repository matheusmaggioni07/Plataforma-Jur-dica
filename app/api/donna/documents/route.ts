import { NextResponse, type NextRequest } from "next/server"
import { put } from "@vercel/blob"
import { createClient } from "@/lib/supabase/server"
import { logClientEvent } from "@/lib/donna/events"

/**
 * Donna · /api/donna/documents
 *
 * Sprint 1 — anexos por workflow / item / cliente.
 * Storage: Vercel Blob privado (`access: "private"`). A URL pública
 * NÃO é acessível, então no client baixamos sempre via
 * `/api/donna/documents/file?id=...` que faz proxy autenticado.
 *
 * GET ?workflow=&item=&client= — lista os documentos pelo escopo
 * POST FormData(file, workflow_id?, item_id?, client_id?) — upload
 *   Pelo menos uma das âncoras é obrigatória (CHECK no schema).
 */

const MAX_BYTES = 25 * 1024 * 1024 // 25 MB · suficiente para PDFs forenses

export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const { searchParams } = request.nextUrl
  const workflow = searchParams.get("workflow")
  const item = searchParams.get("item")
  const client = searchParams.get("client")

  let q = supabase
    .from("donna_documents")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })

  if (workflow) q = q.eq("workflow_id", workflow)
  if (item) q = q.eq("item_id", item)
  if (client) q = q.eq("client_id", client)

  const { data, error } = await q
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ documents: data ?? [] })
}

export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const form = await request.formData()
  const file = form.get("file") as File | null
  const workflow_id = (form.get("workflow_id") as string) || null
  const item_id = (form.get("item_id") as string) || null
  const client_id = (form.get("client_id") as string) || null

  if (!file) {
    return NextResponse.json({ error: "no_file" }, { status: 400 })
  }
  if (!workflow_id && !item_id && !client_id) {
    return NextResponse.json({ error: "no_anchor" }, { status: 400 })
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "file_too_large" }, { status: 413 })
  }

  // Confirmação explícita de propriedade da âncora — RLS já protege,
  // mas devolvemos 403 com mensagem clara em vez de erro genérico.
  if (workflow_id) {
    const { data: wf } = await supabase
      .from("donna_workflows")
      .select("id")
      .eq("id", workflow_id)
      .eq("user_id", user.id)
      .single()
    if (!wf) return NextResponse.json({ error: "forbidden" }, { status: 403 })
  }
  if (item_id) {
    const { data: it } = await supabase
      .from("donna_items")
      .select("id, client_id, workflow_id")
      .eq("id", item_id)
      .eq("user_id", user.id)
      .single()
    if (!it) return NextResponse.json({ error: "forbidden" }, { status: 403 })
  }

  // Pathname namespaced por usuário/workflow para evitar colisão
  // entre escritórios e facilitar limpeza futura.
  const sanitized = file.name.replace(/[^\w.\-]+/g, "_")
  const stamp = Date.now()
  const folder = workflow_id
    ? `donna/${user.id}/wf/${workflow_id}`
    : item_id
      ? `donna/${user.id}/item/${item_id}`
      : `donna/${user.id}/client/${client_id}`
  const pathname = `${folder}/${stamp}-${sanitized}`

  const blob = await put(pathname, file, {
    access: "private",
    addRandomSuffix: false,
  })

  const { data: doc, error } = await supabase
    .from("donna_documents")
    .insert({
      user_id: user.id,
      workflow_id,
      item_id,
      client_id,
      name: file.name,
      blob_url: blob.url, // mantemos por referência — não é entregue ao client
      blob_pathname: blob.pathname,
      mime_type: file.type || "application/octet-stream",
      size_bytes: file.size,
    })
    .select("*")
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Timeline do cliente: registra o anexo se houver cliente associado
  // (direto ou via item). Best-effort.
  let attachClientId = client_id
  if (!attachClientId && item_id) {
    const { data: it } = await supabase
      .from("donna_items")
      .select("client_id, workflow_id")
      .eq("id", item_id)
      .eq("user_id", user.id)
      .single()
    attachClientId = it?.client_id ?? null
  }
  if (attachClientId) {
    await logClientEvent(supabase, {
      user_id: user.id,
      client_id: attachClientId,
      event_type: "document_uploaded",
      title: `Documento anexado · ${file.name}`,
      workflow_id,
      item_id,
      document_id: doc.id,
      metadata: { size_bytes: file.size, mime_type: file.type },
    })
  }

  return NextResponse.json({ document: doc })
}
