/**
 * Catálogo dos planos do Specter.
 *
 * Calibração de preços (abril/2026), com base em mercado real:
 *
 *   Concorrente             Mensal       Cobertura
 *   ─────────────────────  ───────────  ─────────────────────────
 *   Jusbrasil PRO           R$  29       Consulta jurisprudencial
 *   Jusbrasil + JusIA       R$ 138,90    + assistente IA simples
 *   ChatADV (GPT-5)         R$ 197       Chat IA + WhatsApp
 *   Lexter (Laura)          R$ 240+      Redação assistida
 *   Locus.IA (DPA/air-gap)  R$ 480+      IA segura premium
 *
 * Specter entrega 7 módulos com IA generativa de primeira linha
 * (Ross, Harvey, Louis, Saul, Sherlock, Architect, Conselho IA),
 * dashboard de combate jurimétrico, perícia contábil completa,
 * transcrição forense Whisper e investigação patrimonial em
 * fontes públicas BR. Posicionamento: faixa Lexter/Locus.
 */

export type PlanId = "essencial" | "profissional" | "banca" | "enterprise"

export interface PlanFeature {
  label: string
  /** Detalhe pequeno entre parênteses ou tooltip-like (opcional). */
  detail?: string
  /** Marca como "ausente" (riscado). Default: presente. */
  absent?: boolean
}

export interface Plan {
  id: PlanId
  name: string
  /** Frase curta que descreve o público. */
  audience: string
  /** Preço mensal em R$ no plano mensal puro. */
  priceMonthly: number | null
  /** Preço mensal em R$ se contratado anualmente (12x). */
  priceYearly: number | null
  /** Texto livre quando não há preço (Enterprise). */
  pricePlaceholder?: string
  /** CTA principal. */
  ctaLabel: string
  ctaHref: string
  /** Resumo de uma linha logo abaixo do preço. */
  tagline: string
  /** Lista de features visíveis no card. */
  features: PlanFeature[]
  /** Marca o plano como destaque visual (borda escura + badge). */
  highlight?: boolean
  /** Selo opcional (ex.: "Mais escolhido"). */
  badge?: string
}

