"use client"

import Link from "next/link"
import useSWR from "swr"
import {
  AlertTriangle,
  ArrowUpRight,
  Briefcase,
  Cake,
  CalendarClock,
  CheckSquare,
  Clock,
  Folders,
  Plus,
  Users,
} from "lucide-react"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import { PageHeader } from "@/components/dashboard/page-header"
import type { DonnaBriefing } from "@/lib/donna/types"
import {
  fmtDate,
  fmtDateTime,
  kindLabel,
  relativeDay,
} from "@/lib/donna/utils"

const fetcher = (url: string) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error("fetch_failed")
    return r.json()
  })

/**
 * Donna — VIII · Hub do escritório.
 *
 * Página de "briefing matinal": prazos críticos, eventos da semana,
 * aniversários e atalhos para os workflows mais ativos. Tudo vem
 * pré-agregado de /api/donna/briefing.
 *
 * Estilo: dot-grid de fundo (igual ao Harvey.ai), cards translúcidos
 * (.glass-card já existente no Specter) e tipografia Fraunces.
 */
export default function DonnaHomePage() {
  const { data, error, isLoading } = useSWR<DonnaBriefing>(
    "/api/donna/briefing",
    fetcher,
    { refreshInterval: 60_000 }, // re-agrega a cada minuto
  )

  return (
    <>
      <DashboardTopbar subtitle="Módulo VIII · Donna — Secretária do escritório" />
      <PageHeader
        index="VIII"
        eyebrow="Donna"
        title={
          <>
            A <span className="font-serif italic text-foreground">memória</span>{" "}
            do seu escritório.
          </>
        }
        description="Workflows vivos, prazos processuais, agenda de audiências, aniversários de clientes e CRM. Tudo o que sua secretária guardaria de cabeça — agora persistido e cruzado em tempo real."
        actions={
          <>
            <Link
              href="/dashboard/donna/clientes"
              className="inline-flex h-10 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-4 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
            >
              <Users className="h-3.5 w-3.5" /> Clientes
            </Link>
            <Link
              href="/dashboard/donna/workflows"
              className="dark-button inline-flex h-10 items-center gap-2 rounded-md px-4 text-xs uppercase tracking-[0.18em]"
            >
              <Plus className="h-3.5 w-3.5" /> Workflow
            </Link>
          </>
        }
      />

      <div className="px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
        {/* Stats */}
        <StatsRow briefing={data} loading={isLoading} />

        {error ? (
          <div className="mt-8 rounded-2xl border border-destructive/40 bg-destructive/10 p-5 text-sm text-destructive-foreground">
            Não foi possível carregar o briefing. Recarregue a página em
            instantes.
          </div>
        ) : null}

        {/* Linha principal: críticos + eventos */}
        <section className="mt-8 grid gap-5 lg:grid-cols-3">
          <CriticalCard briefing={data} loading={isLoading} />
          <EventsCard briefing={data} loading={isLoading} />
          <BirthdaysCard briefing={data} loading={isLoading} />
        </section>

        {/* Workflows recentes */}
        <RecentWorkflows briefing={data} loading={isLoading} />
      </div>
    </>
  )
}

/* ----------------------------- Stats ----------------------------- */

function StatsRow({
  briefing,
  loading,
}: {
  briefing: DonnaBriefing | undefined
  loading: boolean
}) {
  const stats = [
    {
      label: "Workflows ativos",
      value: briefing?.stats.activeWorkflows ?? 0,
      icon: Folders,
    },
    {
      label: "Clientes",
      value: briefing?.stats.totalClients ?? 0,
      icon: Users,
    },
    {
      label: "Itens pendentes",
      value: briefing?.stats.pendingItems ?? 0,
      icon: CheckSquare,
    },
    {
      label: "Em atraso",
      value: briefing?.stats.overdueItems ?? 0,
      icon: AlertTriangle,
      destructive: true,
    },
  ]
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {stats.map((s) => {
        const Icon = s.icon
        return (
          <div
            key={s.label}
            className="glass-card flex items-center justify-between rounded-2xl p-4 sm:p-5"
          >
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                {s.label}
              </p>
              <p
                className={`mt-2 font-serif text-3xl tracking-tight ${
                  s.destructive && s.value > 0
                    ? "text-destructive"
                    : "text-foreground"
                }`}
              >
                {loading ? "—" : s.value}
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-secondary/50 text-muted-foreground">
              <Icon className="h-4 w-4" />
            </span>
          </div>
        )
      })}
    </div>
  )
}

