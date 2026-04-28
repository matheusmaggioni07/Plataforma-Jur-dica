"use client"

import { useEffect, useState } from "react"
import {
  Brain,
  Loader2,
  RotateCcw,
  Square,
  Sparkles,
  Inbox,
  CheckCircle2,
} from "lucide-react"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import { PageHeader } from "@/components/dashboard/page-header"
import { ToolOutput } from "@/components/dashboard/tool-output"
import { useTextStream } from "@/hooks/use-text-stream"

type Handoff = {
  peca: string
  pecaLabel: string
  pecaId: string
  stamp: number
}

export default function HarveyPage() {
  const [pecaBase, setPecaBase] = useState("")
  const [pecaLabel, setPecaLabel] = useState("")
  const [judge, setJudge] = useState("")
  const [court, setCourt] = useState("")
  const [matter, setMatter] = useState("")
  const [observations, setObservations] = useState("")
  const [handoffLoaded, setHandoffLoaded] = useState(false)

  const { output, isStreaming, error, run, stop, reset } = useTextStream()

  // Handoff Ross → Harvey
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("bca:harvey:handoff")
      if (!raw) return
      const data = JSON.parse(raw) as Handoff
      if (data?.peca) {
        setPecaBase(data.peca)
        setPecaLabel(data.pecaLabel || "")
        setHandoffLoaded(true)
        sessionStorage.removeItem("bca:harvey:handoff")
      }
    } catch {
      /* ignore */
    }
  }, [])

  const requiredMissing = !pecaBase.trim() || !judge.trim()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (requiredMissing) return
    run({
      endpoint: "/api/julgador",
      body: {
        pecaBase,
        pecaLabel: pecaLabel || "Peça processual",
        judge,
        court,
        matter,
        observations,
      },
    })
  }

  function handleReset() {
    stop()
    reset()
    setPecaBase("")
    setPecaLabel("")
    setJudge("")
    setCourt("")
    setMatter("")
    setObservations("")
    setHandoffLoaded(false)
  }

  return (
    <>
      <DashboardTopbar subtitle="Módulo II · Harvey — Calibrador jurimétrico" />
      <PageHeader
        index="II"
        eyebrow="Harvey"
        title={
          <>
            A peça do Ross,{" "}
            <span className="gold-text italic">vestida para quem vai julgar</span>.
          </>
        }
        description="Harvey é a unidade de jurimetria. Ele lê o DNA decisório do magistrado — DataJud do CNJ, raspagem em portais de tribunais, doutrina de estimação, súmulas mais citadas, manias processuais, termômetro de rigor (taxa de reforma em STJ/STF) e, quando há, produção acadêmica do próprio juiz — e refina a peça que o Ross escreveu para falar exatamente a língua daquele julgador."
      />

      <div className="grid gap-5 px-6 py-8 lg:grid-cols-5 lg:px-8">
        {/* Form */}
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
              <p className="font-serif text-base text-foreground">
                Calibração jurimétrica
              </p>
              <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Refino fino ao perfil do julgador
              </p>
            </div>
          </div>

          {/* Peça base */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="pecaBase"
                className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground"
              >
                Peça base
                <span className="ml-1 text-destructive-foreground">*</span>
              </label>
              {handoffLoaded ? (
                <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-gold">
                  <CheckCircle2 className="h-3 w-3" />
                  Importada do Ross
                  {pecaLabel ? ` · ${pecaLabel}` : ""}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-muted-foreground/70">
                  <Inbox className="h-3 w-3" /> Cole ou gere no Ross
                </span>
              )}
            </div>
            <textarea
              id="pecaBase"
              value={pecaBase}
              onChange={(e) => setPecaBase(e.target.value)}
              rows={10}
              placeholder={
                "Cole aqui a peça processual a ser refinada, ou gere uma no Ross e clique em \u201CRefinar com Harvey\u201D."
              }
              className="resize-y rounded-md border border-border/80 bg-background/60 px-3 py-2.5 text-[12px] leading-relaxed text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-gold/50"
            />
            {pecaLabel ? (
              <p className="text-[11px] leading-relaxed text-muted-foreground/80">
                Tipo identificado: <span className="text-foreground">{pecaLabel}</span>.
              </p>
            ) : null}
          </div>

          {/* Magistrado */}
          <div className="flex flex-col gap-2">
            <label
              htmlFor="judge"
              className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground"
            >
              Magistrado(a)
              <span className="ml-1 text-destructive-foreground">*</span>
            </label>
            <input
              id="judge"
              type="text"
              value={judge}
              onChange={(e) => setJudge(e.target.value)}
              placeholder="Ex.: Juiz Marcos Vinícius / Min. Nancy Andrighi"
              className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-gold/50"
            />
          </div>

          {/* Tribunal */}
          <div className="flex flex-col gap-2">
            <label
              htmlFor="court"
              className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground"
            >
              Tribunal / Vara / Turma
              <span className="ml-2 text-[10px] uppercase tracking-[0.18em] text-muted-foreground/60">
                opcional
              </span>
            </label>
            <input
              id="court"
              type="text"
              value={court}
              onChange={(e) => setCourt(e.target.value)}
              placeholder="Ex.: TJSP — 4ª Vara Cível / STJ — 3ª Turma"
              className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-gold/50"
            />
          </div>

          {/* Matéria */}
          <div className="flex flex-col gap-2">
            <label
              htmlFor="matter"
              className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground"
            >
              Matéria
              <span className="ml-2 text-[10px] uppercase tracking-[0.18em] text-muted-foreground/60">
                opcional
              </span>
            </label>
            <input
              id="matter"
              type="text"
              value={matter}
              onChange={(e) => setMatter(e.target.value)}
              placeholder="Ex.: Direito do Consumidor — revisão contratual"
              className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-gold/50"
            />
          </div>

          {/* Observações */}
          <div className="flex flex-col gap-2">
            <label
              htmlFor="observations"
              className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground"
            >
              Diretrizes adicionais ao Harvey
              <span className="ml-2 text-[10px] uppercase tracking-[0.18em] text-muted-foreground/60">
                opcional
              </span>
            </label>
            <textarea
              id="observations"
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              rows={3}
              placeholder="Ex.: Ênfase em proteção de incapaz; este juiz tem rejeitado teses de mitigação; cite Súmula X se cabível."
              className="resize-none rounded-md border border-border/80 bg-background/60 px-3 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-gold/50"
            />
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={isStreaming || requiredMissing}
              className="gold-button inline-flex h-10 items-center gap-2 rounded-md px-4 text-xs font-medium tracking-wide text-black disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isStreaming ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Refinando…
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Refinar com Harvey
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

          {requiredMissing ? (
            <p className="-mt-1 text-[11px] text-muted-foreground/80">
              Cole a peça base e informe o magistrado para liberar o refino.
            </p>
          ) : null}
        </form>

        <div className="lg:col-span-3">
          <ToolOutput
            output={output}
            isStreaming={isStreaming}
            error={error}
            emptyTitle="Aguardando alvo."
            emptyDescription="Cole a peça do Ross e identifique o julgador. Harvey vai refazer citações, doutrina e tom para que a peça soe escrita pelo próprio juiz."
            filename="harvey-peca-refinada.txt"
          />
        </div>
      </div>
    </>
  )
}
