/**
 * ============================================================================
 *  Architect — Sanitização de conteúdo
 * ============================================================================
 *
 *  Recebe um SiteContent parcial (vindo da IA OU vazio) + os campos do form
 *  e devolve um SiteContent COMPLETO, com defaults razoáveis derivados do
 *  próprio input. Isso permite renderizar um site coerente mesmo quando a
 *  IA está indisponível, lenta ou retornou JSON parcial.
 *
 *  Importável tanto no Route Handler (server) quanto no Architect page
 *  (client) — a função é pura, sem dependências de Node ou browser.
 * ============================================================================
 */

import type { SiteContent } from "./types"
import type { ArchitectInput } from "./templates"

export function sanitizeContent(
  data: Partial<SiteContent>,
  input: ArchitectInput,
): SiteContent {
  const initial =
    (data.firmInitial && data.firmInitial[0]) ??
    input.firmName.trim()[0]?.toUpperCase() ??
    "A"

  return {
    firmName: data.firmName ?? input.firmName,
    firmInitial: initial,
    firmSubtitle: data.firmSubtitle ?? "Advogados Associados",

    metaTitle: data.metaTitle ?? `${input.firmName} — Advocacia de elite`,
    metaDescription:
      data.metaDescription ??
      `${input.firmName} é uma banca de advocacia especializada em ${input.areas || "direito empresarial"}.`,

    heroEyebrow: data.heroEyebrow ?? "ADVOCACIA EMPRESARIAL",
    heroHeadline: data.heroHeadline ?? "Decisões à altura.",
    heroHighlight: data.heroHighlight ?? "altura",
    heroSubhead:
      data.heroSubhead ??
      `Estratégia jurídica de elite para ${input.audience || "decisores corporativos"}.`,
    ctaPrimaryLabel: data.ctaPrimaryLabel ?? "Falar com a banca",
    ctaSecondaryLabel: data.ctaSecondaryLabel ?? "Conhecer áreas",

    trustVehicles:
      data.trustVehicles && data.trustVehicles.length >= 3
        ? data.trustVehicles
        : ["VALOR ECONÔMICO", "MIGALHAS", "JOTA", "CONJUR", "LATIN LAWYER"],

    aboutEyebrow: data.aboutEyebrow ?? "A BANCA",
    aboutTitle: data.aboutTitle ?? "Tradição em decisões críticas.",
    aboutBody:
      data.aboutBody && data.aboutBody.length > 0
        ? data.aboutBody
        : [
            `${input.firmName} reúne advogados de carreira sólida em direito ${input.areas || "empresarial"}.`,
            "Atuamos com método: cada caso recebe diagnóstico técnico, estratégia documentada e execução rastreável.",
          ],
    stats:
      data.stats && data.stats.length >= 2
        ? data.stats
        : [
            { value: "20+", label: "Anos de atuação" },
            { value: "+R$ 2bi", label: "Em teses vitoriosas" },
            { value: "98%", label: "Taxa de sucesso" },
          ],

    areasEyebrow: data.areasEyebrow ?? "01 / EXPERTISE",
    areasTitle: data.areasTitle ?? "Áreas de atuação",
    areasIntro: data.areasIntro,
    areas:
      data.areas && data.areas.length >= 3
        ? data.areas
        : [
            { icon: "scale", title: "Direito Empresarial", desc: "Estruturação societária e contratos complexos." },
            { icon: "briefcase", title: "Tributário", desc: "Planejamento e contencioso tributário estratégico." },
            { icon: "gavel", title: "Contencioso", desc: "Litígio cível e empresarial em todas as instâncias." },
            { icon: "users", title: "Trabalhista", desc: "Defesa estratégica em reclamações e ações coletivas." },
            { icon: "landmark", title: "Regulatório", desc: "Compliance e relacionamento com órgãos reguladores." },
            { icon: "file-text", title: "Consultivo", desc: "Pareceres e suporte jurídico continuado." },
          ],

    pillarsEyebrow: data.pillarsEyebrow ?? "MÉTODO",
    pillarsTitle: data.pillarsTitle ?? "Como entregamos resultado.",
    pillars:
      data.pillars && data.pillars.length >= 2
        ? data.pillars
        : [
            { num: "01", title: "Diagnóstico técnico", desc: "Mapeamos o caso em 360º antes de qualquer mensagem ao mercado ou ao juízo." },
            { num: "02", title: "Estratégia documentada", desc: "Memorando interno com cenários, riscos e plano de execução." },
            { num: "03", title: "Execução rastreável", desc: "Cliente acompanha cada movimento com prazos, decisões e métricas." },
          ],

    team: data.team,
    testimonials: data.testimonials,

    ctaFinalEyebrow: data.ctaFinalEyebrow ?? "PRÓXIMO PASSO",
    ctaFinalTitle: data.ctaFinalTitle ?? "Pronto para decisões à altura.",
    ctaFinalSubhead:
      data.ctaFinalSubhead ??
      "Agende uma reunião confidencial. Diagnóstico em até 48 horas.",

    contact: {
      email: data.contact?.email ?? input.contactEmail ?? "contato@example.com.br",
      phone: data.contact?.phone ?? input.contactPhone ?? "(11) 3000-0000",
      city: data.contact?.city ?? input.contactCity ?? "São Paulo",
      address: data.contact?.address,
    },

    footerTagline:
      data.footerTagline ??
      `${input.firmName} — advocacia de alta intensidade técnica.`,
    oabNumber: data.oabNumber ?? "OAB/SP 12.345",
  }
}
