"use client"

import { useMemo, useState } from "react"
import { Loader2, Play, RotateCcw, Square, Sparkles, ChevronDown, BookMarked } from "lucide-react"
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
  const [pecaId, setPecaId] = useState<string>(PECA_CATALOG[0].id)
  const [values, setValues] = useState<Record<string, string>>({})
  const [showCatalog, setShowCatalog] = useState(false)

  const peca = useMemo(() => getPecaById(pecaId)!, [pecaId])
  const groups = useMemo(() => groupedCatalog(), [])

  const { output, isStreaming, error, run, stop, reset } = useTextStream()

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
    run({ endpoint: "/api/closer", body: { pecaId, values } })
  }

  function handleReset() {
    stop()
    reset()
    setValues({})
  }

  const filename = `${peca.id}.txt`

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
        description="Selecione o tipo exato de peça. O Closer carrega a estrutura específica daquela peça, calibra estilo ao perfil do julgador e gera o documento pronto para protocolar."
      />

      <div className="grid gap-5 px-6 py-8 lg:grid-cols-5 lg:px-8">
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
              className="group flex h-12 items-center justify-between rounded-md border border-border/80 bg-background/60 px-3.5 text-left text-sm transition-colors hover:border-gold/40"
              aria-expanded={showCatalog}
            >
              <span className="flex items-center gap-2.5 truncate">
                <BookMarked className="h-3.5 w-3.5 shrink-0 text-gold/80" />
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
                    <div className="px-2 py-1.5 text-[9px] font-semibold uppercase tracking-[0.22em] text-gold/70">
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
                                  ? "bg-gold/15 text-foreground"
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
              className="gold-button inline-flex h-10 items-center gap-2 rounded-md px-4 text-xs font-medium tracking-wide text-black disabled:cursor-not-allowed disabled:opacity-60"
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
              className="inline-flex h-10 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-4 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-gold/40 hover:text-foreground"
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
        <div className="lg:col-span-3">
          <ToolOutput
            output={output}
            isStreaming={isStreaming}
            error={error}
            emptyTitle="A arena aguarda."
            emptyDescription={`O Closer está calibrado para gerar uma ${peca.label.toLowerCase()}. Preencha os parâmetros à esquerda e clique em Gerar peça.`}
            filename={filename}
          />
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
          className="resize-none rounded-md border border-border/80 bg-background/60 px-3 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-gold/50"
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
          className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground outline-none transition-colors focus:border-gold/50"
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
        className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-gold/50"
      />
      {field.help ? (
        <p className="text-[11px] leading-relaxed text-muted-foreground/70">
          {field.help}
        </p>
      ) : null}
    </div>
  )
}
