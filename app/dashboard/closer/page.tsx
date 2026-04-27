"use client"

import { useState } from "react"
import { Loader2, Play, RotateCcw, Square } from "lucide-react"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import { PageHeader } from "@/components/dashboard/page-header"
import { ToolOutput } from "@/components/dashboard/tool-output"
import { useTextStream } from "@/hooks/use-text-stream"

const pieceTypes = [
  "Petição inicial — Cível",
  "Contestação — Cível",
  "Réplica",
  "Recurso de Apelação",
  "Recurso Especial (STJ)",
  "Recurso Extraordinário (STF)",
  "Embargos de Declaração",
  "Reclamação Trabalhista",
  "Mandado de Segurança",
  "Habeas Corpus",
  "Memoriais",
]

export default function CloserPage() {
  const [pieceType, setPieceType] = useState(pieceTypes[0])
  const [court, setCourt] = useState("")
  const [judge, setJudge] = useState("")
  const [parties, setParties] = useState("")
  const [facts, setFacts] = useState("")
  const [thesis, setThesis] = useState("")

  const { output, isStreaming, error, run, stop, reset } = useTextStream()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    run({
      endpoint: "/api/closer",
      body: { pieceType, court, judge, parties, facts, thesis },
    })
  }

  function handleReset() {
    stop()
    reset()
    setCourt("")
    setJudge("")
    setParties("")
    setFacts("")
    setThesis("")
  }

  return (
    <>
      <DashboardTopbar subtitle="Módulo I · The Closer" />
      <PageHeader
        index="I"
        eyebrow="The Closer"
        title={
          <>
            Peças escritas para{" "}
            <span className="gold-text italic">quem vai julgar</span>.
          </>
        }
        description="Informe o tipo de peça, o magistrado e os fatos. O Closer calibra estilo, citações e estrutura ao perfil do julgador e gera a peça em segundos."
      />

      <div className="grid gap-5 px-6 py-8 lg:grid-cols-5 lg:px-8">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="glass-card flex flex-col gap-5 rounded-2xl p-6 lg:col-span-2"
        >
          <div className="flex flex-col gap-2">
            <label
              htmlFor="pieceType"
              className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground"
            >
              Tipo de peça
            </label>
            <select
              id="pieceType"
              value={pieceType}
              onChange={(e) => setPieceType(e.target.value)}
              className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground outline-none transition-colors focus:border-gold/50"
            >
              {pieceTypes.map((p) => (
                <option key={p} value={p} className="bg-background text-foreground">
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Field
              label="Tribunal / Vara"
              value={court}
              onChange={setCourt}
              placeholder="Ex.: 4ª Vara Cível SP"
            />
            <Field
              label="Magistrado(a)"
              value={judge}
              onChange={setJudge}
              placeholder="Ex.: Dr. Marcos Vinícius"
            />
          </div>

          <Field
            label="Partes"
            value={parties}
            onChange={setParties}
            placeholder="Ex.: João da Silva × Construtora Verdana Ltda."
          />

          <TextareaField
            id="facts"
            label="Fatos"
            value={facts}
            onChange={setFacts}
            placeholder="Descreva os fatos relevantes do caso…"
            rows={5}
          />

          <TextareaField
            id="thesis"
            label="Tese e pedidos"
            value={thesis}
            onChange={setThesis}
            placeholder="Descreva a tese jurídica e os pedidos finais…"
            rows={4}
          />

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={isStreaming || !facts || !thesis}
              className="gold-button inline-flex h-10 items-center gap-2 rounded-md px-4 text-xs font-medium tracking-wide text-black disabled:opacity-60"
            >
              {isStreaming ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Gerando…
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Gerar peça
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

        {/* Output */}
        <div className="lg:col-span-3">
          <ToolOutput
            output={output}
            isStreaming={isStreaming}
            error={error}
            emptyTitle="A arena aguarda."
            emptyDescription="Preencha os parâmetros à esquerda e clique em Gerar peça para que o Closer entre em ação."
            filename="closer-peca.txt"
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

function TextareaField({
  id,
  label,
  value,
  onChange,
  placeholder,
  rows = 4,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  rows?: number
}) {
  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={id}
        className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground"
      >
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        className="resize-none rounded-md border border-border/80 bg-background/60 px-3 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-gold/50"
      />
    </div>
  )
}