export const PLANS: Plan[] = [
  {
    id: "essencial",
    name: "Essencial",
    audience: "Advogado solo iniciando a digitalização da banca.",
    priceMonthly: 149,
    priceYearly: 119,
    tagline: "O terminal pessoal de IA jurídica para começar.",
    ctaLabel: "Começar com Essencial",
    ctaHref: "/auth/sign-up?plan=essencial",
    features: [
      { label: "Conselho IA", detail: "chat técnico ilimitado" },
      { label: "Ross — redator forense", detail: "30 peças/mês" },
      { label: "Harvey — calibrador jurimétrico", detail: "10 calibrações/mês" },
      { label: "Saul — transcrição forense", detail: "2 h de áudio/mês" },
      { label: "Exportação Word/PDF (ABNT)" },
      { label: "1 usuário" },
      { label: "Suporte por e-mail" },
      { label: "Louis — perícia contábil", absent: true },
      { label: "Sherlock — investigação patrimonial", absent: true },
      { label: "Architect — sites institucionais", absent: true },
    ],
  },
  {
    id: "profissional",
    name: "Profissional",
    audience: "Advogado com banca ativa, casos complexos, prazo apertado.",
    priceMonthly: 379,
    priceYearly: 299,
    tagline: "Os 7 módulos liberados, sem teto de uso na atividade-fim.",
    ctaLabel: "Assinar Profissional",
    ctaHref: "/auth/sign-up?plan=profissional",
    highlight: true,
    badge: "Mais escolhido",
    features: [
      { label: "Tudo do Essencial, sem limites em:" },
      { label: "Ross — redator forense", detail: "peças ilimitadas" },
      {
        label: "Harvey — calibrador + Dashboard de combate",
        detail: "calibrações ilimitadas",
      },
      { label: "Louis — perícia contábil", detail: "13 módulos de cálculo" },
      { label: "Saul — transcrição forense", detail: "30 h de áudio/mês" },
      {
        label: "Sherlock — investigação patrimonial",
        detail: "20 dossiês/mês",
      },
      { label: "Architect — site institucional", detail: "1 site incluído" },
      { label: "Histórico permanente de peças e dashboards" },
      { label: "Suporte prioritário", detail: "resposta em 4 h úteis" },
      { label: "1 usuário" },
    ],
  },
  {
    id: "banca",
    name: "Banca",
    audience: "Escritório em crescimento, equipe colaborando em casos.",
    priceMonthly: 989,
    priceYearly: 779,
    tagline: "Workspace compartilhado para a equipe operar como um só terminal.",
    ctaLabel: "Assinar Banca",
    ctaHref: "/auth/sign-up?plan=banca",
    features: [
      { label: "Tudo do Profissional, ampliado:" },
      { label: "Saul — transcrição forense", detail: "100 h de áudio/mês" },
      { label: "Sherlock — investigação patrimonial", detail: "ilimitado" },
      { label: "Architect — sites institucionais", detail: "até 3 sites" },
      { label: "Multiusuário", detail: "até 5 advogados" },
      { label: "Workspace compartilhado de peças e dossiês" },
      { label: "Logs de auditoria + relatório LGPD" },
      { label: "Onboarding 1:1 + treinamento da equipe" },
      { label: "Suporte dedicado por WhatsApp" },
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    audience: "Grandes bancas, departamentos jurídicos corporativos.",
    priceMonthly: null,
    priceYearly: null,
    pricePlaceholder: "Sob consulta",
    tagline: "Implementação dedicada, integrações sob medida, SLA contratual.",
    ctaLabel: "Falar com vendas",
    ctaHref: "/contato?topic=enterprise",
    features: [
      { label: "Usuários ilimitados" },
      { label: "SSO", detail: "SAML / Google Workspace" },
      { label: "SLA contratual", detail: "99,9% uptime" },
      { label: "Gerente de conta dedicado" },
      { label: "Customização de prompts e fluxos" },
      {
        label: "Integração com sistemas internos",
        detail: "Astrea, ProJuris, AdvBox e outros",
      },
      { label: "Implantação on-premise opcional" },
      { label: "Treinamento contínuo da equipe" },
      { label: "DPA assinado + revisão de segurança" },
    ],
  },
]

/**
 * Seções da tabela comparativa — uma linha por capacidade,
 * marcando presença/limite por plano. Mantém-se sincronizada
 * com `PLANS[*].features` mas em formato matricial.
 */
export interface ComparisonRow {
  label: string
  values: Record<PlanId, string | true | false>
}

export interface ComparisonSection {
  title: string
  rows: ComparisonRow[]
}

export const COMPARISON: ComparisonSection[] = [
  {
    title: "Inteligência jurídica",
    rows: [
      {
        label: "Conselho IA — chat técnico",
        values: {
          essencial: "Ilimitado",
          profissional: "Ilimitado",
          banca: "Ilimitado",
          enterprise: "Ilimitado",
        },
      },
      {
        label: "Ross — redator forense (peças)",
        values: {
          essencial: "30 / mês",
          profissional: "Ilimitado",
          banca: "Ilimitado",
          enterprise: "Ilimitado",
        },
      },
      {
        label: "Harvey — calibrador jurimétrico",
        values: {
          essencial: "10 / mês",
          profissional: "Ilimitado",
          banca: "Ilimitado",
          enterprise: "Ilimitado",
        },
      },
      {
        label: "Dashboard de combate por magistrado",
        values: {
          essencial: false,
          profissional: true,
          banca: true,
          enterprise: true,
        },
      },
    ],
  },
  {
    title: "Perícia, transcrição e investigação",
    rows: [
      {
        label: "Louis — perícia contábil (13 módulos)",
        values: {
          essencial: false,
          profissional: true,
          banca: true,
          enterprise: true,
        },
      },
      {
        label: "Saul — transcrição forense Whisper",
        values: {
          essencial: "2 h / mês",
          profissional: "30 h / mês",
          banca: "100 h / mês",
          enterprise: "Sob medida",
        },
      },
      {
        label: "Sherlock — investigação patrimonial (dossiês)",
        values: {
          essencial: false,
          profissional: "20 / mês",
          banca: "Ilimitado",
          enterprise: "Ilimitado",
        },
      },
    ],
  },
  {
    title: "Presença digital",
    rows: [
      {
        label: "Architect — sites institucionais",
        values: {
          essencial: false,
          profissional: "1 site",
          banca: "Até 3 sites",
          enterprise: "Ilimitado",
        },
      },
      {
        label: "Domínio próprio + SSL incluso",
        values: {
          essencial: false,
          profissional: true,
          banca: true,
          enterprise: true,
        },
      },
    ],
  },
  {
    title: "Banca e governança",
    rows: [
      {
        label: "Usuários simultâneos",
        values: {
          essencial: "1",
          profissional: "1",
          banca: "Até 5",
          enterprise: "Ilimitado",
        },
      },
      {
        label: "Workspace compartilhado",
        values: {
          essencial: false,
          profissional: false,
          banca: true,
          enterprise: true,
        },
      },
      {
        label: "Logs de auditoria + LGPD",
        values: {
          essencial: false,
          profissional: false,
          banca: true,
          enterprise: true,
        },
      },
      {
        label: "SSO (SAML, Google Workspace)",
        values: {
          essencial: false,
          profissional: false,
          banca: false,
          enterprise: true,
        },
      },
      {
        label: "SLA contratual",
        values: {
          essencial: false,
          profissional: false,
          banca: false,
          enterprise: "99,9%",
        },
      },
    ],
  },
  {
    title: "Suporte e onboarding",
    rows: [
      {
        label: "Canal de suporte",
        values: {
          essencial: "E-mail",
          profissional: "Prioritário · 4 h úteis",
          banca: "WhatsApp dedicado",
          enterprise: "Gerente de conta",
        },
      },
      {
        label: "Onboarding personalizado",
        values: {
          essencial: false,
          profissional: false,
          banca: true,
          enterprise: true,
        },
      },
      {
        label: "Treinamento da equipe",
        values: {
          essencial: false,
          profissional: false,
          banca: true,
          enterprise: "Contínuo",
        },
      },
    ],
  },
]

/** Perguntas frequentes — calibração honesta, sem letra miúda. */
export const FAQ: { q: string; a: string }[] = [
  {
    q: "Posso trocar de plano depois?",
    a: "Sim. Upgrades são pró-rata na hora — você paga apenas a diferença proporcional ao restante do ciclo. Downgrades passam a valer no próximo ciclo. Nada é perdido: histórico de peças, dashboards e dossiês permanece intacto.",
  },
  {
    q: "O plano anual realmente economiza?",
    a: "O anual aplica desconto fixo de aproximadamente 21% sobre 12 meses do plano mensal equivalente. No Profissional, a economia anual é de R$ 960. Você paga em 12x sem juros no cartão ou em parcela única via Pix com 5% adicional de desconto.",
  },
  {
    q: "Como funciona o limite de peças e calibrações?",
    a: "O contador é mensal por usuário e reseta no aniversário da assinatura. Se você atinge o teto, pode comprar pacotes avulsos (R$ 6 por peça extra no Essencial) ou subir para o Profissional, que é ilimitado nessas linhas.",
  },
  {
    q: "Vocês treinam a IA com os meus dados?",
    a: "Não. Nada do que você gera no Specter é usado para treinar modelos. Suas peças, dossiês, transcrições e dashboards ficam isolados na sua conta, com Row Level Security no Supabase e criptografia em trânsito e em repouso. Planos Banca e Enterprise vêm com DPA assinado.",
  },
  {
    q: "Tem teste grátis?",
    a: "Sim — 7 dias do plano Profissional liberado integralmente, sem cartão, sem letra miúda. Se preferir, agende uma demonstração de 30 minutos com nosso time pelo botão Solicitar demonstração.",
  },
  {
    q: "Posso cancelar quando quiser?",
    a: "Sim, sem multa. Cancelamento é por dentro do dashboard, em dois cliques. O acesso permanece liberado até o fim do ciclo já pago. Exportação completa de peças e dossiês fica disponível por mais 60 dias após o cancelamento.",
  },
]