/* ----------------------------- Críticos ----------------------------- */

function CriticalCard({
  briefing,
  loading,
}: {
  briefing: DonnaBriefing | undefined
  loading: boolean
}) {
  const items = briefing?.criticalItems ?? []
  return (
    <div className="glass-card flex min-w-0 flex-col rounded-2xl p-5 lg:col-span-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-destructive/30 bg-destructive/10 text-destructive">
            <AlertTriangle className="h-4 w-4" />
          </span>
          <h2 className="font-serif text-lg tracking-tight text-foreground">
            Prazos críticos
          </h2>
        </div>
        <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          Próximas 72h
        </span>
      </div>

      {loading ? (
        <Skeleton lines={3} />
      ) : items.length === 0 ? (
        <Empty
          icon={CheckSquare}
          title="Nada urgente."
          subtitle="Nenhum item pendente nas próximas 72h. Hora de prospectar."
        />
      ) : (
        <ul className="mt-4 flex flex-col divide-y divide-border/60">
          {items.map((it) => {
            const overdue = it.daysUntil < 0
            return (
              <li key={it.id} className="py-3 first:pt-0 last:pb-0">
                <Link
                  href={`/dashboard/donna/workflows/${it.workflow_id}`}
                  className="flex flex-wrap items-start justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] uppercase tracking-[0.22em] ${
                          overdue ? "text-destructive" : "text-muted-foreground"
                        }`}
                      >
                        {kindLabel(it.kind)} · {it.workflow_title}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-sm text-foreground">
                      {it.title}
                    </p>
                    {it.client_name ? (
                      <p className="text-[11px] text-muted-foreground">
                        Cliente: {it.client_name}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-0.5">
                    <span
                      className={`font-serif text-sm italic ${
                        overdue ? "text-destructive" : "text-foreground"
                      }`}
                    >
                      {relativeDay(it.daysUntil)}
                    </span>
                    <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                      {fmtDateTime(it.due_at!)}
                    </span>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

/* ----------------------------- Eventos ----------------------------- */

function EventsCard({
  briefing,
  loading,
}: {
  briefing: DonnaBriefing | undefined
  loading: boolean
}) {
  const items = briefing?.upcomingEvents ?? []
  return (
    <div className="glass-card flex min-w-0 flex-col rounded-2xl p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-secondary/60 text-foreground">
            <CalendarClock className="h-4 w-4" />
          </span>
          <h2 className="font-serif text-lg tracking-tight text-foreground">
            Audiências & eventos
          </h2>
        </div>
        <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          7 dias
        </span>
      </div>
      {loading ? (
        <Skeleton lines={3} />
      ) : items.length === 0 ? (
        <Empty
          icon={Clock}
          title="Sem eventos."
          subtitle="Nenhuma audiência ou reunião agendada para a semana."
        />
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {items.map((it) => (
            <li key={it.id}>
              <Link
                href={`/dashboard/donna/workflows/${it.workflow_id}`}
                className="block rounded-lg border border-border/60 bg-card/40 p-3 transition-colors hover:border-foreground/30"
              >
                <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                  {fmtDateTime(it.due_at!)}
                </p>
                <p className="mt-1 truncate text-sm text-foreground">
                  {it.title}
                </p>
                {it.location ? (
                  <p className="truncate text-[11px] text-muted-foreground">
                    {it.location}
                  </p>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/* ----------------------------- Aniversários ----------------------------- */

function BirthdaysCard({
  briefing,
  loading,
}: {
  briefing: DonnaBriefing | undefined
  loading: boolean
}) {
  const items = briefing?.upcomingBirthdays ?? []
  return (
    <div className="glass-card flex min-w-0 flex-col rounded-2xl p-5 lg:col-span-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-secondary/60 text-foreground">
            <Cake className="h-4 w-4" />
          </span>
          <h2 className="font-serif text-lg tracking-tight text-foreground">
            Aniversários de clientes
          </h2>
        </div>
        <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          Próximos 14 dias
        </span>
      </div>

      {loading ? (
        <Skeleton lines={2} />
      ) : items.length === 0 ? (
        <Empty
          icon={Cake}
          title="Nenhum aniversário próximo."
          subtitle={
            <>
              Cadastre datas em{" "}
              <Link
                className="underline underline-offset-4 hover:text-foreground"
                href="/dashboard/donna/clientes"
              >
                Clientes
              </Link>
              . Donna lembra você 14 dias antes.
            </>
          }
        />
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(({ client, daysUntil, nextDate }) => (
            <li key={client.id}>
              {/* O card inteiro vira link para o perfil do cliente —
                  no perfil o painel de Comunicações já tem o botão
                  "Aniversário" para a Donna escrever a mensagem. */}
              <Link
                href={`/dashboard/donna/clientes/${client.id}`}
                className="group block rounded-lg border border-border/60 bg-card/40 p-3 transition-colors hover:border-foreground/30 hover:bg-card/60"
              >
                <div className="flex items-center justify-between">
                  <p className="font-serif text-base text-foreground group-hover:underline group-hover:underline-offset-4">
                    {client.name}
                  </p>
                  <span
                    className={`text-[10px] uppercase tracking-[0.2em] ${
                      daysUntil === 0 ? "text-foreground" : "text-muted-foreground"
                    }`}
                  >
                    {daysUntil === 0 ? "Hoje" : relativeDay(daysUntil)}
                  </span>
                </div>
                <p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                  {fmtDate(nextDate)}
                </p>
                {client.phone ? (
                  <p className="mt-1 truncate text-[11px] text-muted-foreground">
                    {client.phone}
                  </p>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/* ----------------------------- Recent workflows ----------------------------- */

function RecentWorkflows({
  briefing,
  loading,
}: {
  briefing: DonnaBriefing | undefined
  loading: boolean
}) {
  const items = briefing?.recentWorkflows ?? []
  return (
    <section className="mt-8">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-serif text-lg tracking-tight text-foreground">
          Workflows recentes
        </h2>
        <Link
          href="/dashboard/donna/workflows"
          className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.22em] text-muted-foreground transition-colors hover:text-foreground"
        >
          Ver canvas <ArrowUpRight className="h-3 w-3" />
        </Link>
      </div>

      {loading ? (
        <Skeleton lines={2} />
      ) : items.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center gap-3 rounded-2xl p-10 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-secondary/40 text-muted-foreground">
            <Briefcase className="h-5 w-5" />
          </span>
          <p className="font-serif text-lg text-foreground">
            Nenhum workflow ainda.
          </p>
          <p className="max-w-md text-sm text-muted-foreground">
            Crie seu primeiro workflow para organizar prazos, audiências,
            tarefas e clientes em um único caderno vivo.
          </p>
          <Link
            href="/dashboard/donna/workflows"
            className="dark-button mt-1 inline-flex h-10 items-center gap-2 rounded-md px-5 text-xs uppercase tracking-[0.18em]"
          >
            <Plus className="h-3.5 w-3.5" /> Criar workflow
          </Link>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((w) => (
            <li key={w.id}>
              <Link
                href={`/dashboard/donna/workflows/${w.id}`}
                className="glass-card group block rounded-2xl p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="font-serif text-base tracking-tight text-foreground">
                    {w.title}
                  </p>
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground transition-colors group-hover:text-foreground" />
                </div>
                {w.description ? (
                  <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
                    {w.description}
                  </p>
                ) : null}
                <div className="mt-4 flex items-center gap-3 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                  <span>{w.item_count} itens</span>
                  {w.pending_count > 0 ? (
                    <>
                      <span className="text-border">·</span>
                      <span className="text-foreground">
                        {w.pending_count} pendentes
                      </span>
                    </>
                  ) : null}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/* ----------------------------- helpers ----------------------------- */

function Skeleton({ lines }: { lines: number }) {
  return (
    <div className="mt-4 flex flex-col gap-3">
      {Array.from({ length: lines }).map((_, i) => (
        <div
          key={i}
          className="h-12 animate-pulse rounded-lg bg-secondary/50"
        />
      ))}
    </div>
  )
}

function Empty({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: React.ComponentType<{ className?: string }>
  title: string
  subtitle: React.ReactNode
}) {
  return (
    <div className="mt-4 flex flex-col items-center justify-center gap-2 py-8 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-secondary/40 text-muted-foreground">
        <Icon className="h-4 w-4" />
      </span>
      <p className="font-serif text-base text-foreground">{title}</p>
      <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
        {subtitle}
      </p>
    </div>
  )
}
