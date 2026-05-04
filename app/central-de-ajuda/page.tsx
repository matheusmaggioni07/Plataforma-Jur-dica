import Link from "next/link"
import type { Metadata } from "next"
import { ChevronRight } from "lucide-react"
import { MarketingShell } from "@/components/marketing/marketing-shell"
import {
  MarketingHero,
  MarketingSection,
} from "@/components/marketing/marketing-hero"

export const metadata: Metadata = {
  title: "Central de ajuda · Specter",
  description:
    "Como começar, como tirar o melhor de cada agente e como falar com o time da Specter.",
}

const TOPICS = [
  {
    label: "Primeiros passos",
    items: [
      {
        title: "Como solicitar acesso à plataforma.",
        body: "Acesso à Specter é feito por convite, com validação da banca pelo nosso time.",
      },
      {
        title: "Como ativar o e-mail profissional do escritório.",
        body: "Domínios institucionais (@bancaadv.com.br, @escritorio.adv.br) recebem prioridade na triagem.",
      },
      {
        title: "Como configurar o escritório no painel administrativo.",
        body: "Áreas, sócios, padrão editorial e biblioteca de jurisprudência da casa.",
      },
    ],
  },
  {
    label: "Operação dos agentes",
    items: [
      {
        title: "Como gerar a primeira peça com Ross.",
        body: "Catálogo, fatos, tribunais alvo, perguntas técnicas e revisão final.",
      },
      {
        title: "Como interpretar o Dashboard de Combate do Harvey.",
        body: "Cinco dimensões investigadas e como cada uma muda a peça.",
      },
      {
        title: "Como usar o Saul ao vivo em audiência.",
        body: "Captura em segundo plano, identificação de orador e mapa de contradições.",
      },
      {
        title: "Como conduzir uma varredura no Sherlock.",
        body: "Tipo de alvo, objetivo da diligência e leitura do dossiê auditável.",
      },
    ],
  },
  {
    label: "Conta e cobrança",
    items: [
      {
        title: "Planos disponíveis.",
        body: "Estrutura por banca, com preços ajustados ao porte do escritório.",
      },
      {
        title: "Adicionar e remover usuários.",
        body: "Sócios, advogados associados, estagiários e usuários administrativos.",
      },
      {
        title: "Faturamento e nota fiscal.",
        body: "Emissão, dados de cobrança e ajuste de regime tributário.",
      },
    ],
  },
  {
    label: "Segurança",
    items: [
      {
        title: "Como funciona o controle de acesso via OAB.",
        body: "Validação ativa do registro junto ao Conselho Federal.",
      },
      {
        title: "Como exportar e excluir dados do escritório.",
        body: "Direitos do titular sob a LGPD aplicados ao tenant da banca.",
      },
      {
        title: "Como denunciar uso indevido.",
        body: "Canal direto com o time de segurança da Specter.",
      },
    ],
  },
]

export default function CentralAjudaPage() {
  return (
    <MarketingShell>
      <MarketingHero
        breadcrumb={[
          { label: "Recursos", href: "/" },
          { label: "Central de ajuda" },
        ]}
        title="Como tirar"
        highlight="o melhor da Specter."
        description="Guias rápidos para começar, materiais sobre cada agente e canais diretos com o nosso time. Se faltar algo, fale com a gente — respondemos em horas, não em dias."
        cta={{ label: "Falar com suporte", href: "mailto:suporte@specter.com.br" }}
      />

      <MarketingSection>
        <div className="flex flex-col gap-16">
          {TOPICS.map((t) => (
            <div key={t.label} className="grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
              <div>
                <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                  {t.label}
                </p>
              </div>
              <ul className="flex flex-col">
                {t.items.map((item) => (
                  <li
                    key={item.title}
                    className="flex items-start justify-between gap-6 border-t border-border/60 py-7 first:border-t-0 first:pt-0"
                  >
                    <div className="flex max-w-[60ch] flex-col gap-2">
                      <h3 className="font-serif text-[20px] leading-[1.18] tracking-[-0.012em] text-foreground">
                        {item.title}
                      </h3>
                      <p className="text-[14.5px] leading-[1.6] text-muted-foreground">
                        {item.body}
                      </p>
                    </div>
                    <ChevronRight
                      className="mt-2 h-4 w-4 shrink-0 text-muted-foreground"
                      strokeWidth={1.5}
                    />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </MarketingSection>

      <MarketingSection tone="ink" className="border-t border-border/60">
        <div className="flex flex-col items-start gap-10 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="max-w-[26ch] font-serif text-[40px] leading-[1.04] tracking-[-0.02em] text-background sm:text-[52px]">
              Não encontrou o que procurava?
            </h2>
            <p className="mt-5 max-w-[44ch] text-[15px] leading-[1.6] text-background/70">
              Nosso time de suporte responde em horas. Para escritórios em
              implantação, há um gerente dedicado.
            </p>
          </div>
          <Link
            href="mailto:suporte@specter.com.br"
            className="inline-flex h-12 items-center rounded-md bg-background px-6 text-[14px] font-medium text-foreground transition-colors hover:bg-background/90"
          >
            suporte@specter.com.br
          </Link>
        </div>
      </MarketingSection>
    </MarketingShell>
  )
}
