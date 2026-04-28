"use client"

import { Check } from "lucide-react"
import type { ArchitectTemplate } from "@/lib/architect/templates"

interface Props {
  template: ArchitectTemplate
  selected: boolean
  onSelect: () => void
}

/**
 * Mini-preview visual de cada template — uma "thumbnail" abstrata que comunica
 * a paleta e o tom (display serif vs sans, contraste claro/escuro, accent).
 */
export function TemplateCard({ template, selected, onSelect }: Props) {
  const p = template.palette

  return (
    <button
      type="button"
      onClick={onSelect}
      className={
        "group relative flex w-full flex-col overflow-hidden rounded-xl border text-left transition-all " +
        (selected
          ? "border-gold/70 ring-1 ring-gold/40"
          : "border-border/70 hover:border-foreground/40")
      }
      aria-pressed={selected}
    >
      {/* Mini-preview canvas */}
      <div
        className="relative h-24 w-full overflow-hidden"
        style={{ backgroundColor: p.surface }}
      >
        {/* Faixa de "header" */}
        <div
          className="absolute left-3 right-3 top-3 flex items-center justify-between"
          style={{ color: p.ink }}
        >
          <span
            className="text-[8px] font-semibold tracking-[0.18em]"
            style={{
              fontFamily: `'${template.fonts.display}', serif`,
            }}
          >
            {template.label.split(" ")[0].toUpperCase()}
          </span>
          <span
            className="h-1 w-6 rounded-full"
            style={{ backgroundColor: p.primary, opacity: 0.7 }}
          />
        </div>

        {/* Hero "tipográfico" */}
        <div
          className="absolute bottom-3 left-3 right-3"
          style={{
            color: p.ink,
            fontFamily: `'${template.fonts.display}', serif`,
          }}
        >
          <div className="text-[15px] leading-none">
            Excelência
            <span
              className="italic"
              style={{ color: p.primary }}
            >
              .
            </span>
          </div>
          <div
            className="mt-1 h-0.5 w-8"
            style={{ backgroundColor: p.primary }}
          />
        </div>

        {/* Selected check */}
        {selected ? (
          <span
            className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-gold text-black"
            aria-hidden
          >
            <Check className="h-3 w-3" strokeWidth={2.5} />
          </span>
        ) : null}
      </div>

      {/* Meta */}
      <div className="flex flex-col gap-1 border-t border-border/60 bg-background/80 p-3">
        <div className="flex items-center gap-2">
          <span
            aria-hidden
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: template.swatch }}
          />
          <span className="font-serif text-sm leading-none text-foreground">
            {template.label}
          </span>
        </div>
        <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
          {template.tagline}
        </p>
      </div>
    </button>
  )
}
