"use client"

import Link from "next/link"
import { useEffect, useState, type ReactNode } from "react"
import { ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * Estrutura para páginas jurídicas/textuais (Termos, Privacidade, LGPD,
 * Conformidade OAB). Baseada em harvey.ai/legal/privacy:
 *   - Breadcrumb "Jurídico / [doc]"
 *   - Título serifado gigante (3-5 linhas)
 *   - "Última atualização" em label discreta
 *   - Coluna principal: corpo do documento
 *   - Coluna lateral fixa: TOC com âncoras das seções (sticky no scroll)
 *
 * Aceita um array de `sections`, cada uma com id + title + body. O shell
 * cuida de gerar o TOC, scroll-spy básico (highlight da seção atual),
 * âncoras navegáveis e tipografia editorial consistente.
 */

export type LegalSection = {
  id: string
  title: string
  body: ReactNode
}

export function LegalShell({
  category = "Jurídico",
  title,
  lastUpdated,
  intro,
  sections,
  related,
}: {
  category?: string
  title: string
  lastUpdated: string
  /** Parágrafo introdutório opcional, exibido antes da primeira seção. */
  intro?: ReactNode
  sections: LegalSection[]
  /** Links para outros documentos jurídicos relacionados (TOC superior). */
  related?: { label: string; href: string }[]
}) {
  const [active, setActive] = useState<string | null>(
    sections[0]?.id ?? null,
  )

  // Scroll-spy: marca como ativa a primeira seção visível no viewport.
  useEffect(() => {
    if (typeof window === "undefined" || !("IntersectionObserver" in window))
      return
    const observers: IntersectionObserver[] = []
    const visible = new Map<string, number>()

    for (const sec of sections) {
      const el = document.getElementById(sec.id)
      if (!el) continue
      const obs = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              visible.set(sec.id, entry.intersectionRatio)
            } else {
              visible.delete(sec.id)
            }
          }
          // Pega a seção visível com maior overlap.
          let best: string | null = null
          let bestRatio = 0
          for (const [id, ratio] of visible) {
            if (ratio > bestRatio) {
              best = id
              bestRatio = ratio
            }
          }
          if (best) setActive(best)
        },
        {
          rootMargin: "-20% 0px -60% 0px",
          threshold: [0, 0.2, 0.5, 0.8, 1],
        },
      )
      obs.observe(el)
      observers.push(obs)
    }
    return () => {
      for (const obs of observers) obs.disconnect()
    }
  }, [sections])

  return (
    <div className="bg-background text-foreground">
      {/* Hero do documento */}
      <section className="border-b border-border/60">
        <div className="mx-auto w-full max-w-[1320px] px-6 py-20 lg:px-10 lg:py-28">
          {/* Breadcrumb */}
          <nav
            aria-label="Você está em"
            className="flex items-center gap-2 text-[12px] uppercase tracking-[0.22em] text-muted-foreground"
          >
            <Link
              href="/"
              className="transition-colors hover:text-foreground"
            >
              {category}
            </Link>
            <ChevronRight className="h-3 w-3 opacity-60" strokeWidth={1.5} />
            <span className="text-foreground">{title.toLowerCase()}</span>
          </nav>

          <h1 className="mt-10 font-serif text-[44px] leading-[1.02] tracking-[-0.02em] text-foreground sm:text-[68px] md:text-[88px] lg:text-[104px]">
            {title}
          </h1>

          <p className="mt-10 text-[12.5px] uppercase tracking-[0.22em] text-muted-foreground">
            Última atualização: {lastUpdated}
          </p>
        </div>
      </section>

      {/* Corpo + TOC */}
      <section className="border-b border-border/60">
        <div className="mx-auto grid w-full max-w-[1320px] gap-14 px-6 py-20 lg:grid-cols-[1fr_280px] lg:gap-20 lg:px-10 lg:py-24">
          {/* Conteúdo principal */}
          <article className="max-w-[68ch] text-[16px] leading-[1.7] text-foreground/85">
            {intro ? (
              <div className="mb-14 text-[17px] leading-[1.7] text-foreground/90">
                {intro}
              </div>
            ) : null}
            {sections.map((sec) => (
              <section
                key={sec.id}
                id={sec.id}
                className="scroll-mt-32 border-t border-border/60 pt-12 first:border-t-0 first:pt-0"
              >
                <h2 className="font-serif text-[28px] leading-[1.18] tracking-[-0.012em] text-foreground sm:text-[32px]">
                  {sec.title}
                </h2>
                <div className="prose-legal mt-6 flex flex-col gap-5 text-[15.5px] leading-[1.7] text-foreground/80">
                  {sec.body}
                </div>
              </section>
            ))}
          </article>

          {/* TOC fixa */}
          <aside className="hidden lg:block">
            <div className="sticky top-32">
              {related && related.length > 0 ? (
                <div className="mb-8 border-b border-border/60 pb-6">
                  <h3 className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                    Outros documentos
                  </h3>
                  <ul className="mt-4 flex flex-col gap-3">
                    {related.map((r) => (
                      <li key={r.href}>
                        <Link
                          href={r.href}
                          className="text-[14px] text-foreground/75 transition-colors hover:text-foreground"
                        >
                          {r.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              <h3 className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                Nesta página
              </h3>
              <ul className="mt-4 flex flex-col gap-3">
                {sections.map((sec) => (
                  <li key={sec.id}>
                    <a
                      href={`#${sec.id}`}
                      className={cn(
                        "block border-l-2 pl-3 text-[13.5px] leading-[1.45] transition-colors",
                        active === sec.id
                          ? "border-foreground text-foreground"
                          : "border-border text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {sec.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </section>
    </div>
  )
}
