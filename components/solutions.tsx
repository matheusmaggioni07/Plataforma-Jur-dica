"use client"

import { useEffect, useState } from "react"

/**
 * Solutions section — espelha "The top legal teams use Harvey for…":
 *  - Esquerda: rótulo curto fixo
 *  - Centro: 7 palavras serifadas gigantes empilhadas; uma destacada por vez,
 *    as outras em cinza muito claro
 *  - Direita: CTA âncora "Conhecer a plataforma"
 *
 *  O destaque rotaciona automaticamente a cada 1.6s. Sem hype: estática,
 *  editorial, palavras enormes em Fraunces.
 */

const ITEMS = [
  "Pesquisa jurídica",
  "Geração de peças",
  "Análise de magistrado",
  "Cálculos periciais",
  "Investigação patrimonial",
  "Transcrição forense",
  "Sites institucionais",
]

export function Solutions() {
  const [activeIndex, setActiveIndex] = useState(2)

  useEffect(() => {
    const id = setInterval(() => {
      setActiveIndex((i) => (i + 1) % ITEMS.length)
    }, 1700)
    return () => clearInterval(id)
  }, [])

  return (
    <section
      id="solucoes"
      className="relative scroll-mt-24 border-t border-border/60 bg-background"
    >
      <div className="mx-auto grid w-full max-w-[1320px] gap-y-12 px-6 py-28 lg:grid-cols-[260px_1fr_240px] lg:gap-x-12 lg:px-10 lg:py-36">
        {/* Eyebrow */}
        <div className="self-start">
          <p className="text-[14px] leading-relaxed text-foreground/70">
            As principais bancas
            <br />
            usam Specter para
          </p>
        </div>

        {/* Big rotating words */}
        <ul
          className="flex flex-col gap-2 sm:gap-3"
          aria-label="O que a Specter executa"
        >
          {ITEMS.map((label, idx) => (
            <li
              key={label}
              className={[
                "font-serif text-[42px] leading-[1.05] tracking-[-0.018em] transition-colors duration-700 sm:text-[56px] md:text-[68px]",
                idx === activeIndex
                  ? "text-foreground"
                  : "text-foreground/15",
              ].join(" ")}
              aria-current={idx === activeIndex ? "true" : undefined}
            >
              {label}
            </li>
          ))}
        </ul>

        {/* CTA */}
        <div className="flex items-end justify-start lg:justify-end">
          <a
            href="#plataforma"
            className="inline-flex h-10 items-center rounded-md border border-foreground/25 bg-background px-5 text-[12.5px] tracking-[0.005em] text-foreground transition-colors hover:bg-foreground hover:text-background"
          >
            Conhecer a plataforma
          </a>
        </div>
      </div>
    </section>
  )
}
