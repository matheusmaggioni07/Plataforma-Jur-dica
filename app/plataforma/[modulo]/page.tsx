import Link from "next/link"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { ChevronRight } from "lucide-react"
import { MarketingShell } from "@/components/marketing/marketing-shell"
import {
  MarketingHero,
  MarketingSection,
} from "@/components/marketing/marketing-hero"
import { ProductMockup } from "@/components/marketing/product-mockup"
import {
  PLATFORM_MODULES,
  getPlatformModule,
} from "@/lib/site-pages/platform"

/**
 * Rota dinâmica: uma página de produto editorial por módulo da plataforma.
 *  /plataforma/ross, /plataforma/harvey, ...
 *
 * Cada página segue o mesmo template que harvey.ai/platform/assistant:
 *  Hero (breadcrumb + título + CTA + descrição)
 *  Mockup do produto (recriação da casca em React)
 *  Capacidades (3 cards)
 *  Workflow (passos numerados)
 *  Spec sheet (pares label/value)
 *  Outros módulos (CTA cruzado)
 *  CTA final
 */

export function generateStaticParams() {
  return PLATFORM_MODULES.map((m) => ({ modulo: m.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ modulo: string }>
}): Promise<Metadata> {
  const { modulo } = await params
  const m = getPlatformModule(modulo)
  if (!m) return { title: "Specter" }
  return {
    title: `${m.name} — ${m.category} · Specter`,
    description: m.heroDescription,
  }
}

export default async function PlatformModulePage({
  params,
}: {
  params: Promise<{ modulo: string }>
}) {
  const { modulo } = await params
  const m = getPlatformModule(modulo)
  if (!m) notFound()

  // Sherlock é o único módulo dark — usa variant ink no mockup.
  const mockupVariant: "cream" | "ink" =
    m.slug === "sherlock" ? "ink" : "cream"

  // Lista de outros módulos para o cross-sell ao final.
  const others = PLATFORM_MODULES.filter((x) => x.slug !== m.slug).slice(0, 3)

  return (
    <MarketingShell>
      <MarketingHero
        breadcrumb={[
          { label: "Plataforma", href: "/" },
          { label: m.name },
        ]}
        title={m.heroTitle}
        highlight={m.heroHighlight}
        description={m.heroDescription}
        cta={{ label: "Solicitar demonstração", href: "/signup" }}
      />

      {/* Mockup do produto — abaixo do hero, antes da intro. */}
      <section className="border-b border-border/60 bg-secondary/40">
        <div className="mx-auto w-full max-w-[1320px] px-6 py-16 lg:px-10 lg:py-24">
          <ProductMockup
            moduleName={m.name}
            moduleNumeral={m.numeral}
            moduleCategory={m.category}
            heroLine={m.heroTitle}
            highlight={m.heroHighlight}
            variant={mockupVariant}
          />
        </div>
      </section>

      {/* Intro editorial */}
      <MarketingSection>
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <p className="text-[12px] uppercase tracking-[0.22em] text-muted-foreground">
            Visão geral
          </p>
          <p className="max-w-[60ch] text-pretty text-[20px] leading-[1.55] text-foreground/90 md:text-[22px]">
            {m.intro}
          </p>
        </div>
      </MarketingSection>

      {/* Capacidades */}
      <MarketingSection className="border-t border-border/60">
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <h2 className="font-serif text-[36px] leading-[1.05] tracking-[-0.02em] text-foreground sm:text-[44px]">
            Capacidades.
          </h2>
          <ul className="grid gap-10 sm:grid-cols-3 lg:grid-cols-3">
            {m.capabilities.map((c, i) => (
              <li
                key={c.title}
                className="flex flex-col gap-4 border-t border-border/60 pt-6"
              >
                <span className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="font-serif text-[22px] leading-[1.18] tracking-[-0.012em] text-foreground">
                  {c.title}
                </h3>
                <p className="text-[15px] leading-[1.6] text-muted-foreground">
                  {c.description}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </MarketingSection>

      {/* Workflow */}
      <MarketingSection tone="ink" className="border-t border-border/60">
        <div className="grid gap-12 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-background/55">
              Como funciona
            </p>
            <h2 className="mt-5 font-serif text-[36px] leading-[1.05] tracking-[-0.02em] text-background sm:text-[44px]">
              Do primeiro clique
              <br />
              <span className="text-background/55">à entrega final.</span>
            </h2>
          </div>
          <ol className="flex flex-col">
            {m.workflow.map((step) => (
              <li
                key={step.number}
                className="grid grid-cols-[80px_1fr] items-baseline gap-6 border-t border-background/15 py-7 first:border-t-0 first:pt-0"
              >
                <span className="font-serif text-[28px] leading-none tracking-[-0.012em] text-background/65">
                  {step.number}
                </span>
                <div>
                  <h3 className="font-serif text-[20px] leading-[1.18] text-background">
                    {step.title}
                  </h3>
                  <p className="mt-2 max-w-[58ch] text-[15px] leading-[1.6] text-background/70">
                    {step.description}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </MarketingSection>

      {/* Spec sheet */}
      <MarketingSection className="border-t border-border/60">
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <h2 className="font-serif text-[36px] leading-[1.05] tracking-[-0.02em] text-foreground sm:text-[44px]">
            Em uma linha.
          </h2>
          <dl className="grid gap-6 sm:grid-cols-2 lg:grid-cols-2">
            {m.specs.map((s) => (
              <div
                key={s.label}
                className="flex flex-col gap-1 border-t border-border/60 pt-5"
              >
                <dt className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                  {s.label}
                </dt>
                <dd className="font-serif text-[22px] tracking-[-0.012em] text-foreground">
                  {s.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </MarketingSection>

      {/* Cross-sell de outros módulos */}
      <MarketingSection className="border-t border-border/60">
        <div className="flex flex-col gap-10">
          <h2 className="font-serif text-[36px] leading-[1.05] tracking-[-0.02em] text-foreground sm:text-[44px]">
            Outros módulos da plataforma.
          </h2>
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((o) => (
              <li key={o.slug}>
                <Link
                  href={`/plataforma/${o.slug}`}
                  className="group flex h-full flex-col justify-between gap-8 rounded-xl border border-border bg-card p-7 transition-colors hover:border-foreground/40"
                >
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                      Módulo {o.numeral} · {o.category}
                    </p>
                    <h3 className="mt-4 font-serif text-[26px] leading-[1.1] tracking-[-0.012em] text-foreground">
                      {o.name}
                    </h3>
                    <p className="mt-3 text-[14.5px] leading-[1.55] text-muted-foreground">
                      {o.tagline}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[12px] uppercase tracking-[0.22em] text-foreground/75 transition-colors group-hover:text-foreground">
                    Explorar
                    <ChevronRight className="h-3.5 w-3.5" strokeWidth={1.5} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </MarketingSection>

      {/* CTA final */}
      <MarketingSection tone="ink" className="border-t border-border/60">
        <div className="flex flex-col items-start gap-10 lg:flex-row lg:items-end lg:justify-between">
          <h2 className="max-w-[18ch] font-serif text-[44px] leading-[1.04] tracking-[-0.02em] text-background sm:text-[60px]">
            Coloque {m.name} na sua banca.
          </h2>
          <Link
            href="/signup"
            className="inline-flex h-12 items-center rounded-md bg-background px-6 text-[14px] font-medium text-foreground transition-colors hover:bg-background/90"
          >
            Solicitar demonstração
          </Link>
        </div>
      </MarketingSection>
    </MarketingShell>
  )
}
