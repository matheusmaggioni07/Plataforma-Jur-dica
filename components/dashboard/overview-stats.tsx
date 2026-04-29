"use client"

import { Activity, Gavel, ScrollText, Timer } from "lucide-react"
import { useActivityStats, type ActivityStats } from "@/hooks/use-activity"

interface Props {
  initial: ActivityStats
}

/**
 * 4 cards de métricas em tempo real do usuário logado.
 * Os números vêm do RSC (initial) e são atualizados via Realtime do Supabase.
 */
export function OverviewStats({ initial }: Props) {
  const stats = useActivityStats(initial)

  const items = [
    {
      label: "Peças geradas",
      value: stats.pecas.toLocaleString("pt-BR"),
      delta:
        stats.pecasDelta === 0
          ? "—"
          : `${stats.pecasDelta > 0 ? "+" : ""}${stats.pecasDelta}%`,
      icon: ScrollText,
    },
    {
      label: "Audiências analisadas",
      value: stats.audiencias.toLocaleString("pt-BR"),
      delta:
        stats.audienciasDelta === 0
          ? "—"
          : `${stats.audienciasDelta > 0 ? "+" : ""}${stats.audienciasDelta}`,
      icon: Gavel,
    },
    {
      label: "Tempo economizado",
      value: `${stats.hoursSavedMonth.toLocaleString("pt-BR")} h`,
      delta: "este mês",
      icon: Timer,
    },
    {
      label: "Taxa preditiva",
      value:
        stats.predictiveAccuracy === null
          ? "—"
          : `${(stats.predictiveAccuracy * 100).toLocaleString("pt-BR", {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            })}%`,
      delta: stats.predictiveSample > 0 ? "acerto" : "sem amostra",
      icon: Activity,
    },
  ]

  return (
    <section
      aria-label="Indicadores"
      className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4"
    >
      {items.map((s) => {
        const Icon = s.icon
        return (
          <div
            key={s.label}
            className="glass-card flex min-w-0 flex-col gap-2.5 rounded-2xl p-4 sm:gap-3 sm:p-5"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="line-clamp-2 text-[10px] uppercase tracking-[0.18em] text-muted-foreground sm:tracking-[0.22em]">
                {s.label}
              </span>
              <span
                aria-hidden
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-secondary text-foreground"
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
            </div>
            <div className="flex flex-wrap items-end justify-between gap-x-2 gap-y-1">
              <span className="font-serif text-2xl tracking-tight text-foreground sm:text-3xl">
                {s.value}
              </span>
              <span className="text-[10px] text-muted-foreground sm:text-[11px]">
                {s.delta}
              </span>
            </div>
          </div>
        )
      })}
    </section>
  )
}
