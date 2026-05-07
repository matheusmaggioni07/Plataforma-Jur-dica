"use client"

import { useState } from "react"
import useSWR, { mutate } from "swr"
import {
  AlertCircle,
  Cake,
  Check,
  Copy,
  Loader2,
  Mail,
  MessageCircle,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react"
import type {
  DonnaClient,
  DonnaCommunication,
  DonnaCommunicationChannel,
} from "@/lib/donna/types"
import { fmtDateTime } from "@/lib/donna/utils"

const fetcher = (url: string) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error("fetch_failed")
    return r.json()
  })

/**
 * Donna · Comunicações (Sprint 3).
 *
 * Painel de "rascunhos da Donna" para um cliente: o usuário pede
 * que ela escreva ("Resumo da semana" ou "Aniversário"), revisa,
 * edita e envia — por e-mail (Resend) ou WhatsApp (link wa.me que
 * abre o app no celular do advogado).
 *
 * Princípio: a IA gera, o advogado APROVA. Nada é enviado sem o
 * botão explícito. Drafts ficam pendurados até serem
 * enviados/copiados/descartados.
 */
export function CommunicationsPanel({ client }: { client: DonnaClient }) {
  const url = `/api/donna/communications?client=${client.id}`
  const { data, isLoading } = useSWR<{ communications: DonnaCommunication[] }>(
    url,
    fetcher,
  )
  const comms = data?.communications ?? []

  // Separa drafts (foco do usuário) do histórico (apenas referência).
  const drafts = comms.filter((c) => c.status === "draft")
  const history = comms.filter((c) => c.status !== "draft")

  const [generating, setGenerating] = useState<"summary" | "birthday" | null>(null)
  const [genError, setGenError] = useState<string | null>(null)

  async function generate(kind: "summary" | "birthday") {
    setGenerating(kind)
    setGenError(null)
    try {
      const payload =
        kind === "birthday"
          ? {
              client_id: client.id,
              kind: "custom" as const,
              channel: client.email ? "email" : "whatsapp",
              template: "birthday" as const,
            }
          : {
              client_id: client.id,
              kind: "daily_summary" as const,
              channel: client.email ? "email" : "whatsapp",
              window_days: 7,
            }
      const res = await fetch("/api/donna/communications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        setGenError(
          body.message ?? "Donna não conseguiu redigir agora. Tente novamente.",
        )
        return
      }
      mutate(url)
    } catch {
      setGenError("Donna não conseguiu redigir agora. Tente novamente.")
    } finally {
      setGenerating(null)
    }
  }

  return (
    <section className="glass-card rounded-2xl p-5">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-foreground/30 bg-foreground/5 text-foreground">
            <Mail className="h-4 w-4" />
          </span>
          <h3 className="font-serif text-lg tracking-tight text-foreground">
            Comunicações
          </h3>
        </div>
        <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          {drafts.length} rascunho{drafts.length === 1 ? "" : "s"}
        </span>
      </header>

      {/* Botões de geração — sempre visíveis para o advogado pedir
          "escreva isso para mim". Estilo igual ao "Pedir sugestão" do
          Caderno Vivo para manter consistência semântica entre os
          gestos pró-ativos da Donna. */}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => generate("summary")}
          disabled={generating !== null}
          className="dark-button inline-flex h-9 items-center gap-2 rounded-md px-3 text-[11px] uppercase tracking-[0.18em] disabled:opacity-60"
        >
          {generating === "summary" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          {generating === "summary" ? "Pensando…" : "Resumo da semana"}
        </button>
        <button
          type="button"
          onClick={() => generate("birthday")}
          disabled={generating !== null || !client.birthday}
          title={
            client.birthday
              ? "Gerar mensagem de aniversário"
              : "Cliente sem data de aniversário cadastrada"
          }
          className="inline-flex h-9 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-3 text-[11px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-50"
        >
          {generating === "birthday" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Cake className="h-3.5 w-3.5" />
          )}
          Aniversário
        </button>
      </div>

      {genError ? (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-border/60 bg-secondary/30 px-3 py-2 text-xs text-muted-foreground">
          <AlertCircle className="h-3 w-3" />
          {genError}
        </p>
      ) : null}

      {/* Drafts ativos */}
      {isLoading ? (
        <div className="mt-4 h-24 animate-pulse rounded-lg bg-secondary/50" />
      ) : drafts.length === 0 ? (
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Nenhum rascunho. Peça à Donna para escrever um resumo ou aniversário.
        </p>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {drafts.map((c) => (
            <DraftCard
              key={c.id}
              draft={c}
              client={client}
              onChanged={() => {
                mutate(url)
                mutate(`/api/donna/clients/${client.id}/events`)
              }}
            />
          ))}
        </ul>
      )}

      {/* Histórico colapsado — só mostra se há algo. Mantém o painel
          enxuto para drafts (ação) sem esconder o que já foi enviado. */}
      {history.length > 0 ? (
        <details className="mt-5 group">
          <summary className="cursor-pointer text-[10px] uppercase tracking-[0.22em] text-muted-foreground hover:text-foreground">
            Histórico · {history.length}
          </summary>
          <ul className="mt-3 flex flex-col gap-2">
            {history.map((c) => (
              <li
                key={c.id}
                className="rounded-lg border border-border/60 bg-card/40 p-3"
              >
                <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  <ChannelIcon channel={c.channel} />
                  <span>{channelLabel(c.channel)}</span>
                  <span>·</span>
                  <span
                    className={
                      c.status === "sent"
                        ? "text-foreground/80"
                        : "text-destructive"
                    }
                  >
                    {c.status === "sent" ? "Enviado" : "Falhou"}
                  </span>
                  {c.sent_at ? (
                    <>
                      <span>·</span>
                      <span>{fmtDateTime(c.sent_at)}</span>
                    </>
                  ) : null}
                </div>
                {c.subject ? (
                  <p className="mt-1 text-sm text-foreground">{c.subject}</p>
                ) : null}
                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                  {c.body_plain}
                </p>
                {c.error_message ? (
                  <p className="mt-1 text-[11px] text-destructive">
                    Erro: {c.error_message}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  )
}

/* ----------------------------- DraftCard ----------------------------- */

function DraftCard({
  draft,
  client,
  onChanged,
}: {
  draft: DonnaCommunication
  client: DonnaClient
  onChanged: () => void
}) {
  // Estado local para edição inline. Submetemos com debounce ao
  // clicar em "Salvar" — auto-save aqui seria irritante porque a IA
  // gera respostas longas e o usuário tipicamente quer revisar antes
  // de qualquer commit.
  const [subject, setSubject] = useState(draft.subject)
  const [body, setBody] = useState(draft.body_plain)
  const [channel, setChannel] = useState<DonnaCommunicationChannel>(draft.channel)
  const [busy, setBusy] = useState<"save" | "send" | "delete" | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const dirty =
    subject !== draft.subject ||
    body !== draft.body_plain

  async function save() {
    if (!dirty) return
    setBusy("save")
    setErr(null)
    setInfo(null)
    try {
      const res = await fetch(`/api/donna/communications/${draft.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, body_plain: body }),
      })
      if (!res.ok) {
        setErr("Não foi possível salvar.")
        return
      }
      setInfo("Rascunho salvo.")
      onChanged()
    } finally {
      setBusy(null)
    }
  }

  async function send() {
    if (channel !== "email") {
      setErr("Envio automático disponível apenas por e-mail.")
      return
    }
    if (!client.email) {
      setErr("Cliente sem e-mail cadastrado.")
      return
    }
    setBusy("send")
    setErr(null)
    setInfo(null)
    try {
      const res = await fetch(`/api/donna/communications/${draft.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject,
          body_plain: body,
          send: true,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || json?.sent === false) {
        setErr(
          json?.message ??
            json?.error ??
            "Falha ao enviar. Verifique RESEND_API_KEY.",
        )
        return
      }
      setInfo("Enviado.")
      onChanged()
    } finally {
      setBusy(null)
    }
  }

  async function copyBody() {
    try {
      await navigator.clipboard.writeText(body)
      setInfo("Texto copiado.")
    } catch {
      setErr("Não foi possível copiar.")
    }
  }

  async function discard() {
    if (!confirm("Descartar este rascunho? Não dá para desfazer.")) return
    setBusy("delete")
    try {
      await fetch(`/api/donna/communications/${draft.id}`, { method: "DELETE" })
      onChanged()
    } finally {
      setBusy(null)
    }
  }

  // Link wa.me universal — abre WhatsApp Web/app com a mensagem
  // pré-preenchida. O texto é URI-encoded; quebras de linha vêm
  // como %0A automaticamente via encodeURIComponent.
  const whatsappHref = (() => {
    if (!client.phone) return null
    const phone = client.phone.replace(/\D/g, "")
    if (!phone) return null
    return `https://wa.me/${phone}?text=${encodeURIComponent(body)}`
  })()

  return (
    <li className="rounded-xl border border-foreground/10 bg-foreground/[0.03] p-4">
      {/* Meta da geração — modelo IA + canal escolhido */}
      <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        <Sparkles className="h-3 w-3" />
        <span>Rascunho da Donna</span>
        {draft.model_used ? (
          <>
            <span>·</span>
            <span className="font-mono">{draft.model_used}</span>
          </>
        ) : null}
        <span>·</span>
        <span>{fmtDateTime(draft.created_at)}</span>
      </div>

      {/* Canal — toggle compacto. Default vem da rota. */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {(["whatsapp", "email", "manual"] as DonnaCommunicationChannel[]).map(
          (ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setChannel(ch)}
              className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-[10px] uppercase tracking-[0.18em] transition-colors ${
                channel === ch
                  ? "border-foreground bg-foreground text-background"
                  : "border-border/80 bg-secondary/40 text-muted-foreground hover:border-foreground/30 hover:text-foreground"
              }`}
            >
              <ChannelIcon channel={ch} />
              {channelLabel(ch)}
            </button>
          ),
        )}
      </div>

      {/* Subject — só faz sentido para e-mail, mas mantemos editável
          em todos os canais para o histórico ficar legível. */}
      {channel === "email" ? (
        <label className="mt-3 flex flex-col gap-1">
          <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Assunto
          </span>
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="h-9 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground focus:border-foreground/40 focus:outline-none"
          />
        </label>
      ) : null}

      <label className="mt-3 flex flex-col gap-1">
        <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          Mensagem
        </span>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={8}
          className="w-full resize-y rounded-md border border-border bg-card px-3 py-2 text-sm leading-relaxed text-foreground focus:border-foreground/40 focus:outline-none"
        />
      </label>

      {info ? (
        <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-foreground/80">
          <Check className="h-3 w-3" /> {info}
        </p>
      ) : null}
      {err ? (
        <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-destructive">
          <AlertCircle className="h-3 w-3" /> {err}
        </p>
      ) : null}

      {/* Toolbar de ações — separada para não competir com a edição */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={save}
          disabled={!dirty || busy !== null}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border/80 bg-secondary/40 px-3 text-[11px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-50"
        >
          {busy === "save" ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Check className="h-3 w-3" />
          )}
          Salvar
        </button>

        <button
          type="button"
          onClick={copyBody}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border/80 bg-secondary/40 px-3 text-[11px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
        >
          <Copy className="h-3 w-3" />
          Copiar
        </button>

        {channel === "whatsapp" && whatsappHref ? (
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-foreground/30 bg-foreground/5 px-3 text-[11px] uppercase tracking-[0.18em] text-foreground transition-colors hover:bg-foreground/10"
          >
            <MessageCircle className="h-3 w-3" />
            Abrir WhatsApp
          </a>
        ) : null}

        {channel === "email" ? (
          <button
            type="button"
            onClick={send}
            disabled={busy !== null || !client.email}
            title={client.email ?? "Cliente sem e-mail cadastrado"}
            className="dark-button inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-[11px] uppercase tracking-[0.18em] disabled:opacity-50"
          >
            {busy === "send" ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Send className="h-3 w-3" />
            )}
            Enviar e-mail
          </button>
        ) : null}

        <button
          type="button"
          onClick={discard}
          disabled={busy !== null}
          aria-label="Descartar rascunho"
          className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-md border border-border/80 bg-secondary/40 px-3 text-[11px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-destructive/40 hover:text-destructive disabled:opacity-50"
        >
          {busy === "delete" ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Trash2 className="h-3 w-3" />
          )}
          Descartar
        </button>
      </div>
    </li>
  )
}

/* --------------------------- helpers visuais --------------------------- */

function ChannelIcon({ channel }: { channel: DonnaCommunicationChannel }) {
  if (channel === "email") return <Mail className="h-3 w-3" />
  if (channel === "whatsapp") return <MessageCircle className="h-3 w-3" />
  return <X className="h-3 w-3" />
}

function channelLabel(channel: DonnaCommunicationChannel): string {
  if (channel === "email") return "E-mail"
  if (channel === "whatsapp") return "WhatsApp"
  return "Manual"
}
