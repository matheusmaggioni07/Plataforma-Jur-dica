import { SiteHeader } from "@/components/site-header"
import { Hero } from "@/components/hero"
import { Features } from "@/components/features"
import { Intelligence } from "@/components/intelligence"
import { Manifesto } from "@/components/manifesto"
import { FinalCta } from "@/components/final-cta"
import { SiteFooter } from "@/components/site-footer"

export default function Page() {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-background text-foreground">
      <SiteHeader />
      <main>
        <Hero />
        <Features />
        <Intelligence />
        <Manifesto />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  )
}
