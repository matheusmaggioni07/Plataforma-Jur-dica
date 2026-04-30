"use client"

import { Check } from "lucide-react"

export type RossStepId =
  | "catalog"
  | "form"
  | "tribunals"
  | "questions"
  | "outline"
  | "output"

export interface RossStepDef {
  id: RossStepId
  label: string
  /** Rótulo curto exibido em mobile. */
  short: string
}

export const ROSS_STEPS: RossStepDef[] = [
  { id: "catalog", label: "Catálogo de peças", short: "Catálogo" },
  { id: "form", label: "Configuração do caso", short: "Caso" },
  { id: "tribunals", label: "Tribunais para jurisprudência", short: "Tribunais" },
  { id: "questions", label: "Perguntas personalizadas", short: "Perguntas" },
  { id: "outline", label: "Estrutura editável", short: "Estrutura" },
  { id: "output", label: "Peça gerada", short: "Peça" },
]

interface Props {
  currentId: RossStepId
  onJumpTo?: (id: RossStepId) => void
  /** Etapas que já foram concluídas e podem ser revisitadas. */
  reachable: RossStepId[]
}

export function WizardStepper({ currentId, onJumpTo, reachable }: Props) {
  const currentIndex = ROSS_STEPS.findIndex((s) => s.id === currentId)

  return (
    <nav
      aria-label="Progresso do Ross"
      className="glass-card flex w-full flex-wrap items-center gap-2 rounded-2xl p-3 sm:gap-1.5 sm:p-2"
    >
      {ROSS_STEPS.map((step, idx) => {
        const isCurrent = step.id === currentId
        const isDone = idx < currentIndex
        const isReachable = reachable.includes(step.id)
        const clickable = onJumpTo && (isDone || isReachable) && !isCurrent

        return (
          <div
            key={step.id}
            className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2"
          >
            <button
              type="button"
              disabled={!clickable}
              onClick={() => clickable && onJumpTo?.(step.id)}
              className={[
                "group flex min-w-0 flex-1 items-center gap-2 rounded-md px-2.5 py-1.5 text-left transition-colors sm:gap-2.5",
                isCurrent
                  ? "bg-foreground/[0.06] text-foreground"
                  : isDone
                    ? "text-foreground/85 hover:bg-foreground/[0.04]"
                    : "text-muted-foreground/65",
                clickable
                  ? "cursor-pointer hover:text-foreground"
                  : "cursor-default",
              ].join(" ")}
              aria-current={isCurrent ? "step" : undefined}
            >
              <span
                aria-hidden
                className={[
                  "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] tracking-tighter",
                  isCurrent
                    ? "border-foreground bg-foreground text-background"
                    : isDone
                      ? "border-foreground/40 bg-foreground/10 text-foreground"
                      : "border-border bg-secondary text-muted-foreground",
                ].join(" ")}
              >
                {isDone ? <Check className="h-3 w-3" /> : idx + 1}
              </span>
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="truncate text-[11px] uppercase tracking-[0.16em] sm:text-[10px] sm:tracking-[0.18em]">
                  <span className="hidden sm:inline">{step.label}</span>
                  <span className="sm:hidden">{step.short}</span>
                </span>
              </span>
            </button>
            {idx < ROSS_STEPS.length - 1 ? (
              <span
                aria-hidden
                className={[
                  "hidden h-px w-4 sm:block",
                  isDone ? "bg-foreground/40" : "bg-border",
                ].join(" ")}
              />
            ) : null}
          </div>
        )
      })}
    </nav>
  )
}
