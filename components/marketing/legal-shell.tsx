"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import type { LegalDoc } from "@/lib/site-pages/legal"
import { legalDocList } from "@/lib/site-pages/legal"

/**
 * Estrutura para páginas jurídicas/textuais (Termos, Privacidade, LGPD,
 * Conformidade OAB). Baseada em harvey.ai/legal/privacy:
 *   - Breadcrumb "Jurídico / [doc]"
 *   - Título serifado gigante
 *   - "Última atualização" em label discreta
 *   - Coluna principal: corpo do documento (parágrafos + bullets)
 *   - Coluna lateral fixa: TOC com âncoras das seções (sticky no scroll)
 *
 * Recebe um único objeto `doc: LegalDoc` (mesmo shape definido em
 * lib/site-pages/legal.ts) — assim o `app/legal/[doc]/page.tsx` pode
 * apenas passar o resultado de `getLegalDoc(slug)` sem quebrar contratos.
 *
 * Os links para outros documentos jurídicos são derivados automaticamente
 * de `legalDocList`, excluindo o documento atual.
 */
export function LegalShell({ doc }: { doc: LegalDoc }) {
  const sections = doc.sections ?? []

  // Estado da seção ativa para destacar item correspondente do sumário.
  // Inicia como null e é populado pelo IntersectionObserver no client —
  // assim evitamos depender de `sections[0]?.id` durante SSR/SSG, que
  // explodia com "Cannot read properties of undefined" quando o array
  // chegava vazio.
  const [active, setActive] = useState<string | null>(null)

  // Documentos relacionados: outros 3 da lista, excluindo o atual.
  const related = legalDocList
    .filter((d) => d.slug !== doc.slug)
    .map((d) => ({ label: d.title, href: `/legal/${d.slug}` }))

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
          <nav
            aria-label="Você está em"
            className="flex items-center gap-2 text-[12px] uppercase tracking-[0.22em] text-muted-foreground"
          >
            <Link href="/" className="transition-colors hover:text-foreground">
              {doc.category}
            </Link>
            <ChevronRight className="h-3 w-3 opacity-60" strokeWidth={1.5} />
            <span className="text-foreground">{doc.title.toLowerCase()}</span>
          </nav>

          <h1 className="mt-10 font-serif text-[44px] leading-[1.02] tracking-[-0.02em] text-foreground sm:text-[68px] md:text-[88px] lg:text-[104px]">
            {doc.title}
          </h1>

          <p className="mt-10 text-[12.5px] uppercase tracking-[0.22em] text-muted-foreground">
            Última atualização: {doc.updatedAt}
          </p>
        </div>
      </section>

      {/* Corpo + TOC */}
      <section className="border-b border-border/60">
        <div className="mx-auto grid w-full max-w-[1320px] gap-14 px-6 py-20 lg:grid-cols-[1fr_280px] lg:gap-20 lg:px-10 lg:py-24">
          <article className="max-w-[68ch] text-[16px] leading-[1.7] text-foreground/85">
            {doc.intro ? (
              <p className="mb-14 text-[17px] leading-[1.7] text-foreground/90">
                {doc.intro}
              </p>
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
                <div className="mt-6 flex flex-col gap-5 text-[15.5px] leading-[1.7] text-foreground/80">
                  {sec.paragraphs.map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}
                  {sec.bullets && sec.bullets.length > 0 ? (
                    <ul className="mt-2 flex flex-col gap-2 border-l border-border/60 pl-5 text-[15px] leading-[1.65]">
                      {sec.bullets.map((b, idx) => (
                        <li key={idx} className="text-foreground/80">
                          {b}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </section>
            ))}
          </article>

          <aside className="hidden lg:block">
            <div className="sticky top-32">
              {related.length > 0 ? (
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
