"use client"

import { useState } from "react"
import { FileSearch, Loader2, Play, RotateCcw, Square } from "lucide-react"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import { PageHeader } from "@/components/dashboard/page-header"
import { ToolOutput } from "@/components/dashboard/tool-output"
import { useTextStream } from "@/hooks/use-text-stream"

const kinds = [
  "Pessoa jurídica",
  "Pessoa física",
  "Escritório de advocacia",
  "Servidor público",
]

export default function DossiePage() {
  const [target, setTarget] = useState("")
  const [kind, setKind] = useState(kinds[0])
  const [context, setContext] = useState("")

  const { output, isStreaming, error, run, stop, reset } = useTextStream()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    run({ endpoint: "/api/dossie", body: { target, kind, context } })
  }

  function handleReset() {
    stop()
    reset()
    setTarget("")
    setContext("")
  }

  return (
    <>
      <DashboardTopbar subtitle="Módulo V · Dossiê Total" />
      <PageHeader
        index="V"
        eyebrow="Dossiê total"
        title={
          <>
            Inteligência completa{" "}
            <span className="gold-text italic">sobre a contraparte</span>.
          </>
        }
        description="Forneça nome ou razão social. O Dossiê Total mapeia perfil patrimonial, vínculos, histórico processual, riscos reputacionais e pontos de alavancagem."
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
              <FileSearch className="h-4 w-4" />
            </span>
            <div>
              <p className="font-serif text-base text-foreground">Inteligência forense</p>
              <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Mapeamento patrimonial e processual
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Tipo de alvo
            </label>
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value)}
              className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground outline-none transition-colors focus:border-gold/50"
            >
              {kinds.map((k) => (
                <option key={k} value={k} className="bg-background">
                  {k}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Nome ou razão social
            </label>
            <input
              type="text"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="Ex.: Construtora Verdana Ltda."
              className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-gold/50"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Contexto / objetivo da diligência
            </label>
            <textarea
              value={context}
              onChange={(e) => setContext(e.target.value)}
              rows={5}
              placeholder="Ex.: Prepará-lo para audiência de instrução em ação de cobrança..."
              className="resize-none rounded-md border border-border/80 bg-background/60 px-3 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-gold/50"
            />
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={isStreaming || !target}
              className="gold-button inline-flex h-10 items-center gap-2 rounded-md px-4 text-xs font-medium tracking-wide text-black disabled:opacity-60"
            >
              {isStreaming ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Investigando…
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Gerar dossiê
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
            emptyTitle="O alvo aguarda."
            emptyDescription="Informe a parte adversa para iniciar o levantamento de inteligência."
            filename="dossie.txt"
          />
        </div>
      </div>
    </>
  )
}
