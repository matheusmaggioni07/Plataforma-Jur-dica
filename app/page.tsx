import { SiteNav } from "@/components/site/nav"
import { Hero } from "@/components/site/hero"
import { Manifesto } from "@/components/site/manifesto"
import { Features } from "@/components/site/features"
import { Workflow } from "@/components/site/workflow"
import { Testimonials } from "@/components/site/testimonials"
import { CtaFinal } from "@/components/site/cta-final"
import { SiteFooter } from "@/components/site/footer"

export default function Home() {
  return (
    <main className="relative min-h-screen overflow-x-hidden bg-background text-foreground">
      <SiteNav />
      <Hero />
      <Manifesto />
      <Features />
      <Workflow />
      <Testimonials />
      <CtaFinal />
      <SiteFooter />
    </main>
  )
}
