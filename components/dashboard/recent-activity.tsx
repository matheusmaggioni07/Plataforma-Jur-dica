"use client"

import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { useEffect, useState } from "react"
import { useActivityFeed, type ActivityEvent } from "@/hooks/use-activity"
import { relativeTime } from "@/lib/format/relative-time"

interface Props {
  initial: ActivityEvent[]
}

const MODULE_LABEL: Record<string, string> = {
  ross: "ROSS",
  harvey: "HARVEY",
  louis: "LOUIS",
  saul: "SAUL",
  sherlock: "SHERLOCK",
  architect: "ARCHITECT",
  conselho: "CONSELHO IA",
}

/**
 * Resolve o destino do clique no card de atividade, com base no módulo
 * que produziu o evento. Cada módulo tem seu próprio editor:
 *
 *   - architect → /dashboard/architect?siteId=<id>  (editor de site)
 *   - demais    → /dashboard/peca/<event_id>        (editor de peças)
 *
 * Se a atividade do Architect ainda não tiver `siteId` no meta (eventos
 * legados pré-backfill), caímos no Architect "raiz" sem siteId — o
 * usuário pode escolher na lista "Meus sites".
 */
function hrefForActivity(a: ActivityEvent): string {
  if (a.module === "architect") {
    const meta = a.meta ?? {}
    const siteId =
      typeof (meta as Record<string, unknown>).siteId === "string"
        ? ((meta as Record<string, unknown>).siteId as string)
        : null
    return siteId
      ? `/dashboard/architect?siteId=${encodeURIComponent(siteId)}`
      : "/dashboard/architect"
  }
  return `/dashboard/peca/${a.id}`
}

/**
 * Feed "Atividade recente" em tempo real.
 * - Tick interno a cada 30 s para atualizar o "há X min" sem refetch
 * - Subscribe a INSERTs em activity_events (via useActivityFeed)
 */
export function RecentActivity({ initial }: Props) {
  const events = useActivityFeed(initial)
  const [now, setNow] = useState<Date>(() => new Date())

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])

  return (
    <aside className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
        <h2 className="font-serif text-lg tracking-tight text-foreground sm:text-xl">
          Atividade recente
        </h2>
        <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-muted-foreground sm:tracking-[0.22em]">
          <span
            aria-hidden
            className="h-1.5 w-1.5 animate-pulse rounded-full bg-foreground"
          />
          Live
        </span>
      </div>
      {events.length === 0 ? (
        <div className="glass-card rounded-2xl p-5 text-pretty text-xs leading-relaxed text-muted-foreground">
          Nenhuma operação registrada ainda. Gere sua primeira peça com Ross,
          rode um cálculo no Louis ou monte um dossiê no Sherlock — esta linha
          do tempo se acende em tempo real.
        </div>
      ) : (
        <ul className="glass-card flex flex-col divide-y divide-border/60 rounded-2xl">
          {events.slice(0, 6).map((a) => {
            const label = MODULE_LABEL[a.module] ?? a.module.toUpperCase()
            return (
              <li key={a.id} className="flex min-w-0">
                <Link
                  href={hrefForActivity(a)}
                  className="group flex min-w-0 flex-1 flex-col gap-2 p-4 transition-colors hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none"
                  aria-label={`Abrir ${a.title}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <span className="inline-flex min-w-0 items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-foreground sm:tracking-[0.22em]">
                      <span
                        aria-hidden
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-foreground"
                      />
                      <span className="truncate">{label}</span>
                    </span>
                    <span className="shrink-0 text-[10px] uppercase tracking-[0.16em] text-muted-foreground sm:tracking-[0.18em]">
                      {relativeTime(a.created_at, now)}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-pretty text-sm text-foreground">{a.title}</p>
                      {a.detail ? (
                        <p className="mt-1 text-pretty text-xs leading-relaxed text-muted-foreground">
                          {a.detail}
                        </p>
                      ) : null}
                    </div>
                    <ChevronRight
                      aria-hidden
                      className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                    />
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </aside>
  )
}
