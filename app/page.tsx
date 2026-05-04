import { SiteHeader } from "@/components/site-header"
import { Hero } from "@/components/hero"
import { IntroStatement } from "@/components/intro-statement"
import { Solutions } from "@/components/solutions"
import { Stats } from "@/components/stats"
import { Features } from "@/components/features"
import { SpecterAgents } from "@/components/specter-agents"
import { Testimonial } from "@/components/testimonial"
import { Security } from "@/components/security"
import { Manifesto } from "@/components/manifesto"
import { CtaFinal } from "@/components/cta-final"
import { SiteFooter } from "@/components/site-footer"

/**
 * Landing Specter — composição editorial estilo harvey.ai homepage.
 *
 *  Cadência de seções:
 *    1. Hero (ink + vídeo)    — capa cinematográfica full-bleed
 *    2. IntroStatement (cream)— frase serifada two-tone proposta editorial
 *    3. Solutions (cream)     — palavras gigantes rotativas
 *    4. Stats (ink)           — métricas em números enormes
 *    5. Features (cream)      — 6 produtos em grid editorial
 *    6. Specter Agents (cream)— Conselho que orquestra os agentes
 *    7. Testimonial (cream)   — citação grande + foto retrato
 *    8. Security (ink)        — selos de conformidade
 *    9. Manifesto (cream)     — manifesto institucional
 *   10. CTA + Footer (ink)    — banda escura final
 */
/**
 * JSON-LD estruturado servido pelo Next.js no HTML inicial. Esses dois
 * blocos (Organization + WebSite) são o que faz o Google entender que
 * "Specter" é uma marca, mostrar o knowledge panel à direita e
 * exibir o sitelinks search box nos resultados — exatamente como a
 * Harvey, Westlaw e LexisNexis fazem.
 */
const ORGANIZATION_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Specter",
  legalName: "Specter Inteligência Jurídica",
  url: "https://specter.ia.br",
  logo: "https://specter.ia.br/specter-icon.png",
  description:
    "Inteligência artificial jurídica personalizada para escritórios de advocacia e equipes jurídicas corporativas líderes em todo o mundo.",
  sameAs: [] as string[],
}

const WEBSITE_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Specter",
  url: "https://specter.ia.br",
  inLanguage: "pt-BR",
  publisher: {
    "@type": "Organization",
    name: "Specter",
  },
}

export default function Page() {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-background text-foreground">
      {/* Schema.org — injetado via dangerouslySetInnerHTML por ser a
          forma recomendada pelo Google e suportada pelo Next.js para
          dados estruturados estáticos. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(ORGANIZATION_JSON_LD),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(WEBSITE_JSON_LD) }}
      />
      <SiteHeader />
      <main>
        <Hero />
        <IntroStatement />
        <Solutions />
        <Stats />
        <Features />
        <SpecterAgents />
        <Testimonial />
        <Security />
        <Manifesto />
        <CtaFinal />
      </main>
      <SiteFooter />
    </div>
  )
}
