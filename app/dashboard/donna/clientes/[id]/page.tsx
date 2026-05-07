"use client"

import { use, useMemo, useState } from "react"
import Link from "next/link"
import useSWR, { mutate } from "swr"
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Cake,
  CalendarClock,
  CheckSquare,
  FileText,
  Mail,
  MessageCircle,
  NotebookPen,
  Paperclip,
  Phone,
  Sparkles,
  StickyNote,
  Users,
} from "lucide-react"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import { AttachmentsPanel } from "@/components/donna/attachments-panel"
import { CommunicationsPanel } from "@/components/donna/communications-panel"
import { JuridiquesPanel } from "@/components/donna/juridiques-panel"
import { ToolRecommendationsPanel } from "@/components/donna/tool-recommendations-panel"
import type {
  DonnaClient,
  DonnaClientEvent,
  DonnaClientEventType,
} from "@/lib/donna/types"
import {
  daysBetween,
  fmtDate,
  fmtDateTime,
  formatProcessNumber,
  nextBirthdayOccurrence,
  relativeDay,
} from "@/lib/donna/utils"

const fetcher = (url: string) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error("fetch_failed")
    return r.json()
  })

/**
 * Donna · Perfil do cliente.
 *
 * Exibe os dados do cliente + a timeline append-only registrada por
 * `lib/donna/events.ts`. A timeline é a "memória do escritório" sobre
 * aquela pessoa: todo item criado/concluído, todo documento anexado,
 * toda comunicação enviada aparece aqui em ordem cronológica reversa.
 *
 * Estrutura visual:
 *  - Header com identidade do cliente (nome, status, doc, contatos).
 *  - Card de aniversário com toggle de alerta (vai/não-vai pro briefing).
 *  - Painel de anexos (Sprint 1) — escopo client_id.
 *  - Timeline (Sprint 2) — fonte da verdade da memória.
 *
 * Não há edição inline de cliente aqui; isso fica na lista
 * (/dashboard/donna/clientes) para evitar drift com dois lugares
 * editando o mesmo registro.
 */
export default function ClientProfilePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)

  const { data: clientData, error: clientErr, isLoading: clientLoading } =
    useSWR<{ client: DonnaClient }>(`/api/donna/clients/${id}`, fetcher)
  const client = clientData?.client

  const { data: eventsData, isLoading: eventsLoading } = useSWR<{
    events: DonnaClientEvent[]
  }>(client ? `/api/donna/clients/${id}/events` : null, fetcher)
  const events = eventsData?.events ?? []

  if (clientErr) {
    return (
      <div className="px-6 py-12 text-center text-sm text-destructive">
        Cliente não encontrado.
        <Link
          href="/dashboard/donna/clientes"
          className="ml-2 underline underline-offset-4"
        >
          Voltar ao CRM
        </Link>
      </div>
    )
  }

  return (
    <>
      <DashboardTopbar subtitle="Donna · Perfil" />

      <header className="border-b border-border/60 px-4 py-5 sm:px-6 lg:px-8">
        <Link
          href="/dashboard/donna/clientes"
          className="inline-flex h-9 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-3 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> CRM
        </Link>

        {clientLoading || !client ? (
          <div className="mt-4 h-12 w-2/3 animate-pulse rounded-md bg-secondary/50" />
        ) : (
          <ClientHeader client={client} />
        )}
      </header>

      <div className="grid gap-6 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-[1fr_360px] lg:px-8">
        {/* Coluna principal: timeline */}
        <section className="min-w-0">
          <h2 className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
            Memória · {events.length} {events.length === 1 ? "evento" : "eventos"}
          </h2>

          {eventsLoading && events.length === 0 ? (
            <div className="mt-4 flex flex-col gap-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="h-16 animate-pulse rounded-xl bg-secondary/50"
                />
              ))}
            </div>
          ) : events.length === 0 ? (
            <EmptyTimeline />
          ) : (
            <Timeline events={events} />
          )}
        </section>

        {/* Coluna lateral — ordem é estratégica:
              1) Sugestão da Donna   → "o que fazer agora" (escolha de ferramenta)
              2) Comunicações        → ação mais frequente (mensagem/resumo)
              3) Explicar juridiquês → tradução de trecho técnico
              4) Anexos              → documentos vinculados
            A coluna fica `sticky` em telas >= lg para acompanhar o
            scroll da timeline (que pode ser longa). */}
        <aside className="flex flex-col gap-4 lg:self-start">
          {client ? <ToolRecommendationsPanel clientId={id} /> : null}
          {client ? <CommunicationsPanel client={client} /> : null}
          {client ? <JuridiquesPanel clientName={client.name} /> : null}
          <AttachmentsPanel clientId={id} />
        </aside>
      </div>
    </>
  )
}

