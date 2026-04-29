"use client"

import { ChevronDown, ChevronRight, ExternalLink, Loader2, CheckCircle2, Circle, AlertTriangle } from "lucide-react"
import { useState } from "react"
import {
  HARVEY_DIMENSIONS,
  type HarveyDimensionId,
  type HarveyHit,
} from "@/lib/harvey/types"

type StageStatus = "idle" | "running" | "done"

export interface PipelineState {
  /** ID da dimensão atualmente em execução, ou null se nada rodando. */
  active: HarveyDimensionId | null
  /** Hits agrupados por dimensão. */
  findings: Record<HarveyDimensionId, HarveyHit[]>
  /** Dimensões já concluídas (em ordem cronológica). */
  done: HarveyDimensionId[]
  /** Avisos não-fatais. */
  warnings: string[]
}

export const EMPTY_PIPELINE_STATE: PipelineState = {
  active: null,
  findings: {
    dna: [],
    metricas: [],
    reforma: [],
    manias: [],
    academico: [],
  },
  done: [],
  warnings: [],
}

interface Props {
  state: PipelineState
  isRunning: boolean
  /** True após o pipeline ter rodado pelo menos uma vez. */
  hasResult: boolean
}

export function ResearchPipeline({ state, isRunning, hasResult }: Props) {
  const totalHits = Object.values(state.findings).reduce(
    (acc, arr) => acc + arr.length,
    0,
  )

  return (
    <section
      aria-label="Pipeline de pesquisa profunda"
      className="glass-card rounded-2xl p-5"
    >
      {/* Cabeçalho */}
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b border-border/60 pb-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            Pipeline de inteligência
          </p>
          <h3 className="font-serif text-lg tracking-tight text-foreground">
            Pesquisa profunda do magistrado
          </h3>
        </div>

        <div className="flex items-center gap-3 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 text-foreground">
            <span className="font-serif text-base text-foreground">{totalHits}</span>
            evidências
          </span>
          <span className="text-muted-foreground/60">·</span>
          <span>
            {state.done.length}/{HARVEY_DIMENSIONS.length} dimensões
          </span>
          {isRunning ? (
            <>
              <span className="text-muted-foreground/60">·</span>
              <span className="inline-flex items-center gap-1.5 text-foreground">
                <Loader2 className="h-3 w-3 animate-spin" />
                executando
              </span>
            </>
          ) : null}
        </div>
      </header>

      {/* Lista de etapas */}
      <ol className="mt-4 flex flex-col">
        {HARVEY_DIMENSIONS.map((dim, i) => {
          const status: StageStatus = state.done.includes(dim.id)
            ? "done"
            : state.active === dim.id
              ? "running"
              : "idle"
          const hits = state.findings[dim.id]
          return (
            <StageRow
              key={dim.id}
              index={i + 1}
              dimensionId={dim.id}
              label={dim.label}
              title={dim.title}
              subtitle={dim.subtitle}
              sources={dim.sources}
              hits={hits}
              status={status}
              isLast={i === HARVEY_DIMENSIONS.length - 1}
            />
          )
        })}
      </ol>

      {/* Avisos */}
      {state.warnings.length > 0 ? (
        <div className="mt-4 rounded-lg border border-amber-400/40 bg-amber-400/10 p-3">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
            <div className="flex flex-col gap-1">
              {state.warnings.map((w, i) => (
                <p key={i} className="text-[11px] leading-relaxed text-amber-200">
                  {w}
                </p>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* Estado vazio */}
      {!isRunning && !hasResult ? (
        <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
          Informe a peça e o magistrado e clique em <span className="text-foreground">Iniciar Harvey</span> para iniciar a mineração.
          A pesquisa toca cinco dimensões em sequência: DNA, métricas, reforma, manias e produção acadêmica.
        </p>
      ) : null}
    </section>
  )
}

/* ============================== StageRow ============================== */

interface StageRowProps {
  index: number
  dimensionId: HarveyDimensionId
  label: string
  title: string
  subtitle: string
  sources: string[]
  hits: HarveyHit[]
  status: StageStatus
  isLast: boolean
}

function StageRow({
  index,
  label,
  title,
  subtitle,
  sources,
  hits,
  status,
  isLast,
}: StageRowProps) {
  const [open, setOpen] = useState(false)
  const hasHits = hits.length > 0

  return (
    <li className="relative grid grid-cols-[24px_1fr] gap-x-3 py-3 sm:grid-cols-[28px_1fr] sm:gap-x-4">
      {/* Coluna do indicador (timeline) */}
      <div className="flex flex-col items-center">
        <StageIcon status={status} />
        {!isLast ? (
          <span
            aria-hidden
            className={
              "mt-1 w-px flex-1 " +
              (status === "done"
                ? "bg-foreground/35"
                : status === "running"
                  ? "bg-foreground/20"
                  : "bg-border/60")
            }
          />
        ) : null}
      </div>

      {/* Conteúdo */}
      <div className="min-w-0 flex flex-col gap-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <div className="flex min-w-0 items-baseline gap-2">
            <span className="font-serif text-[10px] italic tracking-[0.32em] text-muted-foreground">
              {String(index).padStart(2, "0")}
            </span>
            <h4
              className={
                "truncate font-serif text-sm tracking-tight " +
                (status === "idle" ? "text-muted-foreground" : "text-foreground")
              }
            >
              {title}
            </h4>
          </div>

          <span
            className={
              "shrink-0 text-[10px] uppercase tracking-[0.22em] " +
              (status === "done"
                ? "text-foreground"
                : status === "running"
                  ? "text-foreground"
                  : "text-muted-foreground/60")
            }
          >
            {status === "done"
              ? `${hits.length} hit${hits.length === 1 ? "" : "s"}`
              : status === "running"
                ? "minerando…"
                : "aguardando"}
          </span>
        </div>

        <p className="text-pretty text-[11px] leading-relaxed text-muted-foreground">
          {subtitle}
        </p>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] uppercase tracking-[0.18em] text-muted-foreground/70">
          <span className="text-muted-foreground/60">{label}</span>
          <span className="text-muted-foreground/40">·</span>
          {sources.map((s, i) => (
            <span key={s}>
              {s}
              {i < sources.length - 1 ? <span className="ml-2 text-muted-foreground/40">·</span> : null}
            </span>
          ))}
        </div>

        {/* Toggle de hits */}
        {hasHits ? (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="mt-1 inline-flex w-fit items-center gap-1 text-[10px] uppercase tracking-[0.22em] text-foreground/70 transition-opacity hover:opacity-80"
          >
            {open ? (
              <ChevronDown className="h-3 w-3" />
            ) : (
              <ChevronRight className="h-3 w-3" />
            )}
            {open ? "Ocultar evidências" : "Ver evidências"}
          </button>
        ) : null}

        {open && hasHits ? (
          <ul className="mt-2 flex flex-col gap-2 rounded-md border border-border/60 bg-background/40 p-3">
            {hits.slice(0, 8).map((h) => (
              <li key={h.link} className="flex flex-col gap-0.5">
                <a
                  href={h.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex min-w-0 items-center gap-1.5 text-[11px] leading-snug text-foreground transition-colors hover:underline"
                >
                  <span className="truncate font-medium">{h.title}</span>
                  <ExternalLink className="h-3 w-3 shrink-0 opacity-60 transition-opacity group-hover:opacity-100" />
                </a>
                <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground/70">
                  {h.source}
                </p>
                {h.snippet ? (
                  <p className="text-pretty text-[11px] leading-relaxed text-muted-foreground">
                    {h.snippet}
                  </p>
                ) : null}
              </li>
            ))}
            {hits.length > 8 ? (
              <li className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground/70">
                + {hits.length - 8} evidências adicionais incorporadas ao dossiê
              </li>
            ) : null}
          </ul>
        ) : null}
      </div>
    </li>
  )
}

function StageIcon({ status }: { status: StageStatus }) {
  if (status === "done") {
    return (
      <span
        aria-hidden
        className="flex h-6 w-6 items-center justify-center rounded-full border border-foreground/40 bg-foreground/[0.08] text-foreground"
      >
        <CheckCircle2 className="h-3.5 w-3.5" />
      </span>
    )
  }
  if (status === "running") {
    return (
      <span
        aria-hidden
        className="flex h-6 w-6 items-center justify-center rounded-full border border-foreground/30 bg-foreground/[0.06] text-foreground"
      >
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      </span>
    )
  }
  return (
    <span
      aria-hidden
      className="flex h-6 w-6 items-center justify-center rounded-full border border-border/60 text-muted-foreground/60"
    >
      <Circle className="h-3 w-3" />
    </span>
  )
}
