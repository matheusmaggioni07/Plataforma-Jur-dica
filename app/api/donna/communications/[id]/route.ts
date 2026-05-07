import { NextResponse } from "next/server"
import { Resend } from "resend"
import { createClient } from "@/lib/supabase/server"
import { logClientEvent } from "@/lib/donna/events"
import type { DonnaClient, UpdateCommunicationPayload } from "@/lib/donna/types"

/**
 * PATCH /api/donna/communications/[id]
 *
 * - Sem `send`: salva edições no draft (subject/body).
 * - Com `send=true` e channel="email": envia via Resend, marca status
 *   como sent (ou failed), grava `external_id` e dispara evento na
 *   timeline do cliente.
 *
 * O envio para WhatsApp NÃO acontece aqui — a UI copia o texto e
 * abre `https://wa.me/...` no client. Marcaremos como "sent" via
 * outra rota dedicada se virar necessidade.
 */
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

  const body = (await request.json().catch(() => ({}))) as UpdateCommunicationPayload

  const { data: comm } = await supabase
    .from("donna_communications")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .single()

  if (!comm) return NextResponse.json({ error: "not_found" }, { status: 404 })

  // Whitelist explícito.
  const patch: Record<string, unknown> = {}
  if (typeof body.subject === "string") patch.subject = body.subject
  if (typeof body.body_plain === "string") patch.body_plain = body.body_plain
  if (typeof body.body_html === "string") patch.body_html = body.body_html

  // Se NÃO é envio, só salva o que veio.
  if (!body.send) {
    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ error: "empty_patch" }, { status: 400 })
    }
    const { data, error } = await supabase
      .from("donna_communications")
      .update(patch)
      .eq("id", id)
      .eq("user_id", user.id)
      .select("*")
      .single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ communication: data })
  }

  // ----------------------------- ENVIO -----------------------------
  if (comm.channel !== "email") {
    return NextResponse.json(
      { error: "send_only_email", message: "Envio automático só está disponível por e-mail." },
      { status: 400 },
    )
  }
  if (comm.status === "sent") {
    return NextResponse.json({ error: "already_sent" }, { status: 409 })
  }

  const { data: client } = await supabase
    .from("donna_clients")
    .select("*")
    .eq("id", comm.client_id)
    .eq("user_id", user.id)
    .single<DonnaClient>()

  if (!client?.email) {
    return NextResponse.json(
      {
        error: "no_email",
        message: "O cliente não tem e-mail cadastrado.",
      },
      { status: 400 },
    )
  }

  // Aplica os edits do mesmo PATCH antes de enviar.
  const subject = (patch.subject as string | undefined) ?? comm.subject
  const bodyPlain = (patch.body_plain as string | undefined) ?? comm.body_plain

  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) {
    return NextResponse.json(
      {
        error: "resend_not_configured",
        message: "RESEND_API_KEY não configurada — adicione em Vars.",
      },
      { status: 503 },
    )
  }

  const resend = new Resend(apiKey)
  const from = process.env.RESEND_FROM ?? "Specter <onboarding@resend.dev>"

  // Render simples: o body_plain vira <p>...</p> com quebras
  // preservadas. Mantém compatibilidade com Outlook.
  const escaped = bodyPlain
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
  const html = `<!doctype html><html><body style="font-family:'Helvetica Neue',Arial,sans-serif;color:#1a1614;background:#f7f2e8;padding:24px;line-height:1.6;font-size:15px;"><div style="max-width:560px;margin:0 auto;background:#ffffff;padding:32px;border-radius:6px;">${escaped
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px 0;">${p.replace(/\n/g, "<br/>")}</p>`)
    .join("")}</div></body></html>`

  let externalId: string | null = null
  let errorMessage: string | null = null
  try {
    const result = await resend.emails.send({
      from,
      to: client.email,
      subject,
      text: bodyPlain,
      html,
      tags: [
        { name: "category", value: "donna" },
        { name: "type", value: "client_communication" },
      ],
    })
    if (result.error) {
      errorMessage =
        typeof result.error === "object" && result.error && "message" in result.error
          ? String((result.error as { message?: unknown }).message)
          : "send_failed"
    } else {
      externalId = result.data?.id ?? null
    }
  } catch (err) {
    errorMessage = err instanceof Error ? err.message : String(err)
  }

  const finalStatus: "sent" | "failed" = errorMessage ? "failed" : "sent"

  const { data: updated, error: updErr } = await supabase
    .from("donna_communications")
    .update({
      ...patch,
      status: finalStatus,
      sent_at: finalStatus === "sent" ? new Date().toISOString() : null,
      external_id: externalId,
      error_message: errorMessage,
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .select("*")
    .single()

  if (updErr) {
    return NextResponse.json({ error: updErr.message }, { status: 500 })
  }

  if (finalStatus === "sent") {
    await logClientEvent(supabase, {
      user_id: user.id,
      client_id: client.id,
      event_type: "communication_sent",
      title: `E-mail enviado · ${subject}`,
      description: bodyPlain.slice(0, 280),
      metadata: { channel: "email", external_id: externalId, communication_id: id },
    })
  }

  return NextResponse.json({
    communication: updated,
    sent: finalStatus === "sent",
    error: errorMessage,
  })
}

/** DELETE /api/donna/communications/[id] — descarta um draft. */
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
    .from("donna_communications")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