/* --------------------------- ClientHeader --------------------------- */

function ClientHeader({ client }: { client: DonnaClient }) {
  const birthdayInfo = useMemo(() => {
    if (!client.birthday) return null
    const next = nextBirthdayOccurrence(client.birthday)
    const days = daysBetween(new Date(), next)
    return { days, label: relativeDay(days), date: next }
  }, [client.birthday])

  const [savingAlert, setSavingAlert] = useState(false)

  async function toggleAlert() {
    if (savingAlert) return
    setSavingAlert(true)
    try {
      await fetch(`/api/donna/clients/${client.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          birthday_alerts: !client.birthday_alerts,
        }),
      })
      mutate(`/api/donna/clients/${client.id}`)
      mutate("/api/donna/clients")
      mutate("/api/donna/briefing")
    } finally {
      setSavingAlert(false)
    }
  }

  const statusLabel =
    client.status === "ativo"
      ? "Ativo"
      : client.status === "prospect"
        ? "Prospect"
        : "Inativo"

  return (
    <div className="mt-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p
            className={`text-[10px] uppercase tracking-[0.22em] ${
              client.status === "ativo"
                ? "text-foreground/70"
                : "text-muted-foreground"
            }`}
          >
            {statusLabel}
          </p>
          <h1 className="mt-1 font-serif text-2xl tracking-tight text-foreground sm:text-3xl">
            {client.name}
          </h1>
          {client.document ? (
            <p className="font-mono text-[12px] text-muted-foreground">
              {client.document}
            </p>
          ) : null}
        </div>

        <Link
          // Volta ao CRM já com o modal de edição aberto neste cliente
          // (a lista lê ?edit=<id> e abre o ClientFormModal direto).
          href={`/dashboard/donna/clientes?edit=${client.id}`}
          className="inline-flex h-9 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-3 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
        >
          <NotebookPen className="h-3.5 w-3.5" /> Editar
        </Link>
      </div>

      {/* Linha de contato + aniversário */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
        {client.email ? (
          <a
            href={`mailto:${client.email}`}
            className="inline-flex items-center gap-1.5 hover:text-foreground"
          >
            <Mail className="h-3.5 w-3.5" />
            {client.email}
          </a>
        ) : null}
        {client.phone ? (
          <a
            href={`tel:${client.phone}`}
            className="inline-flex items-center gap-1.5 hover:text-foreground"
          >
            <Phone className="h-3.5 w-3.5" />
            {client.phone}
          </a>
        ) : null}
        {birthdayInfo ? (
          <span className="inline-flex items-center gap-1.5">
            <Cake className="h-3.5 w-3.5" />
            {fmtDate(client.birthday)} · {birthdayInfo.label}
          </span>
        ) : null}
      </div>

      {/* Toggle de alerta de aniversário */}
      {client.birthday ? (
        <button
          type="button"
          onClick={toggleAlert}
          disabled={savingAlert}
          className={`inline-flex h-9 w-fit items-center gap-2 rounded-md border px-3 text-[11px] uppercase tracking-[0.18em] transition-colors disabled:opacity-60 ${
            client.birthday_alerts
              ? "border-foreground bg-foreground text-background"
              : "border-border/80 bg-secondary/40 text-muted-foreground hover:border-foreground/30 hover:text-foreground"
          }`}
        >
          <Bell className="h-3 w-3" />
          {client.birthday_alerts
            ? "Alerta de aniversário ativo"
            : "Alerta de aniversário desativado"}
        </button>
      ) : null}

      {client.tags.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {client.tags.map((t) => (
            <span
              key={t}
              className="rounded-full border border-border bg-secondary/40 px-2 py-0.5 text-[10px] uppercase tracking-[0.18em] text-muted-foreground"
            >
              {t}
            </span>
          ))}
        </div>
      ) : null}

      {/* Processos vinculados — mostra todos os números formatados.
          Não vira link clicável aqui porque a navegação por número
          de processo ainda não existe no app; quando existir, basta
          envolver o <li> em um Link. */}
      {client.process_numbers.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            Processos vinculados · {client.process_numbers.length}
          </p>
          <ul className="flex flex-wrap gap-1.5">
            {client.process_numbers.map((p) => (
              <li
                key={p}
                className="inline-flex items-center gap-1.5 rounded-md border border-border/80 bg-secondary/40 px-2 py-1 font-mono text-[11px] text-foreground"
              >
                <FileText className="h-3 w-3 text-muted-foreground" />
                {formatProcessNumber(p)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {client.notes ? (
        <p className="rounded-md border border-border/60 bg-card/30 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
          {client.notes}
        </p>
      ) : null}
    </div>
  )
}

/* ----------------------------- Timeline ----------------------------- */

const EVENT_ICONS: Record<
  DonnaClientEventType,
  React.ComponentType<{ className?: string }>
> = {
  item_created: CheckSquare,
  item_completed: CheckSquare,
  document_attached: Paperclip,
  communication_sent: Mail,
  communication_received: MessageCircle,
  client_created: Users,
  client_updated: Users,
  note_added: StickyNote,
}

const EVENT_LABELS: Record<DonnaClientEventType, string> = {
  item_created: "Item criado",
  item_completed: "Item concluído",
  document_attached: "Documento anexado",
  communication_sent: "Comunicação enviada",
  communication_received: "Comunicação recebida",
  client_created: "Cliente cadastrado",
  client_updated: "Cliente atualizado",
  note_added: "Nota adicionada",
}

function Timeline({ events }: { events: DonnaClientEvent[] }) {
  // Agrupa por data (YYYY-MM-DD) para renderizar separadores temporais.
  const groups = useMemo(() => {
    const map = new Map<string, DonnaClientEvent[]>()
    for (const ev of events) {
      const key = ev.created_at.slice(0, 10)
      const arr = map.get(key) ?? []
      arr.push(ev)
      map.set(key, arr)
    }
    return Array.from(map.entries())
  }, [events])

  return (
    <ol className="mt-4 flex flex-col gap-6">
      {groups.map(([date, evs]) => (
        <li key={date}>
          <p className="mb-2 text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
            {fmtDate(date)}
          </p>
          <ul className="relative flex flex-col gap-3 border-l border-border/60 pl-5">
            {evs.map((ev) => (
              <TimelineRow key={ev.id} event={ev} />
            ))}
          </ul>
        </li>
      ))}
    </ol>
  )
}

function TimelineRow({ event }: { event: DonnaClientEvent }) {
  const Icon = EVENT_ICONS[event.event_type] ?? StickyNote
  const tone =
    event.event_type === "item_completed"
      ? "border-foreground/40 bg-foreground/10 text-foreground"
      : event.event_type === "communication_sent"
        ? "border-foreground/30 bg-foreground/5 text-foreground/80"
        : "border-border bg-secondary/40 text-muted-foreground"

  return (
    <li className="relative">
      {/* Bolinha do timeline rail — alinhada ao border-l */}
      <span
        className={`absolute -left-[26px] top-1.5 flex h-4 w-4 items-center justify-center rounded-full border ${tone}`}
        aria-hidden
      >
        <Icon className="h-2.5 w-2.5" />
      </span>

      <div className="glass-card rounded-xl p-3">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            {EVENT_LABELS[event.event_type] ?? event.event_type}
          </span>
          <span className="text-[10px] text-muted-foreground/70">
            · {fmtDateTime(event.created_at)}
          </span>
        </div>
        <p className="mt-1 text-sm text-foreground">{event.title}</p>
        {event.description ? (
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {event.description}
          </p>
        ) : null}
        {event.workflow_id ? (
          <Link
            href={`/dashboard/donna/workflows/${event.workflow_id}`}
            className="mt-1.5 inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.18em] text-muted-foreground hover:text-foreground"
          >
            <Sparkles className="h-3 w-3" />
            Abrir workflow
          </Link>
        ) : null}
      </div>
    </li>
  )
}

/* --------------------------- EmptyTimeline --------------------------- */

function EmptyTimeline() {
  return (
    <div className="glass-card mt-4 flex flex-col items-center justify-center gap-3 rounded-2xl p-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-secondary/40 text-muted-foreground">
        <CalendarClock className="h-5 w-5" />
      </span>
      <p className="font-serif text-lg text-foreground">Sem memória ainda.</p>
      <p className="max-w-sm text-xs leading-relaxed text-muted-foreground">
        Conforme você criar items, anexar documentos e enviar comunicações
        vinculadas a este cliente, Donna registrará tudo aqui — em ordem
        cronológica e sem permitir edição posterior.
      </p>
      <p className="mt-1 inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-muted-foreground/70">
        <AlertTriangle className="h-3 w-3" />
        Append-only por design
      </p>
    </div>
  )
}
