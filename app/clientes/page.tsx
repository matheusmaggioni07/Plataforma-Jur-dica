import Link from "next/link"
import type { Metadata } from "next"
import { MarketingShell } from "@/components/marketing/marketing-shell"
import {
  MarketingHero,
  MarketingSection,
} from "@/components/marketing/marketing-hero"

export const metadata: Metadata = {
  title: "Clientes · Specter",
  description:
    "As bancas mais exigentes do Brasil já operam com Specter.",
}

const PROFILES = [
  {
    title: "Bancas full-service",
    description:
      "Escalam operação em todas as áreas mantendo o padrão editorial da casa. Cível, trabalhista, tributário, regulatório e contencioso administrativo.",
  },
  {
    title: "Boutiques de litígio",
    description:
      "Calibram cada peça à mentalidade do magistrado. Tese vencedora antes da audiência, blindagem contra reforma já no protocolo.",
  },
  {
    title: "Departamentos jurídicos",
    description:
      "Reduzem em até 40% o gasto com escritório externo. Triagem, parecer e elaboração internalizados, sem perder qualidade.",
  },
  {
    title: "Tributário e empresarial",
    description:
      "Profundidade de parecer em escala. Memoriais, contratos e atos societários no padrão das melhores bancas.",
  },
]

const PRINCIPLES = [
  {
    label: "Confidencialidade absoluta",
    body: "Não divulgamos clientes. A banca decide quando, e se, deseja aparecer ao lado da Specter — nunca o contrário.",
  },
  {
    label: "Reserva de mercado",
    body: "Em cada praça, Specter limita o número de bancas atendidas para preservar a vantagem competitiva de quem chegou primeiro.",
  },
  {
    label: "Selo OAB-grade",
    body: "Toda implantação observa Provimento 205 do CNJ, LGPD e os mais altos padrões de segurança da informação.",
  },
]

export default function ClientesPage() {
  return (
    <MarketingShell>
      <MarketingHero
        breadcrumb={[
          { label: "Empresa", href: "/" },
          { label: "Clientes" },
        ]}
        title="As bancas mais exigentes"
        highlight="já operam com Specter."
        description="Specter é adotada por escritórios e departamentos jurídicos que entregam profundidade técnica em escala. Por discrição, não divulgamos clientes — mas operamos com algumas das melhores bancas do país."
        cta={{ label: "Solicitar demonstração", href: "/signup" }}
      />

      {/* Praças */}
      <MarketingSection tone="ink">
        <div className="flex flex-col items-center gap-10 text-center">
          <p className="text-[11px] uppercase tracking-[0.22em] text-background/55">
            Adotada em
          </p>
          <ul className="flex flex-wrap items-center justify-center gap-x-12 gap-y-4">
            {["Porto Alegre", "São Paulo"].map((city) => (
              <li
                key={city}
                className="font-serif text-[36px] leading-[1.05] tracking-[-0.012em] text-background sm:text-[52px]"
              >
                {city}
              </li>
            ))}
          </ul>
        </div>
      </MarketingSection>

      {/* Perfis */}
      <MarketingSection className="border-t border-border/60">
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <h2 className="font-serif text-[36px] leading-[1.05] tracking-[-0.02em] text-foreground sm:text-[44px]">
            Quem opera com Specter.
          </h2>
          <ul className="grid gap-8 sm:grid-cols-2">
            {PROFILES.map((p) => (
              <li
                key={p.title}
                className="flex flex-col gap-4 border-t border-border/60 pt-6"
              >
                <h3 className="font-serif text-[22px] leading-[1.18] tracking-[-0.012em] text-foreground">
                  {p.title}
                </h3>
                <p className="text-[15px] leading-[1.6] text-muted-foreground">
                  {p.description}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </MarketingSection>

      {/* Princípios de relação */}
      <MarketingSection className="border-t border-border/60">
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <h2 className="font-serif text-[36px] leading-[1.05] tracking-[-0.02em] text-foreground sm:text-[44px]">
            Princípios da relação.
          </h2>
          <ul className="grid gap-10 sm:grid-cols-3">
            {PRINCIPLES.map((p, i) => (
              <li
                key={p.label}
                className="flex flex-col gap-4 border-t border-border/60 pt-6"
              >
                <span className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="font-serif text-[20px] leading-[1.18] tracking-[-0.012em] text-foreground">
                  {p.label}
                </h3>
                <p className="text-[14.5px] leading-[1.6] text-muted-foreground">
                  {p.body}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </MarketingSection>

      <MarketingSection tone="ink" className="border-t border-border/60">
        <div className="flex flex-col items-start gap-10 lg:flex-row lg:items-end lg:justify-between">
          <h2 className="max-w-[24ch] font-serif text-[44px] leading-[1.04] tracking-[-0.02em] text-background sm:text-[60px]">
            Sua banca pode ser a próxima.
          </h2>
          <Link
            href="/signup"
            className="inline-flex h-12 items-center rounded-md bg-background px-6 text-[14px] font-medium text-foreground transition-colors hover:bg-background/90"
          >
            Solicitar demonstração
          </Link>
        </div>
      </MarketingSection>
    </MarketingShell>
  )
}
