import Link from "next/link"
import type { Metadata } from "next"
import { MarketingShell } from "@/components/marketing/marketing-shell"
import {
  MarketingHero,
  MarketingSection,
} from "@/components/marketing/marketing-hero"

export const metadata: Metadata = {
  title: "Documentação · Specter",
  description:
    "Manual editorial e técnico da plataforma Specter para bancas e departamentos jurídicos.",
}

const SECTIONS = [
  {
    title: "Conceito",
    items: [
      "Os sete agentes e como o Conselho os orquestra.",
      "Padrão editorial e tom de voz da banca dentro da plataforma.",
      "O que é auditável (e o que nunca é gerado por IA).",
    ],
  },
  {
    title: "Operação",
    items: [
      "Catálogo completo de peças e quando cada uma se aplica.",
      "Calibração jurimétrica: como ler as cinco dimensões do magistrado.",
      "Fluxo de audiência ao vivo com Saul.",
      "Pesquisa patrimonial e cadeia de custódia da prova.",
    ],
  },
  {
    title: "Administração",
    items: [
      "Configuração de banca, áreas e biblioteca da casa.",
      "Gestão de usuários, papéis e permissões.",
      "Auditoria de uso e relatórios de produtividade.",
      "Exportação de dados e ciclo de vida do tenant.",
    ],
  },
  {
    title: "Segurança",
    items: [
      "Controles de acesso, MFA e autenticação por OAB.",
      "Política de retenção e descarte de dados.",
      "Conformidade com LGPD, CNJ Provimento 205 e ISO 27001.",
    ],
  },
]

export default function DocumentacaoPage() {
  return (
    <MarketingShell>
      <MarketingHero
        breadcrumb={[
          { label: "Recursos", href: "/" },
          { label: "Documentação" },
        ]}
        title="Manual editorial"
        highlight="e técnico da plataforma."
        description="Documentação viva, mantida pelo time da Specter, com a forma correta de operar cada agente, configurar a banca e medir o ganho de produtividade."
        cta={{
          label: "Acessar guias completos",
          href: "/central-de-ajuda",
        }}
      />

      <MarketingSection>
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          {SECTIONS.map((s) => (
            <div
              key={s.title}
              className="flex flex-col gap-6 border-t border-border/60 pt-6"
            >
              <h2 className="font-serif text-[26px] leading-[1.18] tracking-[-0.012em] text-foreground sm:text-[28px]">
                {s.title}
              </h2>
              <ul className="flex flex-col gap-3">
                {s.items.map((item) => (
                  <li
                    key={item}
                    className="text-[15px] leading-[1.55] text-foreground/80"
                  >
                    — {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </MarketingSection>

      <MarketingSection tone="ink" className="border-t border-border/60">
        <div className="flex flex-col items-start gap-10 lg:flex-row lg:items-end lg:justify-between">
          <h2 className="max-w-[26ch] font-serif text-[40px] leading-[1.04] tracking-[-0.02em] text-background sm:text-[52px]">
            Documentação detalhada para bancas em implantação.
          </h2>
          <Link
            href="mailto:doc@specter.com.br"
            className="inline-flex h-12 items-center rounded-md bg-background px-6 text-[14px] font-medium text-foreground transition-colors hover:bg-background/90"
          >
            doc@specter.com.br
          </Link>
        </div>
      </MarketingSection>
    </MarketingShell>
  )
}
