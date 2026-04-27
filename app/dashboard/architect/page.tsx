"use client"

import { useState } from "react"
import { LayoutTemplate, Loader2, Play, RotateCcw, Square } from "lucide-react"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import { PageHeader } from "@/components/dashboard/page-header"
import { ToolOutput } from "@/components/dashboard/tool-output"
import { useTextStream } from "@/hooks/use-text-stream"

const tones = [
  "Sóbrio e premium",
  "Combativo e direto",
  "Acadêmico e técnico",
  "Próximo e humanizado",
]

export default function ArchitectPage() {
  const [firmName, setFirmName] = useState("")
  const [areas, setAreas] = useState("")
  const [tone, setTone] = useState(tones[0])
  const [audience, setAudience] = useState("")
  const [edge, setEdge] = useState("")

  const { output, isStreaming, error, run, stop, reset } = useTextStream()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    run({
      endpoint: "/api/architect",
      body: { firmName, areas, tone, audience, edge },
    })
  }

  function handleReset() {
    stop()
    reset()
    setFirmName("")
    setAreas("")
    setAudience("")
    setEdge("")
  }

  return (
    <>
      <DashboardTopbar subtitle="Módulo VI · Architect" />
      <PageHeader
        index="VI"
        eyebrow="Architect"
        title={
          <>
            Sites institucionais de{" "}
            <span className="gold-text italic">elite jurídica</span>.
          </>
        }
        description="Informe a marca da banca, áreas e diferencial. O Architect entrega tagline, hero, sobre, áreas, pilares, prova social, CTA e SEO em segundos."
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
              <LayoutTemplate className="h-4 w-4" />
            </span>
            <div>
              <p className="font-serif text-base text-foreground">Geração de site</p>
              <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Copy completa pronta para implementação
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Nome do escritório
            </label>
            <input
              type="text"
              value={firmName}
              onChange={(e) => setFirmName(e.target.value)}
              placeholder="Ex.: Goodman & Associados Advocacia"
              className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-gold/50"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Áreas de atuação
            </label>
            <input
              type="text"
              value={areas}
              onChange={(e) => setAreas(e.target.value)}
              placeholder="Ex.: Empresarial, Tributário, Trabalhista"
              className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-gold/50"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Tom de voz
            </label>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground outline-none transition-colors focus:border-gold/50"
            >
              {tones.map((t) => (
                <option key={t} value={t} className="bg-background">
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Público-alvo
            </label>
            <input
              type="text"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              placeholder="Ex.: C-level de empresas mid-market"
              className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-gold/50"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Diferencial / posicionamento
            </label>
            <textarea
              value={edge}
              onChange={(e) => setEdge(e.target.value)}
              rows={4}
              placeholder="Ex.: Banca que combina litígio agressivo com consultivo preventivo orientado a dados..."
              className="resize-none rounded-md border border-border/80 bg-background/60 px-3 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-gold/50"
            />
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={isStreaming || !firmName}
              className="gold-button inline-flex h-10 items-center gap-2 rounded-md px-4 text-xs font-medium tracking-wide text-black disabled:opacity-60"
            >
              {isStreaming ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Construindo…
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Gerar site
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
            emptyTitle="A prancheta aguarda."
            emptyDescription="Informe a marca e o posicionamento para que o Architect projete o site da sua banca."
            filename="architect-site.txt"
          />
        </div>
      </div>
    </>
  )
}
