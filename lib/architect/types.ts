/**
 * ============================================================================
 *  Architect — Schema de conteúdo do site
 * ============================================================================
 *
 *  A IA gera APENAS este JSON. O HTML profissional é renderizado em código
 *  real (lib/architect/skeletons/*) com Tailwind, animações e layout
 *  garantidos. Isso resolve o problema crônico de modelos free não
 *  conseguirem gerar HTML estilizado consistente.
 * ============================================================================
 */

export interface SiteContent {
  /* ============================== Branding ============================== */
  firmName: string
  /** Inicial usada como sigla decorativa (ex: "M" para "Maggioni"). */
  firmInitial: string
  /** Subtítulo do logo / tagline curta (ex: "Advogados Associados"). */
  firmSubtitle: string

  /* ================================ SEO ================================= */
  metaTitle: string
  metaDescription: string

  /* ================================ Hero ================================ */
  heroEyebrow: string
  heroHeadline: string
  /** Trecho do headline a ser visualmente destacado (italic/cor). */
  heroHighlight: string
  heroSubhead: string
  ctaPrimaryLabel: string
  ctaSecondaryLabel: string

  /* ===================== Trust strip — veículos ========================= */
  trustVehicles: string[]

  /* =============================== Sobre ================================ */
  aboutEyebrow: string
  aboutTitle: string
  aboutBody: string[]
  stats: Array<{ value: string; label: string }>

  /* =============================== Áreas ================================ */
  areasEyebrow: string
  areasTitle: string
  areasIntro?: string
  areas: Array<{
    /** Nome de ícone do Lucide (ex: "scale", "briefcase", "gavel"). */
    icon: string
    title: string
    desc: string
  }>

  /* ============================= Pilares ================================ */
  pillarsEyebrow: string
  pillarsTitle: string
  pillars: Array<{ num: string; title: string; desc: string }>

  /* ============================= Equipe ================================= */
  team?: {
    eyebrow: string
    title: string
    members: Array<{
      name: string
      role: string
      bio: string
      /** URL completa de uma foto profissional do Unsplash. */
      photo: string
    }>
  }

  /* ============================ Depoimentos ============================= */
  testimonials?: {
    eyebrow: string
    title: string
    items: Array<{
      quote: string
      /** Função genérica (ex: "CFO de empresa de tech listada na B3"). */
      author: string
      role: string
    }>
  }

  /* ============================== CTA final ============================= */
  ctaFinalEyebrow: string
  ctaFinalTitle: string
  ctaFinalSubhead: string

  /* ============================== Contato =============================== */
  contact: {
    email?: string
    phone?: string
    city?: string
    address?: string
  }

  /* ============================= Footer ================================= */
  footerTagline: string
  /** Número fictício de inscrição na OAB do escritório. */
  oabNumber: string
}
