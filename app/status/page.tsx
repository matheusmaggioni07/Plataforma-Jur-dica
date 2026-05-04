import type { Metadata } from "next"
import { MarketingShell } from "@/components/marketing/marketing-shell"
import {
  MarketingHero,
  MarketingSection,
} from "@/components/marketing/marketing-hero"

export const metadata: Metadata = {
  title: "Status · Specter",
  description:
    "Disponibilidade dos serviços Specter em tempo real e histórico de incidentes.",
}

const SERVICES = [
  { name: "Plataforma Specter", status: "Operacional" },
  { name: "Ross — Redator forense", status: "Operacional" },
  { name: "Harvey — Calibrador jurimétrico", status: "Operacional" },
  { name: "Louis — Perícia contábil", status: "Operacional" },
  { name: "Saul — Inteligência sensorial", status: "Operacional" },
  { name: "Sherlock — Inteligência investigativa", status: "Operacional" },
  { name: "Architect — Sites institucionais", status: "Operacional" },
  { name: "Conselho — Orquestrador de agentes", status: "Operacional" },
  { name: "Painel administrativo", status: "Operacional" },
  { name: "API e integrações", status: "Operacional" },
]

const HISTORY = [
  {
    date: "Sem incidentes nos últimos 90 dias.",
    body: "Operação contínua e estável. Próxima janela de manutenção anunciada com 72h de antecedência.",
  },
]

export default function StatusPage() {
  return (
    <MarketingShell>
      <MarketingHero
        breadcrumb={[
          { label: "Recursos", href: "/" },
          { label: "Status" },
        ]}
        title="Status"
        highlight="da plataforma."
        description="Disponibilidade dos serviços Specter em tempo real, incidentes anteriores e janelas de manutenção planejada."
      />

      {/* Status atual */}
      <MarketingSection>
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
              Estado geral
            </p>
            <h2 className="mt-4 font-serif text-[36px] leading-[1.05] tracking-[-0.02em] text-foreground sm:text-[44px]">
              Tudo operacional.
            </h2>
            <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-asset-green/40 bg-asset-green/10 px-4 py-1.5 text-[12px] uppercase tracking-[0.22em] text-asset-green">
              <span className="h-1.5 w-1.5 rounded-full bg-asset-green" />
              Online
            </div>
          </div>
          <ul className="flex flex-col">
            {SERVICES.map((s) => (
              <li
                key={s.name}
                className="flex items-center justify-between gap-6 border-t border-border/60 py-5 first:border-t-0 first:pt-0"
              >
                <span className="font-serif text-[18px] tracking-[-0.012em] text-foreground">
                  {s.name}
                </span>
                <span className="inline-flex items-center gap-2 text-[12px] uppercase tracking-[0.22em] text-asset-green">
                  <span className="h-1.5 w-1.5 rounded-full bg-asset-green" />
                  {s.status}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </MarketingSection>

      {/* Histórico */}
      <MarketingSection className="border-t border-border/60">
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <h2 className="font-serif text-[36px] leading-[1.05] tracking-[-0.02em] text-foreground sm:text-[44px]">
            Histórico.
          </h2>
          <ul className="flex flex-col">
            {HISTORY.map((h) => (
              <li
                key={h.date}
                className="flex flex-col gap-3 border-t border-border/60 py-7 first:border-t-0 first:pt-0"
              >
                <span className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                  {h.date}
                </span>
                <p className="max-w-[60ch] text-[15px] leading-[1.6] text-foreground/80">
                  {h.body}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </MarketingSection>
    </MarketingShell>
  )
}
