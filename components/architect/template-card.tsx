"use client"

import { Check } from "lucide-react"
import type { ArchitectTemplate } from "@/lib/architect/templates"

interface Props {
  template: ArchitectTemplate
  selected: boolean
  onSelect: () => void
}

/**
 * Mini-preview visual de cada template — comunica a paleta dominante e o
 * arquétipo (boutique, litigation, tech, tradicional) via swatch + microcopy.
 *
 * O HTML profissional vive nos skeletons (`lib/architect/skeletons/*`); aqui
 * só representamos o "cartão de visita" do template no seletor.
 */
export function TemplateCard({ template, selected, onSelect }: Props) {
  // Paleta de fundo derivada do swatch para cada arquétipo
  const archetypeBg = ARCHETYPE_BG[template.id]

  return (
    <button
      type="button"
      onClick={onSelect}
      className={
        "group relative flex w-full flex-col overflow-hidden rounded-xl border text-left transition-all " +
        (selected
          ? "border-foreground/70 ring-1 ring-foreground/30"
          : "border-border/70 hover:border-foreground/40")
      }
      aria-pressed={selected}
    >
      {/* Mini-preview canvas — paleta do template */}
      <div
        className="relative h-24 w-full overflow-hidden"
        style={archetypeBg}
      >
        {/* Header faixa */}
        <div className="absolute left-3 right-3 top-3 flex items-center justify-between">
          <span
            className="text-[8px] font-semibold tracking-[0.18em]"
            style={{ color: archetypeBg.color, fontFamily: "Georgia, serif" }}
          >
            {template.label.split(" ")[0].toUpperCase()}
          </span>
          <span
            className="h-1 w-6 rounded-full"
            style={{ backgroundColor: template.swatch, opacity: 0.85 }}
          />
        </div>

        {/* Hero tipográfico */}
        <div
          className="absolute bottom-3 left-3 right-3"
          style={{ color: archetypeBg.color, fontFamily: "Georgia, serif" }}
        >
          <div className="text-[15px] leading-none">
            Excelência
            <span className="italic" style={{ color: template.swatch }}>
              .
            </span>
          </div>
          <div
            className="mt-1 h-0.5 w-8"
            style={{ backgroundColor: template.swatch }}
          />
        </div>

        {selected ? (
          <span
            className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-foreground text-background"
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

/**
 * Background hex puro para cada arquétipo — tem que casar visualmente com o
 * skeleton equivalente (`lib/architect/skeletons/*`).
 */
const ARCHETYPE_BG: Record<
  ArchitectTemplate["id"],
  { backgroundColor: string; color: string }
> = {
  "boutique-classic": { backgroundColor: "#F5EFE6", color: "#1A1714" },
  "litigation-power": { backgroundColor: "#0A0A0B", color: "#F4F1EC" },
  "tech-forward": { backgroundColor: "#FAFAFA", color: "#0F172A" },
  "traditional-authority": { backgroundColor: "#F4EFE5", color: "#1B2A4E" },
}
