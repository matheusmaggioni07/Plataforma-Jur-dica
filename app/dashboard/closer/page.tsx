"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Loader2,
  RotateCcw,
  Square,
  Sparkles,
  ChevronDown,
  BookMarked,
  ArrowRight,
  Search,
  X,
} from "lucide-react"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import { PageHeader } from "@/components/dashboard/page-header"
import { ToolOutput } from "@/components/dashboard/tool-output"
import { useTextStream } from "@/hooks/use-text-stream"
import {
  PECA_CATALOG,
  groupedCatalog,
  getPecaById,
  type PecaField,
} from "@/lib/ai/peca-catalog"

export default function CloserPage() {
  const router = useRouter()
  const [pecaId, setPecaId] = useState<string>(PECA_CATALOG[0].id)
  const [values, setValues] = useState<Record<string, string>>({})
  const [showCatalog, setShowCatalog] = useState(false)
  /**
   * Briefing de inteligência recebido do Sherlock. NÃO é injetado em
   * nenhum campo textual — fica em estado dedicado e é enviado ao backend
   * como contexto separado, exibido em banner expansível para o usuário
   * inspecionar/remover. Antes era jogado dentro do primeiro textarea da
   * peça (geralmente "Qualificação do Autor"), o que fazia a IA confundir
   * o cabeçalho markdown ("# Inteligência Sherlock — alvo: ...") com o
   * nome da parte e ALUCINAR dados (CPF zerado, endereço fake).
   */
  const [sherlockIntel, setSherlockIntel] = useState<{
    target: string
    context: string
  } | null>(null)
  const [showIntel, setShowIntel] = useState(false)

  const peca = useMemo(() => getPecaById(pecaId)!, [pecaId])
  const groups = useMemo(() => groupedCatalog(), [])

  const { output, isStreaming, error, run, stop, reset } = useTextStream()

  /** Handoff Sherlock → Ross: lê o briefing do sessionStorage uma vez. */
  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      const raw = sessionStorage.getItem("bca:ross:handoff")
      if (!raw) return
      const parsed = JSON.parse(raw) as {
        source?: string
        target?: string
        context?: string
      }
      if (parsed.source === "sherlock" && parsed.context && parsed.target) {
        setSherlockIntel({ target: parsed.target, context: parsed.context })
        sessionStorage.removeItem("bca:ross:handoff")
      }
    } catch {
      /* ignore */
    }
  }, [])

  /** Handoff Ross → Harvey: salva a peça gerada e navega para o refinador. */
  function sendToHarvey() {
    if (!output.trim()) return
    try {
      sessionStorage.setItem(
        "bca:harvey:handoff",
        JSON.stringify({
          peca: output,
          pecaLabel: peca.label,
          pecaId: peca.id,
          stamp: Date.now(),
        }),
      )
    } catch {
      /* sessionStorage indisponível: prossegue assim mesmo */
    }
    router.push("/dashboard/julgador")
  }

  const requiredMissing = peca.fields.some(
    (f) => f.required && !(values[f.id] ?? "").trim(),
  )

  function setValue(id: string, v: string) {
    setValues((prev) => ({ ...prev, [id]: v }))
  }

  function selectPeca(id: string) {
    setPecaId(id)
    setValues({})
    setShowCatalog(false)
    reset()
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (requiredMissing) return
    run({
      endpoint: "/api/closer",
      body: {
        pecaId,
        values,
        // Briefing Sherlock vai como contexto SEPARADO — o backend monta
        // uma seção dedicada "INTELIGÊNCIA EXTERNA" no prompt para a IA.
        sherlockIntel: sherlockIntel?.context ?? null,
      },
    })
  }

  function handleReset() {
    stop()
    reset()
    setValues({})
  }

  const filename = `${peca.id}.txt`

  return (
    <>
      <DashboardTopbar subtitle="Módulo I · Ross — Redator forense" />
      <PageHeader
        index="I"
        eyebrow="Ross"
        title={
          <>
            A peça perfeita,{" "}
            <span className="font-serif italic text-foreground">do jeito que o expert escreveria</span>.
          </>
        }
        description="Ross é o redator forense de elite. Você escolhe o tipo exato de peça e ele aplica todo o conhecimento técnico do Direito brasileiro — estrutura, base legal, súmulas, jurisprudência e linguagem própria daquela peça — entregando o documento pronto para protocolar. Depois, refine com o Harvey para calibrar ao juiz do caso."
      />

      <div className="px-6 py-8 lg:px-8">
        {sherlockIntel ? (
          <div className="glass-card mb-5 flex flex-col gap-3 rounded-2xl border border-asset-green/40 bg-asset-green/[0.04] p-4">
            <div className="flex items-start gap-3 sm:items-center">
              <span
                aria-hidden
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-asset-green/40 bg-asset-green/10 text-asset-green"
              >
                <Search className="h-4 w-4" strokeWidth={1.6} />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="text-[10px] uppercase tracking-[0.22em] text-asset-green">
                  Briefing recebido do Sherlock
                </p>
                <p className="text-sm text-foreground">
                  Inteligência sobre{" "}
                  <span className="font-mono">{sherlockIntel.target}</span>{" "}
                  será usada pelo Ross como contexto técnico ao redigir a peça
                  (qualificação precisa, fatos com fontes, partes corretas).
                  Você ainda preenche os campos abaixo normalmente.
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => setShowIntel((v) => !v)}
                  className="rounded-md border border-asset-green/40 bg-asset-green/10 px-2.5 py-1 text-[10px] uppercase tracking-[0.18em] text-asset-green transition-colors hover:bg-asset-green/15"
                >
                  {showIntel ? "Ocultar" : "Ver briefing"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSherlockIntel(null)
                    setShowIntel(false)
                  }}
                  className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground"
                  aria-label="Remover briefing do Sherlock"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            {showIntel ? (
              <pre className="mt-1 max-h-72 overflow-auto rounded-md border border-asset-green/30 bg-background/60 p-3 font-mono text-[11px] leading-relaxed text-muted-foreground">
                {sherlockIntel.context}
              </pre>
            ) : null}
          </div>
        ) : null}
      <div className="grid gap-5 lg:grid-cols-5">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="glass-card flex flex-col gap-5 rounded-2xl p-6 lg:col-span-2"
        >
          {/* Selector de peça */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Tipo de peça
              </label>
              <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground/70">
                {PECA_CATALOG.length} peças no catálogo
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowCatalog((v) => !v)}
              className="group flex h-12 items-center justify-between rounded-md border border-border/80 bg-background/60 px-3.5 text-left text-sm transition-colors hover:border-foreground/30"
              aria-expanded={showCatalog}
            >
              <span className="flex items-center gap-2.5 truncate">
                <BookMarked className="h-3.5 w-3.5 shrink-0 text-foreground/55" />
                <span className="truncate text-foreground">{peca.label}</span>
                <span className="ml-1 hidden truncate text-[10px] uppercase tracking-[0.18em] text-muted-foreground/70 sm:inline">
                  · {peca.category}
                </span>
              </span>
              <ChevronDown
                className={`h-4 w-4 text-muted-foreground transition-transform ${showCatalog ? "rotate-180" : ""}`}
              />
            </button>

            {showCatalog ? (
              <div className="glass-card max-h-80 overflow-y-auto rounded-md border border-border/60 p-2">
                {groups.map((g) => (
                  <div key={g.category} className="mb-2 last:mb-0">
                    <div className="px-2 py-1.5 text-[9px] font-semibold uppercase tracking-[0.22em] text-foreground/55">
                      {g.category}
                    </div>
                    <ul className="flex flex-col gap-px">
                      {g.items.map((item) => {
                        const active = item.id === pecaId
                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              onClick={() => selectPeca(item.id)}
                              className={`w-full rounded-md px-2 py-1.5 text-left text-[13px] transition-colors ${
                                active
                                  ? "bg-foreground/[0.06] text-foreground"
                                  : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                              }`}
                            >
                              {item.label}
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            ) : null}

            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground/80">
              {peca.description}
            </p>
          </div>

          {/* Campos dinâmicos */}
          <div className="flex flex-col gap-4">
            {peca.fields.map((field) => (
              <DynamicField
                key={field.id}
                field={field}
                value={values[field.id] ?? ""}
                onChange={(v) => setValue(field.id, v)}
              />
            ))}
          </div>

          {/* Ações */}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={isStreaming || requiredMissing}
              className="dark-button inline-flex h-10 items-center gap-2 rounded-md px-4 text-xs font-medium tracking-wide disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isStreaming ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Gerando…
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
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
              className="inline-flex h-10 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-4 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
            >
              <RotateCcw className="h-3 w-3" /> Limpar
            </button>
          </div>

          {requiredMissing ? (
            <p className="-mt-1 text-[11px] text-muted-foreground/80">
              Preencha os campos obrigatórios marcados com{" "}
              <span className="text-destructive-foreground">*</span> para liberar a geração.
            </p>
          ) : null}
        </form>

        {/* Output */}
        <div className="flex flex-col gap-3 lg:col-span-3">
          <ToolOutput
            output={output}
            isStreaming={isStreaming}
            error={error}
            emptyTitle="A oficina aguarda."
            emptyDescription={`Ross está pronto para escrever uma ${peca.label.toLowerCase()}. Preencha os parâmetros à esquerda e clique em Gerar peça.`}
            filename={filename}
            documentTitle={peca.label}
          />

          {/* Handoff Ross → Harvey */}
          {output.trim() && !isStreaming ? (
            <div className="glass-card flex flex-col items-start gap-3 rounded-2xl border border-foreground/15 bg-foreground/[0.03] p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] uppercase tracking-[0.22em] text-foreground/60">
                  Próxima etapa
                </span>
                <p className="text-sm text-foreground">
                  Peça pronta. Quer calibrar para o juiz do caso?
                </p>
                <p className="text-[12px] leading-relaxed text-muted-foreground">
                  Harvey lê o DNA decisório do magistrado (DataJud, citações,
                  doutrina de estimação, taxa de reforma) e refina a peça do Ross
                  para falar a língua exata daquele julgador.
                </p>
              </div>
              <button
                type="button"
                onClick={sendToHarvey}
                className="dark-button inline-flex h-10 shrink-0 items-center gap-2 rounded-md px-4 text-xs font-medium tracking-wide"
              >
                Refinar com Harvey
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}
        </div>
      </div>
      </div>
    </>
  )
}

/* ------------------------ Campo dinâmico ------------------------ */

function DynamicField({
  field,
  value,
  onChange,
}: {
  field: PecaField
  value: string
  onChange: (v: string) => void
}) {
  const labelEl = (
    <div className="flex items-center justify-between">
      <label
        htmlFor={field.id}
        className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground"
      >
        {field.label}
        {field.required ? (
          <span className="ml-1 text-destructive-foreground">*</span>
        ) : null}
      </label>
      {!field.required ? (
        <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground/60">
          opcional
        </span>
      ) : null}
    </div>
  )

  if (field.type === "textarea") {
    return (
      <div className="flex flex-col gap-2">
        {labelEl}
        <textarea
          id={field.id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
          rows={field.rows ?? 4}
          className="resize-none rounded-md border border-border/80 bg-background/60 px-3 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-foreground/40"
        />
        {field.help ? (
          <p className="text-[11px] leading-relaxed text-muted-foreground/70">
            {field.help}
          </p>
        ) : null}
      </div>
    )
  }

  if (field.type === "select") {
    return (
      <div className="flex flex-col gap-2">
        {labelEl}
        <select
          id={field.id}
          value={value || (field.options?.[0]?.value ?? "")}
          onChange={(e) => onChange(e.target.value)}
          className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground outline-none transition-colors focus:border-foreground/40"
        >
          {(field.options ?? []).map((opt) => (
            <option
              key={opt.value}
              value={opt.value}
              className="bg-background text-foreground"
            >
              {opt.label}
            </option>
          ))}
        </select>
        {field.help ? (
          <p className="text-[11px] leading-relaxed text-muted-foreground/70">
            {field.help}
          </p>
        ) : null}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      {labelEl}
      <input
        id={field.id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={field.placeholder}
        className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-foreground/40"
      />
      {field.help ? (
        <p className="text-[11px] leading-relaxed text-muted-foreground/70">
          {field.help}
        </p>
      ) : null}
    </div>
  )
}
