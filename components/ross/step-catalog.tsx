"use client"

import { useMemo, useState } from "react"
import { Search, ScrollText, ArrowRight } from "lucide-react"
import {
  groupedCatalog,
  PECA_CATALOG,
  type Peca,
  type PecaCategory,
} from "@/lib/ai/peca-catalog"

interface Props {
  selectedId: string | null
  onSelect: (peca: Peca) => void
}

export function StepCatalog({ selectedId, onSelect }: Props) {
  const [query, setQuery] = useState("")
  const [activeCategory, setActiveCategory] = useState<PecaCategory | "Todas">(
    "Todas",
  )

  const groups = useMemo(() => groupedCatalog(), [])
  const categoryList: (PecaCategory | "Todas")[] = useMemo(
    () => ["Todas", ...groups.map((g) => g.category)],
    [groups],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return PECA_CATALOG.filter((p) => {
      if (activeCategory !== "Todas" && p.category !== activeCategory)
        return false
      if (!q) return true
      return (
        p.label.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      )
    })
  }, [query, activeCategory])

  const grouped: Record<string, Peca[]> = {}
  for (const p of filtered) {
    if (!grouped[p.category]) grouped[p.category] = []
    grouped[p.category].push(p)
  }

  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
              Etapa 01 · Catálogo
            </span>
            <h2 className="font-serif text-2xl tracking-tight text-foreground sm:text-3xl">
              Qual peça o Ross vai redigir?
            </h2>
            <p className="max-w-2xl text-pretty text-sm leading-relaxed text-muted-foreground">
              Cada peça é um animal próprio: estrutura, base legal e tom mudam.
              Escolha a peça exata e o Ross aplica todo o conhecimento técnico
              específico dela.
            </p>
          </div>
          <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground/70">
            {PECA_CATALOG.length} peças no catálogo
          </span>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nome (ex.: contestação, embargos, mandado de segurança…)"
            className="h-11 w-full rounded-md border border-border/80 bg-background/60 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-foreground/40"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {categoryList.map((cat) => {
            const active = activeCategory === cat
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={[
                  "rounded-full border px-3 py-1.5 text-[10px] uppercase tracking-[0.16em] transition-colors",
                  active
                    ? "border-foreground bg-foreground text-background"
                    : "border-border/80 bg-secondary/40 text-muted-foreground hover:border-foreground/40 hover:text-foreground",
                ].join(" ")}
              >
                {cat}
              </button>
            )
          })}
        </div>
      </header>

      <div className="flex flex-col gap-6">
        {Object.keys(grouped).length === 0 ? (
          <div className="glass-card rounded-2xl p-8 text-center text-sm text-muted-foreground">
            Nenhuma peça com esse termo. Tente outra busca.
          </div>
        ) : (
          Object.entries(grouped).map(([category, items]) => (
            <div key={category} className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-[10px] uppercase tracking-[0.26em] text-muted-foreground">
                  {category}
                </h3>
                <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground/60">
                  {items.length}
                </span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((p) => {
                  const isSelected = selectedId === p.id
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSelect(p)}
                      className={[
                        "group glass-card relative flex h-full min-w-0 flex-col gap-2.5 overflow-hidden rounded-xl p-4 text-left transition-colors",
                        isSelected
                          ? "border-foreground/60 ring-1 ring-foreground/30"
                          : "hover:border-foreground/30",
                      ].join(" ")}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span
                          aria-hidden
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-secondary text-foreground transition-colors group-hover:border-foreground group-hover:bg-foreground group-hover:text-background"
                        >
                          <ScrollText className="h-3.5 w-3.5" />
                        </span>
                        {isSelected ? (
                          <span className="text-[9px] uppercase tracking-[0.22em] text-foreground">
                            Selecionada
                          </span>
                        ) : null}
                      </div>
                      <h4 className="font-serif text-base leading-tight tracking-tight text-foreground">
                        {p.label}
                      </h4>
                      <p className="text-pretty text-[12px] leading-relaxed text-muted-foreground">
                        {p.description}
                      </p>
                      <span className="mt-auto inline-flex items-center gap-1.5 pt-1 text-[10px] uppercase tracking-[0.22em] text-foreground/60 transition-colors group-hover:text-foreground">
                        Iniciar com esta peça
                        <ArrowRight className="h-3 w-3" />
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  )
}
