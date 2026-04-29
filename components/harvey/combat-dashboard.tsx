"use client"

import { useMemo } from "react"
import {
  AlertTriangle,
  BookOpen,
  Brain,
  Crosshair,
  Eye,
  Gauge,
  Loader2,
  ScaleIcon,
  ShieldAlert,
  Target,
} from "lucide-react"
import {
  parseDossier,
  type DossierSectionId,
} from "@/lib/harvey/dossier-parser"

interface Props {
  raw: string
  isStreaming: boolean
  error: string | null
  judge: string
}

const ICONS: Record<DossierSectionId, typeof Brain> = {
  status: Target,
  dna: Brain,
  ritmo: Gauge,
  rigor: ScaleIcon,
  manias: Eye,
  academico: BookOpen,
  recomendacao: Crosshair,
}

const ACCENT: Record<DossierSectionId, string> = {
  status: "text-foreground border-foreground/25 bg-foreground/[0.04]",
  dna: "text-foreground border-border/80 bg-background/40",
  ritmo: "text-foreground border-border/80 bg-background/40",
  rigor: "text-destructive-foreground border-destructive/30 bg-destructive/5",
  manias: "text-foreground border-border/80 bg-background/40",
  academico: "text-foreground border-border/80 bg-background/40",
  recomendacao: "text-foreground border-foreground/25 bg-foreground/[0.04]",
}

export function CombatDashboard({ raw, isStreaming, error, judge }: Props) {
  const sections = useMemo(() => parseDossier(raw), [raw])

  if (error) {
    return (
      <div className="flex items-start gap-3 rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive-foreground" />
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[0.2em] text-destructive-foreground">
            Falha na análise
          </p>
          <p className="text-pretty text-[12px] leading-relaxed text-muted-foreground">
            {error}
          </p>
        </div>
      </div>
    )
  }

  if (!raw && !isStreaming) {
    return null
  }

  if (sections.length === 0) {
    return (
      <div className="flex items-center gap-3 rounded-md border border-border/60 bg-secondary/30 px-4 py-3">
        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-foreground/70" />
        <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
          Sintetizando inteligência tática sobre {judge || "o magistrado"}…
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="flex h-9 w-9 items-center justify-center rounded-full border border-foreground/25 bg-foreground/[0.06] text-foreground"
          >
            <ShieldAlert className="h-4 w-4" />
          </span>
          <div>
            <p className="font-serif text-base text-foreground">
              Dashboard de Combate
            </p>
            <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Inteligência tática · {judge}
            </p>
          </div>
        </div>
        {isStreaming ? (
          <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.22em] text-foreground">
            <Loader2 className="h-3 w-3 animate-spin" />
            Compilando
          </span>
        ) : (
          <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            {sections.length} de 7 seções
          </span>
        )}
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        {sections.map((s) => {
          const Icon = ICONS[s.id]
          const accent = ACCENT[s.id]
          const fullSpan = s.id === "status" || s.id === "recomendacao"
          return (
            <article
              key={s.id}
              className={
                "flex min-w-0 flex-col gap-2 rounded-md border px-4 py-3 " +
                accent +
                (fullSpan ? " lg:col-span-2" : "")
              }
            >
              <div className="flex items-center gap-2">
                <Icon className="h-3.5 w-3.5" />
                <span className="text-[10px] uppercase tracking-[0.22em]">
                  {s.label}
                </span>
              </div>
              <pre className="whitespace-pre-wrap break-words font-sans text-[12px] leading-relaxed text-foreground">
                {s.content || (isStreaming ? "…" : "evidência insuficiente")}
              </pre>
            </article>
          )
        })}
      </div>
    </div>
  )
}
