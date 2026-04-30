"use client"

import { useMemo, useState } from "react"
import { ArrowLeft, ArrowRight, Check, Search } from "lucide-react"
import {
  TRIBUNAIS,
  TRIBUNAL_PRESETS,
  tribunaisByGroup,
  type TribunalGroup,
} from "@/lib/ross/tribunais"

interface Props {
  selected: string[]
  onChange: (codes: string[]) => void
  onBack: () => void
  /** Renomeado para `onNext` para uniformizar com os outros steps. */
  onNext: () => void
}

export function StepTribunals({ selected, onChange, onBack, onNext }: Props) {
  const [query, setQuery] = useState("")
  const groups = useMemo(() => tribunaisByGroup(), [])

  const set = useMemo(() => new Set(selected.map((c) => c.toUpperCase())), [selected])

  function toggle(code: string) {
    const c = code.toUpperCase()
    const next = new Set(set)
    if (next.has(c)) next.delete(c)
    else next.add(c)
    onChange(Array.from(next))
  }

  function applyPreset(codes: string[]) {
    onChange(Array.from(new Set(codes.map((c) => c.toUpperCase()))))
  }

  function clear() {
    onChange([])
  }

  function filterBySearch(group: { group: TribunalGroup; items: typeof TRIBUNAIS }) {
    const q = query.trim().toLowerCase()
    if (!q) return group.items
    return group.items.filter(
      (t) =>
        t.code.toLowerCase().includes(q) ||
        t.label.toLowerCase().includes(q),
    )
  }

  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <span className="text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
          Etapa 03 · Tribunais
        </span>
        <h2 className="font-serif text-2xl tracking-tight text-foreground sm:text-3xl">
          De quais tribunais virá a jurisprudência?
        </h2>
        <p className="max-w-2xl text-pretty text-sm leading-relaxed text-muted-foreground">
          Ross só cita o que existe. Os tribunais selecionados aqui são as
          fontes prioritárias para a busca de jurisprudência REAL — DataJud
          (CNJ) e ementas indexadas dos sites oficiais.
        </p>
      </header>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            Atalhos
          </span>
          {TRIBUNAL_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.codes)}
              className="rounded-full border border-border/80 bg-secondary/40 px-3 py-1.5 text-[10px] uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
            >
              {preset.label}
            </button>
          ))}
          {selected.length > 0 ? (
            <button
              type="button"
              onClick={clear}
              className="ml-auto rounded-full border border-border/80 bg-background/60 px-3 py-1.5 text-[10px] uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
            >
              Limpar seleção ({selected.length})
            </button>
          ) : null}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar tribunal (sigla ou nome)…"
            className="h-11 w-full rounded-md border border-border/80 bg-background/60 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-foreground/40"
          />
        </div>
      </div>

      <div className="flex flex-col gap-5">
        {groups.map((group) => {
          const items = filterBySearch(group)
          if (items.length === 0) return null
          return (
            <div key={group.group} className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-[10px] uppercase tracking-[0.26em] text-muted-foreground">
                  {group.group}
                </h3>
                <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground/60">
                  {items.length}
                </span>
              </div>
              <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((t) => {
                  const active = set.has(t.code)
                  return (
                    <button
                      key={t.code}
                      type="button"
                      onClick={() => toggle(t.code)}
                      className={[
                        "group flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-left transition-colors",
                        active
                          ? "border-foreground/60 bg-foreground/[0.06] text-foreground"
                          : "border-border/80 bg-secondary/30 text-muted-foreground hover:border-foreground/40 hover:text-foreground",
                      ].join(" ")}
                    >
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-foreground">
                          {t.code}
                        </span>
                        <span className="truncate text-[11px] leading-relaxed">
                          {t.label}
                        </span>
                      </div>
                      <span
                        aria-hidden
                        className={[
                          "flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
                          active
                            ? "border-foreground bg-foreground text-background"
                            : "border-border/80 bg-background/60 text-transparent",
                        ].join(" ")}
                      >
                        <Check className="h-2.5 w-2.5" />
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-10 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-4 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
        >
          <ArrowLeft className="h-3 w-3" />
          Voltar ao caso
        </button>
        <div className="flex items-center gap-3">
          <span className="text-[11px] text-muted-foreground">
            {selected.length === 0
              ? "Você pode prosseguir sem tribunais — o Ross usa baseline genérico."
              : `${selected.length} tribunal${selected.length > 1 ? "is" : ""} selecionado${selected.length > 1 ? "s" : ""}.`}
          </span>
          <button
            type="button"
            onClick={onNext}
            className="dark-button inline-flex h-10 items-center gap-2 rounded-md px-4 text-xs font-medium tracking-wide"
          >
            Gerar perguntas
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  )
}
