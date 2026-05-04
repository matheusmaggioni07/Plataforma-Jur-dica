import Link from "next/link"
import type { Metadata } from "next"
import { ArrowUpRight } from "lucide-react"
import { MarketingShell } from "@/components/marketing/marketing-shell"
import {
  MarketingHero,
  MarketingSection,
} from "@/components/marketing/marketing-hero"

export const metadata: Metadata = {
  title: "Documentação · Specter",
  description:
    "Referência técnica da Specter: agentes, painel administrativo, integrações via API, automações e deployment do Architect.",
}

/**
 * Documentação institucional no estilo harvey.ai/docs:
 *
 *  - Hero austero seguindo o padrão MarketingHero usado nas demais páginas
 *  - Seções por categoria com lista de artigos (titulo + body)
 *  - Cada artigo é um link silencioso (placeholder href="#") porque o
 *    conteúdo final virá de um portal Mintlify/Notion no domínio
 *    docs.specter.com.br. A estrutura aqui já antecipa o IA da doc.
 *  - Bloco final aponta para o GitHub privado do time de engenharia
 *    para parceiros integradores.
 */

const SECTIONS = [
  {
    label: "Plataforma",
    description:
      "Como o ecossistema Specter funciona em produção, do login OAB ao orquestrador Conselho.",
    articles: [
      {
        title: "Arquitetura do Conselho.",
        body: "O orquestrador que coordena Ross, Harvey, Louis, Saul e Sherlock numa única tese.",
      },
      {
        title: "Ciclo de vida de um pedido.",
        body: "Da gravação ao protocolo: como cada agente herda o contexto da peça anterior.",
      },
      {
        title: "Modelo de tenant por banca.",
        body: "Isolamento de dados, padrão editorial e biblioteca de jurisprudência da casa.",
      },
    ],
  },
  {
    label: "Agentes",
    description:
      "Manuais técnicos, parâmetros e janelas de operação de cada inteligência.",
    articles: [
      {
        title: "Ross — Redator forense.",
        body: "Catálogo de peças, prompts editoriais e fluxo de revisão pela banca.",
      },
      {
        title: "Harvey — Calibrador jurimétrico.",
        body: "Cinco dimensões investigadas, score de combate e ajuste fino da tese.",
      },
      {
        title: "Louis — Perícia contábil.",
        body: "Pipeline de leitura de extratos, conciliação e laudo auditável.",
      },
      {
        title: "Saul — Inteligência sensorial.",
        body: "Captura ao vivo, identificação de orador e mapa de contradições em audiência.",
      },
      {
        title: "Sherlock — Inteligência investigativa.",
        body: "Tipos de alvo, fontes consultadas e regras de cadeia de custódia do dossiê.",
      },
      {
        title: "Architect — Sites institucionais.",
        body: "Templates jurídicos, deploy, domínio próprio e edição editorial.",
      },
    ],
  },
  {
    label: "Painel administrativo",
    description:
      "Configuração da banca, controle de acesso e relatórios para sócios e gestão.",
    articles: [
      {
        title: "Cadastro do escritório.",
        body: "Áreas de atuação, sócios, advogados associados e estagiários.",
      },
      {
        title: "Permissões e papéis.",
        body: "Sócio, associado, estagiário, financeiro e revisor — escopo de cada um.",
      },
      {
        title: "Relatórios de produção.",
        body: "Volume de peças, taxa de aceite, audiências assistidas e diligências.",
      },
    ],
  },
  {
    label: "API e integrações",
    description:
      "Para escritórios com TI dedicada que queiram conectar Specter a sistemas internos.",
    articles: [
      {
        title: "Autenticação OAuth 2.0.",
        body: "Como gerar tokens por banca e por usuário, com escopos e expiração.",
      },
      {
        title: "Webhooks.",
        body: "Eventos disparados a cada peça gerada, audiência analisada e dossiê concluído.",
      },
      {
        title: "Endpoints REST.",
        body: "Catálogo completo dos recursos expostos, com exemplos em cURL e TypeScript.",
      },
      {
        title: "Single Sign-On (SSO).",
        body: "Integração com Microsoft Entra, Google Workspace e Okta.",
      },
    ],
  },
] as const

export default function DocumentacaoPage() {
  return (
    <MarketingShell>
      <MarketingHero
        breadcrumb={[
          { label: "Recursos", href: "/" },
          { label: "Documentação" },
        ]}
        title="Documentação"
        highlight="técnica."
        description="Referência completa da plataforma Specter: arquitetura dos agentes, painel administrativo, API e integrações. Manuais densos, escritos para advogados, sócios e times de TI."
        cta={{ label: "Falar com engenharia", href: "mailto:eng@specter.com.br" }}
      />

      {SECTIONS.map((section, idx) => (
        <MarketingSection
          key={section.label}
          className={idx > 0 ? "border-t border-border/60" : undefined}
        >
          <div className="grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                {String(idx + 1).padStart(2, "0")} — {section.label}
              </p>
              <p className="mt-5 max-w-[34ch] text-[14.5px] leading-[1.6] text-muted-foreground">
                {section.description}
              </p>
            </div>
            <ul className="flex flex-col">
              {section.articles.map((a) => (
                <li
                  key={a.title}
                  className="flex items-start justify-between gap-6 border-t border-border/60 py-7 first:border-t-0 first:pt-0"
                >
                  <div className="flex max-w-[60ch] flex-col gap-2">
                    <h3 className="font-serif text-[20px] leading-[1.18] tracking-[-0.012em] text-foreground">
                      {a.title}
                    </h3>
                    <p className="text-[14.5px] leading-[1.6] text-muted-foreground">
                      {a.body}
                    </p>
                  </div>
                  <ArrowUpRight
                    className="mt-2 h-4 w-4 shrink-0 text-muted-foreground"
                    strokeWidth={1.5}
                  />
                </li>
              ))}
            </ul>
          </div>
        </MarketingSection>
      ))}

      <MarketingSection tone="ink" className="border-t border-border/60">
        <div className="flex flex-col items-start gap-10 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="max-w-[28ch] font-serif text-[40px] leading-[1.04] tracking-[-0.02em] text-background sm:text-[52px]">
              É integrador ou parceiro de tecnologia?
            </h2>
            <p className="mt-5 max-w-[44ch] text-[15px] leading-[1.6] text-background/70">
              Solicite acesso ao portal técnico da Specter. Recebem
              documentação avançada, sandbox e SDKs em TypeScript e Python.
            </p>
          </div>
          <Link
            href="mailto:eng@specter.com.br"
            className="inline-flex h-12 items-center rounded-md bg-background px-6 text-[14px] font-medium text-foreground transition-colors hover:bg-background/90"
          >
            eng@specter.com.br
          </Link>
        </div>
      </MarketingSection>
    </MarketingShell>
  )
}
