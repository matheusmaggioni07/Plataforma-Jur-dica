"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Brain,
  CheckCircle2,
  Inbox,
  Loader2,
  RotateCcw,
  Sparkles,
  Square,
  ArrowRight,
} from "lucide-react"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import { PageHeader } from "@/components/dashboard/page-header"
import { ToolOutput } from "@/components/dashboard/tool-output"
import { ResearchPipeline } from "@/components/harvey/research-pipeline"
import { CombatDashboard } from "@/components/harvey/combat-dashboard"
import { useHarveyResearch } from "@/hooks/use-harvey-research"
import type { HarveyResearchResult } from "@/lib/harvey/types"

type Phase = "idle" | "researching" | "synthesizing" | "done" | "error"

interface Handoff {
  peca: string
  pecaLabel: string
  pecaId: string
  stamp: number
}

export default function HarveyPage() {
  const router = useRouter()

  /* --------------------------- Form state --------------------------- */
  const [pecaBase, setPecaBase] = useState("")
  const [pecaLabel, setPecaLabel] = useState("")
  const [judge, setJudge] = useState("")
  const [court, setCourt] = useState("")
  const [matter, setMatter] = useState("")
  const [observations, setObservations] = useState("")
  const [handoffLoaded, setHandoffLoaded] = useState(false)

  /* -------------------------- Synthesis state ----------------------- */
  const research = useHarveyResearch()
  const [phase, setPhase] = useState<Phase>("idle")
  const [pecaRefinada, setPecaRefinada] = useState("")
  const [pecaError, setPecaError] = useState<string | null>(null)
  const [pecaStreaming, setPecaStreaming] = useState(false)
  const [dossier, setDossier] = useState("")
  const [dossierError, setDossierError] = useState<string | null>(null)
  const [dossierStreaming, setDossierStreaming] = useState(false)

  const refineAbort = useRef<AbortController | null>(null)
  const dossierAbort = useRef<AbortController | null>(null)

  /* -------------------------- Handoff Ross → Harvey ----------------- */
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

  /* -------------------------- Cleanup on unmount -------------------- */
  useEffect(() => {
    return () => {
      refineAbort.current?.abort()
      dossierAbort.current?.abort()
    }
  }, [])

  /* -------------------------- Helpers ------------------------------- */
  const requiredMissing = !pecaBase.trim() || !judge.trim()
  const isRunning = phase === "researching" || phase === "synthesizing"

  function resetSynthesis() {
    setPecaRefinada("")
    setPecaError(null)
    setPecaStreaming(false)
    setDossier("")
    setDossierError(null)
    setDossierStreaming(false)
  }

  function handleStop() {
    refineAbort.current?.abort()
    dossierAbort.current?.abort()
    refineAbort.current = null
    dossierAbort.current = null
    research.stop()
    setPecaStreaming(false)
    setDossierStreaming(false)
    setPhase("idle")
  }

  function handleReset() {
    handleStop()
    research.reset()
    resetSynthesis()
    setPhase("idle")
  }

  /* -------------------------- Submit -------------------------------- */
  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (requiredMissing || isRunning) return

    research.reset()
    resetSynthesis()
    setPhase("researching")

    research.run({
      judge: judge.trim(),
      court: court.trim() || undefined,
      matter: matter.trim() || undefined,
    })
  }

  /* -- Quando research termina e produz result, dispara síntese paralela -- */
  useEffect(() => {
    if (phase !== "researching") return
    if (!research.hasResult || !research.result) return

    setPhase("synthesizing")
    void Promise.allSettled([
      runDossier(research.result),
      runRefine(research.result),
    ]).then(() => {
      setPhase((p) => (p === "synthesizing" ? "done" : p))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [research.hasResult, research.result])

  /* -- Erro durante pesquisa -- */
  useEffect(() => {
    if (research.error && phase === "researching") {
      setPhase("error")
    }
  }, [research.error, phase])

  /* -------------------------- Dossiê stream ------------------------- */
  async function runDossier(researchData: HarveyResearchResult) {
    const ctrl = new AbortController()
    dossierAbort.current = ctrl
    setDossier("")
    setDossierError(null)
    setDossierStreaming(true)

    try {
      const res = await fetch("/api/harvey/dossier", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          judge: researchData.judge,
          court: researchData.court,
          matter: researchData.matter,
          findings: researchData.findings,
          available: researchData.available,
        }),
        signal: ctrl.signal,
      })

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => null)
        throw new Error(
          data?.error || "Falha ao montar Dashboard de Combate.",
        )
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let acc = ""
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        acc += decoder.decode(value, { stream: true })
        setDossier(acc)
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return
      setDossierError(
        err instanceof Error
          ? err.message
          : "Erro inesperado no dashboard.",
      )
    } finally {
      setDossierStreaming(false)
    }
  }

  /* -------------------------- Peça refinada stream ------------------ */
  async function runRefine(researchData: HarveyResearchResult) {
    const ctrl = new AbortController()
    refineAbort.current = ctrl
    setPecaRefinada("")
    setPecaError(null)
    setPecaStreaming(true)

    try {
      const res = await fetch("/api/julgador", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pecaBase,
          pecaLabel: pecaLabel || "Peça processual",
          judge: judge.trim(),
          court: court.trim(),
          matter: matter.trim(),
          observations,
          research: researchData,
        }),
        signal: ctrl.signal,
      })

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => null)
        throw new Error(
          data?.error ||
            "O Harvey está com sobrecarga momentânea. Aguarde alguns segundos e tente novamente.",
        )
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let acc = ""
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        acc += decoder.decode(value, { stream: true })
        setPecaRefinada(acc)
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return
      setPecaError(
        err instanceof Error
          ? err.message
          : "Erro inesperado no refino da peça.",
      )
    } finally {
      setPecaStreaming(false)
    }
  }

  /* -------------------------- Handoff Harvey → Closer --------------- */
  function backToCloser() {
    if (!pecaRefinada.trim()) return
    try {
      sessionStorage.setItem(
        "bca:closer:peca-refinada",
        JSON.stringify({
          peca: pecaRefinada,
          pecaLabel: pecaLabel || "Peça refinada",
          stamp: Date.now(),
        }),
      )
    } catch {
      /* ignore */
    }
    router.push("/dashboard/closer")
  }

  /* -------------------------- Render -------------------------------- */
  const ctaLabel =
    phase === "researching"
      ? "Mineração ativa…"
      : phase === "synthesizing"
        ? "Compilando combate…"
        : "Iniciar Harvey"

  const totalRefineError = pecaError || research.error
  const shouldShowSynthesis =
    phase === "synthesizing" || phase === "done" || !!pecaRefinada || !!dossier

  return (
    <>
      <DashboardTopbar subtitle="Módulo II · Harvey — Calibrador jurimétrico" />
      <PageHeader
        index="II"
        eyebrow="Harvey"
        title={
          <>
            A peça do Ross,{" "}
            <span className="font-serif italic text-foreground">vestida para quem vai julgar</span>.
          </>
        }
        description="Harvey faz pesquisa profunda no rastro documental do magistrado — Lattes, ConJur, Migalhas, JOTA, JusBrasil, Escavador, sites oficiais de tribunais e DataJud do CNJ — e refina a peça à luz dos achados. Você acompanha cada uma das cinco dimensões investigadas em tempo real e recebe Dashboard de Combate, peça refinada e veredito tático."
      />

      <div className="flex flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Linha superior: form (esq) + pipeline (dir) */}
        <div className="grid gap-5 lg:grid-cols-5">
          <form
            onSubmit={handleSubmit}
            className="glass-card flex flex-col gap-5 rounded-2xl p-5 sm:p-6 lg:col-span-2"
          >
            <div className="flex items-center gap-3 border-b border-border/60 pb-4">
              <span
                aria-hidden
                className="flex h-9 w-9 items-center justify-center rounded-full border border-foreground/25 bg-foreground/[0.06] text-foreground"
              >
                <Brain className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="font-serif text-base text-foreground">
                  Calibração jurimétrica
                </p>
                <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                  Pesquisa profunda · refino · veredito
                </p>
              </div>
            </div>

            <Field
              id="pecaBase"
              label="Peça base"
              required
              hint={
                handoffLoaded ? (
                  <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-foreground">
                    <CheckCircle2 className="h-3 w-3" />
                    Importada do Ross
                    {pecaLabel ? ` · ${pecaLabel}` : ""}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-muted-foreground/70">
                    <Inbox className="h-3 w-3" /> Cole ou gere no Ross
                  </span>
                )
              }
            >
              <textarea
                id="pecaBase"
                value={pecaBase}
                onChange={(e) => setPecaBase(e.target.value)}
                rows={9}
                placeholder={
                  "Cole aqui a peça processual a ser refinada, ou gere uma no Ross e clique em \u201CIniciar Harvey\u201D."
                }
                className="resize-y rounded-md border border-border/80 bg-background/60 px-3 py-2.5 text-[12px] leading-relaxed text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-foreground/40"
              />
            </Field>

            <Field id="judge" label="Magistrado(a)" required>
              <input
                id="judge"
                type="text"
                value={judge}
                onChange={(e) => setJudge(e.target.value)}
                placeholder="Ex.: Juiz Marcos Vinícius / Min. Nancy Andrighi"
                className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-foreground/40"
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="court" label="Tribunal / Vara" optional>
                <input
                  id="court"
                  type="text"
                  value={court}
                  onChange={(e) => setCourt(e.target.value)}
                  placeholder="TJSP — 4ª Vara Cível"
                  className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-foreground/40"
                />
              </Field>

              <Field id="matter" label="Matéria" optional>
                <input
                  id="matter"
                  type="text"
                  value={matter}
                  onChange={(e) => setMatter(e.target.value)}
                  placeholder="Direito do Consumidor"
                  className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-foreground/40"
                />
              </Field>
            </div>

            <Field
              id="observations"
              label="Diretrizes adicionais ao Harvey"
              optional
            >
              <textarea
                id="observations"
                value={observations}
                onChange={(e) => setObservations(e.target.value)}
                rows={3}
                placeholder="Ex.: ênfase em proteção de incapaz; cite Súmula X se cabível."
                className="resize-none rounded-md border border-border/80 bg-background/60 px-3 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-foreground/40"
              />
            </Field>

            <div className="mt-1 flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={isRunning || requiredMissing}
                className="dark-button inline-flex h-10 items-center gap-2 rounded-md px-4 text-xs font-medium tracking-wide disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isRunning ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {ctaLabel}
              </button>
              {isRunning ? (
                <button
                  type="button"
                  onClick={handleStop}
                  className="inline-flex h-10 items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-4 text-xs uppercase tracking-[0.18em] text-destructive-foreground transition-colors hover:border-destructive/60"
                >
                  <Square className="h-3 w-3" /> Parar
                </button>
              ) : null}
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex h-10 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-4 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
              >
                <RotateCcw className="h-3 w-3" /> Limpar
              </button>
            </div>

            {requiredMissing && phase === "idle" ? (
              <p className="-mt-1 text-[11px] text-muted-foreground/80">
                Cole a peça base e informe o magistrado para liberar o combate.
              </p>
            ) : null}

            {research.error && phase === "error" ? (
              <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-[11px] leading-relaxed text-destructive-foreground">
                {research.error}
              </p>
            ) : null}
          </form>

          <div className="lg:col-span-3">
            <ResearchPipeline
              state={research.state}
              isRunning={research.isRunning}
              hasResult={research.hasResult}
            />
          </div>
        </div>

        {/* Linha do meio: Dashboard de Combate */}
        {shouldShowSynthesis ? (
          <section className="glass-card rounded-2xl p-5 sm:p-6">
            <CombatDashboard
              raw={dossier}
              isStreaming={dossierStreaming}
              error={dossierError}
              judge={judge.trim()}
            />
          </section>
        ) : null}

        {/* Linha inferior: Peça refinada */}
        {shouldShowSynthesis ? (
          <div className="flex flex-col gap-3">
            <ToolOutput
              output={pecaRefinada}
              isStreaming={pecaStreaming}
              error={totalRefineError}
              emptyTitle="Refinando peça…"
              emptyDescription="A peça é reescrita à luz das evidências do dossiê. Aguarde a inferência terminar."
              filename={`harvey-${slugify(judge.trim() || "peca")}`}
              documentTitle={`Peça calibrada — ${judge.trim() || "magistrado"}`}
            />

            {pecaRefinada.trim() && !pecaStreaming ? (
              <div className="glass-card flex flex-col items-start gap-3 rounded-2xl border border-foreground/15 bg-foreground/[0.03] p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-col gap-1">
                  <span className="text-[10px] uppercase tracking-[0.22em] text-foreground/60">
                    Peça calibrada
                  </span>
                  <p className="text-sm text-foreground">
                    Pronta para protocolar — quer revisar no Closer?
                  </p>
                  <p className="text-[12px] leading-relaxed text-muted-foreground">
                    O Closer permite checar OAB, datas, valor da causa e gerar
                    PDF protocolável.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={backToCloser}
                  className="dark-button inline-flex h-10 shrink-0 items-center gap-2 rounded-md px-4 text-xs font-medium tracking-wide"
                >
                  Levar ao Closer
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </>
  )
}

/* ============================ Field helper ============================ */

function Field({
  id,
  label,
  required,
  optional,
  hint,
  children,
}: {
  id: string
  label: string
  required?: boolean
  optional?: boolean
  hint?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <label
          htmlFor={id}
          className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground"
        >
          {label}
          {required ? (
            <span className="ml-1 text-destructive-foreground">*</span>
          ) : null}
          {optional ? (
            <span className="ml-2 text-[10px] uppercase tracking-[0.18em] text-muted-foreground/60">
              opcional
            </span>
          ) : null}
        </label>
        {hint}
      </div>
      {children}
    </div>
  )
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
}
