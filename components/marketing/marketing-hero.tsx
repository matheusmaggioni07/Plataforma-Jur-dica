import Link from "next/link"
import type { ReactNode } from "react"
import { ChevronRight } from "lucide-react"

/**
 * Hero editorial para subpáginas institucionais.
 *
 * Estrutura inspirada em harvey.ai/platform/assistant:
 *   - Breadcrumb de eyebrow (categoria → página atual)
 *   - Título serifado gigante (até 3 linhas)
 *   - Coluna direita: subtítulo + CTA primário "Solicitar demonstração"
 *
 * Em mobile cai para uma coluna única com o subtítulo abaixo do título.
 */
export function MarketingHero({
  breadcrumb,
  title,
  highlight,
  description,
  cta,
}: {
  breadcrumb: { label: string; href?: string }[]
  title: string
  /** Pedaço opcional do título renderizado em itálico/cor secundária. */
  highlight?: string
  description: string
  cta?: { label: string; href: string }
}) {
  return (
    <section className="border-b border-border/60 bg-background">
      <div className="mx-auto w-full max-w-[1320px] px-6 py-20 lg:px-10 lg:py-28">
        {/* Breadcrumb */}
        <nav
          aria-label="Você está em"
          className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] uppercase tracking-[0.22em] text-muted-foreground"
        >
          {breadcrumb.map((b, i) => {
            const isLast = i === breadcrumb.length - 1
            return (
              <span key={`${b.label}-${i}`} className="flex items-center gap-2">
                {b.href && !isLast ? (
                  <Link
                    href={b.href}
                    className="transition-colors hover:text-foreground"
                  >
                    {b.label}
                  </Link>
                ) : (
                  <span className={isLast ? "text-foreground" : ""}>
                    {b.label}
                  </span>
                )}
                {!isLast ? (
                  <ChevronRight
                    className="h-3 w-3 opacity-60"
                    strokeWidth={1.5}
                  />
                ) : null}
              </span>
            )
          })}
        </nav>

        {/* Grid 2 colunas em desktop, single em mobile */}
        <div className="mt-10 grid gap-12 lg:mt-16 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
          <h1 className="font-serif text-[44px] leading-[1.04] tracking-[-0.02em] text-foreground sm:text-[64px] md:text-[76px] lg:text-[84px]">
            {title}
            {highlight ? (
              <>
                {" "}
                <span className="italic text-muted-foreground/85">
                  {highlight}
                </span>
              </>
            ) : null}
          </h1>

          <div className="flex flex-col items-start justify-end gap-7">
            <p className="max-w-[44ch] text-pretty text-[16px] leading-[1.55] text-muted-foreground md:text-[17px]">
              {description}
            </p>
            {cta ? (
              <Link
                href={cta.href}
                className="dark-button inline-flex h-11 items-center rounded-md px-5 text-[13.5px] font-medium tracking-[0.005em]"
              >
                {cta.label}
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  )
}

/**
 * Container padrão para conteúdo abaixo do hero. Aplica a mesma largura
 * máxima do hero, gutter horizontal idêntico, e generoso espaçamento
 * vertical entre seções.
 */
export function MarketingSection({
  children,
  tone = "cream",
  className = "",
}: {
  children: ReactNode
  tone?: "cream" | "ink"
  className?: string
}) {
  const bg =
    tone === "ink"
      ? "bg-foreground text-background"
      : "bg-background text-foreground"
  return (
    <section className={`${bg} ${className}`}>
      <div className="mx-auto w-full max-w-[1320px] px-6 py-20 lg:px-10 lg:py-28">
        {children}
      </div>
    </section>
  )
}
