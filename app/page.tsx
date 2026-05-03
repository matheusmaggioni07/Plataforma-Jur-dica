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
export default function Page() {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-background text-foreground">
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
