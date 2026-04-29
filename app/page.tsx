import { SiteHeader } from "@/components/site-header"
import { Hero } from "@/components/hero"
import { Solutions } from "@/components/solutions"
import { Stats } from "@/components/stats"
import { Features } from "@/components/features"
import { Testimonial } from "@/components/testimonial"
import { Security } from "@/components/security"
import { Manifesto } from "@/components/manifesto"
import { CtaFinal } from "@/components/cta-final"
import { SiteFooter } from "@/components/site-footer"

/**
 * Landing Specter — composição editorial estilo harvey.ai.
 *
 *  Cadência de seções:
 *    1. Hero (cream)        — manchete editorial + foto
 *    2. Solutions (cream)   — palavras gigantes rotativas
 *    3. Stats (ink)         — métricas em números enormes
 *    4. Features (cream)    — 6 produtos em grid editorial
 *    5. Testimonial (cream) — citação grande + foto retrato
 *    6. Security (ink)      — selos de conformidade
 *    7. Manifesto (cream)   — manifesto institucional
 *    8. CTA + Footer (ink)  — banda escura final
 */
export default function Page() {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-background text-foreground">
      <SiteHeader />
      <main>
        <Hero />
        <Solutions />
        <Stats />
        <Features />
        <Testimonial />
        <Security />
        <Manifesto />
        <CtaFinal />
      </main>
      <SiteFooter />
    </div>
  )
}
