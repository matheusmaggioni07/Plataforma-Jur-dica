import Link from "next/link"
import type { Metadata } from "next"
import { MarketingShell } from "@/components/marketing/marketing-shell"
import {
  MarketingHero,
  MarketingSection,
} from "@/components/marketing/marketing-hero"

export const metadata: Metadata = {
  title: "Imprensa · Specter",
  description:
    "Recursos editoriais e fatos para jornalistas que cobrem a Specter.",
}

const FACTS = [
  { label: "Categoria", value: "Plataforma jurídica de inteligência" },
  { label: "Sede", value: "Porto Alegre · São Paulo" },
  { label: "Praças atendidas", value: "Porto Alegre · São Paulo" },
  { label: "Perfis atendidos", value: "Bancas full-service · Boutiques · Departamentos jurídicos" },
  { label: "Conformidade", value: "LGPD · ISO 27001 · CNJ Provimento 205" },
]

const TOPICS = [
  {
    title: "Oito agentes para a banca.",
    description:
      "Como a Specter divide o trabalho jurídico entre oito agentes especializados — Ross, Harvey, Louis, Saul, Sherlock, Architect, Donna e Conselho — sem perder a unidade editorial da casa.",
  },
  {
    title: "Calibração jurimétrica.",
    description:
      "A peça vencedora não é genérica — é vestida ao DNA do julgador. Por que a investigação de magistrado virou padrão em boutiques de litígio.",
  },
  {
    title: "Auditável de ponta a ponta.",
    description:
      "Como Specter elimina alucinação de IA: jurisprudência clicável de fontes oficiais, cadeia de custódia em pesquisa patrimonial e memória analítica em cálculos.",
  },
]

export default function ImprensaPage() {
  return (
    <MarketingShell>
      <MarketingHero
        breadcrumb={[
          { label: "Empresa", href: "/" },
          { label: "Imprensa" },
        ]}
        title="Recursos para"
        highlight="quem cobre a Specter."
        description="Aqui estão os fatos editoriais sobre a Specter, posicionamentos institucionais e contatos de imprensa. Estamos disponíveis para entrevistas, contribuições editoriais e demonstrações."
        cta={{ label: "Falar com imprensa", href: "mailto:imprensa@specter.com.br" }}
      />

      {/* Fatos */}
      <MarketingSection>
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <h2 className="font-serif text-[36px] leading-[1.05] tracking-[-0.02em] text-foreground sm:text-[44px]">
            Fatos editoriais.
          </h2>
          <dl className="grid gap-6 sm:grid-cols-2">
            {FACTS.map((f) => (
              <div
                key={f.label}
                className="flex flex-col gap-2 border-t border-border/60 pt-5"
              >
                <dt className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                  {f.label}
                </dt>
                <dd className="font-serif text-[20px] tracking-[-0.012em] text-foreground">
                  {f.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </MarketingSection>

      {/* Pautas */}
      <MarketingSection className="border-t border-border/60">
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <h2 className="font-serif text-[36px] leading-[1.05] tracking-[-0.02em] text-foreground sm:text-[44px]">
            Pautas em aberto.
          </h2>
          <ul className="grid gap-10 sm:grid-cols-3">
            {TOPICS.map((t, i) => (
              <li
                key={t.title}
                className="flex flex-col gap-4 border-t border-border/60 pt-6"
              >
                <span className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="font-serif text-[20px] leading-[1.18] tracking-[-0.012em] text-foreground">
                  {t.title}
                </h3>
                <p className="text-[14.5px] leading-[1.6] text-muted-foreground">
                  {t.description}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </MarketingSection>

      {/* Recursos */}
      <MarketingSection className="border-t border-border/60">
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <h2 className="font-serif text-[36px] leading-[1.05] tracking-[-0.02em] text-foreground sm:text-[44px]">
            Recursos.
          </h2>
          <ul className="grid gap-6 sm:grid-cols-2">
            <li className="flex flex-col gap-3 border-t border-border/60 pt-6">
              <span className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                Manifesto Specter
              </span>
              <Link
                href="/manifesto"
                className="font-serif text-[20px] tracking-[-0.012em] text-foreground hover:underline"
              >
                Ler manifesto institucional →
              </Link>
            </li>
            <li className="flex flex-col gap-3 border-t border-border/60 pt-6">
              <span className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                Contato de imprensa
              </span>
              <Link
                href="mailto:imprensa@specter.com.br"
                className="font-serif text-[20px] tracking-[-0.012em] text-foreground hover:underline"
              >
                imprensa@specter.com.br
              </Link>
            </li>
          </ul>
        </div>
      </MarketingSection>
    </MarketingShell>
  )
}
