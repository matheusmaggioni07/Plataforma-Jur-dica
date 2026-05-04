import Link from "next/link"
import type { Metadata } from "next"
import { MarketingShell } from "@/components/marketing/marketing-shell"
import {
  MarketingHero,
  MarketingSection,
} from "@/components/marketing/marketing-hero"

export const metadata: Metadata = {
  title: "Carreiras · Specter",
  description:
    "Specter é construída por advogados, engenheiros e designers que se importam.",
}

const VALUES = [
  {
    n: "01",
    title: "Profundidade antes de quantidade.",
    body: "Toda decisão é tomada como se fosse durável. Não escrevemos código que vamos jogar fora; não escrevemos peça que vamos refazer.",
  },
  {
    n: "02",
    title: "Discrição como princípio.",
    body: "O resultado fala por si. Specter é construída por gente que prefere o trabalho aparecer no produto, não no LinkedIn.",
  },
  {
    n: "03",
    title: "Padrão editorial.",
    body: "Tudo que sai com nome da Specter — código, peça, e-mail, deck — passa por revisão como se fosse a carta para a Suprema Corte.",
  },
]

const ROLES = [
  {
    department: "Engenharia",
    items: [
      "Engenheiro(a) de software sênior — Plataforma",
      "Engenheiro(a) de aprendizado de máquina aplicado",
      "Engenheiro(a) de dados — Pipelines jurídicos",
    ],
  },
  {
    department: "Jurídico",
    items: [
      "Advogado(a) sênior — Conteúdo e doutrina",
      "Advogado(a) — Calibração de modelos para tribunais",
    ],
  },
  {
    department: "Design",
    items: ["Product designer — Experiência editorial premium"],
  },
  {
    department: "Operações",
    items: ["Customer success — Implantação em bancas"],
  },
]

export default function CarreirasPage() {
  return (
    <MarketingShell>
      <MarketingHero
        breadcrumb={[
          { label: "Empresa", href: "/" },
          { label: "Carreiras" },
        ]}
        title="Construa Specter."
        highlight="Construa o futuro da advocacia de elite."
        description="Specter é uma equipe pequena e exigente. Procuramos profissionais que tratam código, peça e produto com o mesmo rigor que o melhor parecer da banca."
      />

      {/* Valores */}
      <MarketingSection>
        <div className="grid gap-12 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <p className="text-[12px] uppercase tracking-[0.22em] text-muted-foreground">
            Como trabalhamos
          </p>
          <ol className="flex flex-col">
            {VALUES.map((v) => (
              <li
                key={v.n}
                className="grid grid-cols-[80px_1fr] items-baseline gap-6 border-t border-border/60 py-10 first:border-t-0 first:pt-0"
              >
                <span className="font-serif text-[28px] leading-none tracking-[-0.012em] text-muted-foreground">
                  {v.n}
                </span>
                <div>
                  <h2 className="font-serif text-[26px] leading-[1.12] tracking-[-0.012em] text-foreground sm:text-[28px]">
                    {v.title}
                  </h2>
                  <p className="mt-3 max-w-[60ch] text-[15.5px] leading-[1.65] text-foreground/75">
                    {v.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </MarketingSection>

      {/* Vagas */}
      <MarketingSection className="border-t border-border/60">
        <div className="grid gap-12 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
              Vagas em aberto
            </p>
            <h2 className="mt-4 font-serif text-[36px] leading-[1.05] tracking-[-0.02em] text-foreground sm:text-[44px]">
              Trabalho em curso.
            </h2>
            <p className="mt-6 max-w-[40ch] text-[15px] leading-[1.6] text-muted-foreground">
              Posições abertas hoje. Se nada aqui descreve seu perfil mas
              você acha que deveria estar nesta página, fale com a gente.
            </p>
          </div>
          <ul className="flex flex-col gap-10">
            {ROLES.map((r) => (
              <li
                key={r.department}
                className="border-t border-border/60 pt-6"
              >
                <h3 className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                  {r.department}
                </h3>
                <ul className="mt-4 flex flex-col gap-3">
                  {r.items.map((item) => (
                    <li
                      key={item}
                      className="font-serif text-[20px] leading-[1.18] tracking-[-0.012em] text-foreground"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      </MarketingSection>

      <MarketingSection tone="ink" className="border-t border-border/60">
        <div className="flex flex-col items-start gap-10 lg:flex-row lg:items-end lg:justify-between">
          <h2 className="max-w-[22ch] font-serif text-[44px] leading-[1.04] tracking-[-0.02em] text-background sm:text-[56px]">
            Mande seu portfólio.
          </h2>
          <Link
            href="mailto:carreiras@specter.com.br"
            className="inline-flex h-12 items-center rounded-md bg-background px-6 text-[14px] font-medium text-foreground transition-colors hover:bg-background/90"
          >
            carreiras@specter.com.br
          </Link>
        </div>
      </MarketingSection>
    </MarketingShell>
  )
}
