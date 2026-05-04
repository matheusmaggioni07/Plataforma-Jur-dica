import Link from "next/link"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { ChevronRight } from "lucide-react"
import { MarketingShell } from "@/components/marketing/marketing-shell"
import {
  MarketingHero,
  MarketingSection,
} from "@/components/marketing/marketing-hero"
import { SOLUTIONS, getSolution } from "@/lib/site-pages/solutions"
import {
  PLATFORM_MODULES,
  getPlatformModule,
} from "@/lib/site-pages/platform"

/**
 * Rota dinâmica das páginas de Soluções: uma página por perfil de cliente.
 * Cada página apresenta a tese da Specter para aquele perfil + métricas
 * + os módulos da plataforma especialmente recomendados para o caso.
 */

export function generateStaticParams() {
  return SOLUTIONS.map((s) => ({ slug: s.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const s = getSolution(slug)
  if (!s) return { title: "Specter" }
  return {
    title: `${s.name} · Specter`,
    description: s.heroDescription,
  }
}

export default async function SolutionPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const s = getSolution(slug)
  if (!s) notFound()

  const recommended = s.recommendedModules
    .map((id) => getPlatformModule(id))
    .filter((m): m is NonNullable<typeof m> => Boolean(m))

  const otherSolutions = SOLUTIONS.filter((x) => x.slug !== s.slug)

  return (
    <MarketingShell>
      <MarketingHero
        breadcrumb={[
          { label: "Soluções", href: "/" },
          { label: s.name },
        ]}
        title={s.heroTitle}
        highlight={s.heroHighlight}
        description={s.heroDescription}
        cta={{ label: "Solicitar demonstração", href: "/signup" }}
      />

      {/* Métricas em barra escura */}
      <MarketingSection tone="ink">
        <ul className="grid gap-10 sm:grid-cols-3">
          {s.metrics.map((m) => (
            <li
              key={m.label}
              className="flex flex-col gap-3 border-t border-background/15 pt-6"
            >
              <span className="font-serif text-[44px] leading-none tracking-[-0.02em] text-background sm:text-[64px]">
                {m.value}
              </span>
              <span className="text-[12px] uppercase tracking-[0.22em] text-background/60">
                {m.label}
              </span>
            </li>
          ))}
        </ul>
      </MarketingSection>

      {/* Intro editorial */}
      <MarketingSection className="border-t border-border/60">
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <p className="text-[12px] uppercase tracking-[0.22em] text-muted-foreground">
            Visão geral
          </p>
          <p className="max-w-[60ch] text-pretty text-[20px] leading-[1.55] text-foreground/90 md:text-[22px]">
            {s.intro}
          </p>
        </div>
      </MarketingSection>

      {/* Pilares */}
      <MarketingSection className="border-t border-border/60">
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <h2 className="font-serif text-[36px] leading-[1.05] tracking-[-0.02em] text-foreground sm:text-[44px]">
            O que muda na banca.
          </h2>
          <ul className="grid gap-10 sm:grid-cols-3">
            {s.pillars.map((p, i) => (
              <li
                key={p.title}
                className="flex flex-col gap-4 border-t border-border/60 pt-6"
              >
                <span className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="font-serif text-[22px] leading-[1.18] tracking-[-0.012em] text-foreground">
                  {p.title}
                </h3>
                <p className="text-[15px] leading-[1.6] text-muted-foreground">
                  {p.description}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </MarketingSection>

      {/* Módulos recomendados */}
      <MarketingSection className="border-t border-border/60">
        <div className="flex flex-col gap-10">
          <div className="flex flex-col gap-4 lg:max-w-[60ch]">
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
              Módulos recomendados
            </p>
            <h2 className="font-serif text-[36px] leading-[1.05] tracking-[-0.02em] text-foreground sm:text-[44px]">
              Os agentes que fazem essa banca decolar.
            </h2>
          </div>
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {recommended.map((m) => (
              <li key={m.slug}>
                <Link
                  href={`/plataforma/${m.slug}`}
                  className="group flex h-full flex-col justify-between gap-8 rounded-xl border border-border bg-card p-6 transition-colors hover:border-foreground/40"
                >
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                      Módulo {m.numeral}
                    </p>
                    <h3 className="mt-3 font-serif text-[22px] leading-[1.1] tracking-[-0.012em] text-foreground">
                      {m.name}
                    </h3>
                    <p className="mt-3 text-[13.5px] leading-[1.55] text-muted-foreground">
                      {m.tagline}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-foreground/75 transition-colors group-hover:text-foreground">
                    Conhecer
                    <ChevronRight className="h-3 w-3" strokeWidth={1.5} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </MarketingSection>

      {/* Outras soluções */}
      <MarketingSection className="border-t border-border/60">
        <div className="flex flex-col gap-10">
          <h2 className="font-serif text-[36px] leading-[1.05] tracking-[-0.02em] text-foreground sm:text-[44px]">
            Outras soluções.
          </h2>
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {otherSolutions.map((o) => (
              <li key={o.slug}>
                <Link
                  href={`/solucoes/${o.slug}`}
                  className="group flex h-full flex-col gap-5 rounded-xl border border-border bg-card p-7 transition-colors hover:border-foreground/40"
                >
                  <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                    {o.category}
                  </p>
                  <h3 className="font-serif text-[24px] leading-[1.1] tracking-[-0.012em] text-foreground">
                    {o.name}
                  </h3>
                  <p className="text-[14.5px] leading-[1.55] text-muted-foreground">
                    {o.tagline}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </MarketingSection>

      <MarketingSection tone="ink" className="border-t border-border/60">
        <div className="flex flex-col items-start gap-10 lg:flex-row lg:items-end lg:justify-between">
          <h2 className="max-w-[20ch] font-serif text-[44px] leading-[1.04] tracking-[-0.02em] text-background sm:text-[60px]">
            Specter na sua banca.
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
