import Link from "next/link"
import type { Metadata } from "next"
import { MarketingShell } from "@/components/marketing/marketing-shell"
import {
  MarketingHero,
  MarketingSection,
} from "@/components/marketing/marketing-hero"

export const metadata: Metadata = {
  title: "Segurança · Specter",
  description:
    "Como Specter protege dados sigilosos da banca: criptografia ponta a ponta, controle de acesso via OAB e conformidade LGPD/ISO/CNJ.",
}

const PILLARS = [
  {
    title: "Criptografia ponta a ponta",
    body: "Dados em trânsito e em repouso protegidos por criptografia padrão da indústria. Cada banca opera em tenant isolado, com chaves segregadas.",
  },
  {
    title: "Controle de acesso via OAB",
    body: "Validação ativa do registro do advogado junto ao Conselho Federal. Login bloqueia automaticamente registros suspensos ou em irregularidade.",
  },
  {
    title: "Auditoria contínua",
    body: "Toda ação no painel é registrada com timestamp, usuário, IP e contexto. Logs imutáveis, exportáveis sob demanda.",
  },
  {
    title: "Privacidade por desenho",
    body: "Saul descarta áudios após análise. Sherlock só consulta fontes públicas e auditáveis. Nada é treinado com dados confidenciais da banca.",
  },
]

const CERTIFICATIONS = [
  {
    name: "LGPD",
    body: "Aderência total à Lei Geral de Proteção de Dados, com DPO designado e canal direto para titulares.",
  },
  {
    name: "Provimento 205 do CNJ",
    body: "Conformidade com o regulamento do CNJ para uso de IA generativa no Judiciário.",
  },
  {
    name: "ISO 27001",
    body: "Gestão de segurança da informação no padrão internacional, com revisão e auditoria recorrentes.",
  },
  {
    name: "Soberania BR",
    body: "Infraestrutura em território nacional. Dados confidenciais nunca alimentam modelos de terceiros.",
  },
]

export default function SegurancaPage() {
  return (
    <MarketingShell>
      <MarketingHero
        breadcrumb={[
          { label: "Recursos", href: "/" },
          { label: "Segurança" },
        ]}
        title="Segurança e controles"
        highlight="de nível empresarial."
        description="Specter atende aos mais altos padrões da indústria de segurança e conformidade. Conformidade LGPD, criptografia ponta a ponta, registros de auditoria e controle de acesso via OAB — incluídos por padrão."
        cta={{ label: "Solicitar relatório técnico", href: "mailto:seguranca@specter.com.br" }}
      />

      {/* Pilares */}
      <MarketingSection>
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <h2 className="font-serif text-[36px] leading-[1.05] tracking-[-0.02em] text-foreground sm:text-[44px]">
            Quatro pilares.
          </h2>
          <ul className="grid gap-10 sm:grid-cols-2">
            {PILLARS.map((p, i) => (
              <li
                key={p.title}
                className="flex flex-col gap-4 border-t border-border/60 pt-6"
              >
                <span className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="font-serif text-[22px] leading-[1.18] tracking-[-0.012em] text-foreground">
                  {p.title}
                </h3>
                <p className="text-[14.5px] leading-[1.6] text-muted-foreground">
                  {p.body}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </MarketingSection>

      {/* Certificações */}
      <MarketingSection tone="ink" className="border-t border-border/60">
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-background/55">
              Conformidade
            </p>
            <h2 className="mt-5 font-serif text-[36px] leading-[1.05] tracking-[-0.02em] text-background sm:text-[44px]">
              Selos e padrões.
            </h2>
          </div>
          <ul className="grid gap-8 sm:grid-cols-2">
            {CERTIFICATIONS.map((c) => (
              <li
                key={c.name}
                className="flex flex-col gap-3 border-t border-background/15 pt-6"
              >
                <h3 className="font-serif text-[22px] leading-[1.18] tracking-[-0.012em] text-background">
                  {c.name}
                </h3>
                <p className="text-[14.5px] leading-[1.6] text-background/70">
                  {c.body}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </MarketingSection>

      <MarketingSection className="border-t border-border/60">
        <div className="flex flex-col items-start gap-10 lg:flex-row lg:items-end lg:justify-between">
          <h2 className="max-w-[26ch] font-serif text-[40px] leading-[1.04] tracking-[-0.02em] text-foreground sm:text-[52px]">
            Documentos para o seu time de TI.
          </h2>
          <Link
            href="mailto:seguranca@specter.com.br"
            className="inline-flex h-12 items-center rounded-md bg-foreground px-6 text-[14px] font-medium text-background transition-colors hover:bg-foreground/90"
          >
            seguranca@specter.com.br
          </Link>
        </div>
      </MarketingSection>
    </MarketingShell>
  )
}
