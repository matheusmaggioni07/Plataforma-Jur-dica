"use client"

import { useState } from "react"
import { Brain, Loader2, Play, RotateCcw, Square } from "lucide-react"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import { PageHeader } from "@/components/dashboard/page-header"
import { ToolOutput } from "@/components/dashboard/tool-output"
import { useTextStream } from "@/hooks/use-text-stream"

export default function JulgadorPage() {
  const [judge, setJudge] = useState("")
  const [court, setCourt] = useState("")
  const [matter, setMatter] = useState("")
  const [thesis, setThesis] = useState("")

  const { output, isStreaming, error, run, stop, reset } = useTextStream()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    run({
      endpoint: "/api/julgador",
      body: { judge, court, matter, thesis },
    })
  }

  function handleReset() {
    stop()
    reset()
    setJudge("")
    setCourt("")
    setMatter("")
    setThesis("")
  }

  return (
    <>
      <DashboardTopbar subtitle="Módulo II · Mente do Julgador" />
      <PageHeader
        index="II"
        eyebrow="Mente do julgador"
        title={
          <>
            Entre na sala sabendo{" "}
            <span className="gold-text italic">para onde a balança pende</span>.
          </>
        }
        description="Informe o magistrado, a matéria e a tese. Receba um relatório preditivo com score, teses preferidas, teses rejeitadas e estratégia tática."
      />

      <div className="grid gap-5 px-6 py-8 lg:grid-cols-5 lg:px-8">
        <form
          onSubmit={handleSubmit}
          className="glass-card flex flex-col gap-5 rounded-2xl p-6 lg:col-span-2"
        >
          <div className="flex items-center gap-3 border-b border-border/60 pb-4">
            <span
              aria-hidden
              className="flex h-9 w-9 items-center justify-center rounded-full border border-gold/40 bg-gold/10 text-gold"
            >
              <Brain className="h-4 w-4" />
            </span>
            <div>
              <p className="font-serif text-base text-foreground">Análise preditiva</p>
              <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Inferência sobre tendência decisória
              </p>
            </div>
          </div>

          <Field
            label="Magistrado(a)"
            value={judge}
            onChange={setJudge}
            placeholder="Ex.: Min. Nancy Andrighi"
          />

          <Field
            label="Tribunal / Vara / Turma"
            value={court}
            onChange={setCourt}
            placeholder="Ex.: STJ — 3ª Turma"
          />

          <Field
            label="Matéria"
            value={matter}
            onChange={setMatter}
            placeholder="Ex.: Direito do Consumidor — revisão contratual"
          />

          <div className="flex flex-col gap-2">
            <label
              htmlFor="thesis"
              className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground"
            >
              Tese a sustentar
            </label>
            <textarea
              id="thesis"
              value={thesis}
              onChange={(e) => setThesis(e.target.value)}
              rows={5}
              placeholder="Descreva a tese que pretende sustentar perante o magistrado…"
              className="resize-none rounded-md border border-border/80 bg-background/60 px-3 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-gold/50"
            />
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={isStreaming || !judge}
              className="gold-button inline-flex h-10 items-center gap-2 rounded-md px-4 text-xs font-medium tracking-wide text-black disabled:opacity-60"
            >
              {isStreaming ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Analisando…
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Gerar análise
                </>
              )}
            </button>
            {isStreaming ? (
              <button
                type="button"
                onClick={stop}
                className="inline-flex h-10 items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-4 text-xs uppercase tracking-[0.18em] text-destructive-foreground transition-colors hover:border-destructive/60"
              >
                <Square className="h-3 w-3" /> Parar
              </button>
            ) : null}
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex h-10 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-4 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-gold/40 hover:text-foreground"
            >
              <RotateCcw className="h-3 w-3" /> Limpar
            </button>
          </div>
        </form>

        <div className="lg:col-span-3">
          <ToolOutput
            output={output}
            isStreaming={isStreaming}
            error={error}
            emptyTitle="A mente aguarda alvo."
            emptyDescription="Informe o magistrado e a tese. Gere um dossiê estratégico antes de pisar em audiência."
            filename="julgador-analise.txt"
          />
        </div>
      </div>
    </>
  )
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
}) {
  return (
    <div className="flex flex-col gap-2">
      <label className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
        {label}
      </label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-gold/50"
      />
    </div>
  )
}
