"use client"

import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react"
import type { RossQuestion } from "@/app/api/ross/questions/route"

interface Props {
  questions: RossQuestion[]
  answers: Record<string, string>
  onChangeAnswers: (next: Record<string, string>) => void
  onRegenerate: () => void
  regenerating: boolean
  onBack: () => void
  onContinue: () => void
}

export function StepQuestions({
  questions,
  answers,
  onChangeAnswers,
  onRegenerate,
  regenerating,
  onBack,
  onContinue,
}: Props) {
  function setAnswer(id: string, value: string) {
    onChangeAnswers({ ...answers, [id]: value })
  }

  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <span className="text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
          Etapa 04 · Perguntas personalizadas
        </span>
        <h2 className="font-serif text-2xl tracking-tight text-foreground sm:text-3xl">
          Ross precisa de mais alguns detalhes.
        </h2>
        <p className="max-w-2xl text-pretty text-sm leading-relaxed text-muted-foreground">
          Estas perguntas foram geradas pelo Ross com base no seu caso
          específico. Todas são opcionais — responda só o que tiver na ponta da
          língua. O que ficar em branco é tratado como placeholder explícito.
        </p>
      </header>

      <div className="flex flex-col gap-3">
        {questions.length === 0 ? (
          <div className="glass-card rounded-2xl p-6 text-sm text-muted-foreground">
            O Ross não conseguiu gerar perguntas adicionais para este caso. Você
            pode prosseguir direto para a estrutura.
          </div>
        ) : (
          questions.map((q, idx) => (
            <div
              key={q.id}
              className="glass-card flex flex-col gap-2.5 rounded-2xl p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden
                    className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border bg-secondary font-mono text-[10px] tracking-tighter text-foreground"
                  >
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <div className="flex flex-col gap-1">
                    <p className="text-sm font-medium leading-snug text-foreground">
                      {q.label}
                    </p>
                    {q.hint ? (
                      <p className="text-[11px] leading-relaxed text-muted-foreground/85">
                        {q.hint}
                      </p>
                    ) : null}
                  </div>
                </div>
                <span className="shrink-0 text-[9px] uppercase tracking-[0.22em] text-muted-foreground/60">
                  Opcional
                </span>
              </div>
              <textarea
                value={answers[q.id] ?? ""}
                onChange={(e) => setAnswer(q.id, e.target.value)}
                placeholder={q.placeholder ?? "Sua resposta…"}
                rows={3}
                className="resize-none rounded-md border border-border/80 bg-background/60 px-3 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-foreground/40"
              />
            </div>
          ))
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-10 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-4 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
          >
            <ArrowLeft className="h-3 w-3" />
            Voltar
          </button>
          <button
            type="button"
            onClick={onRegenerate}
            disabled={regenerating}
            className="inline-flex h-10 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-4 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RotateCcw className={`h-3 w-3 ${regenerating ? "animate-spin" : ""}`} />
            {regenerating ? "Gerando…" : "Regenerar perguntas"}
          </button>
        </div>
        <button
          type="button"
          onClick={onContinue}
          className="dark-button inline-flex h-10 items-center gap-2 rounded-md px-4 text-xs font-medium tracking-wide"
        >
          Montar estrutura
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </section>
  )
}
