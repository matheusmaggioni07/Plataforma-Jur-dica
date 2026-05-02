"use client"

import { useEffect, useState } from "react"

/**
 * Solutions section — layout editorial estilo Harvey:
 *  - Esquerda: rótulo curto fixo ("As melhores equipes jurídicas utilizam Specter para")
 *  - Centro: lista EMPILHADA das 7 soluções, todas visíveis ao mesmo
 *    tempo em cinza claro. A solução ativa ganha um overlay preto que
 *    faz fade-out/fade-in profissional em loop infinito — passando por
 *    cada item de cima para baixo.
 *  - Direita: CTA "Conhecer a plataforma"
 *
 *  Ciclo: hold 900ms + fade-out 260ms + fade-in 260ms ≈ 1,4s por solução.
 *  Suficientemente rápido para o olho não enjoar e ainda dar tempo de
 *  ler cada item — o ritmo do harvey.ai.
 */

const ITEMS = [
  "Pesquisa jurídica",
  "Geração de peças",
  "Análise de magistrado",
  "Cálculos periciais",
  "Investigação patrimonial",
  "Transcrição forense",
  "Sites institucionais",
] as const

const HOLD_MS = 900
const FADE_MS = 260

export function Solutions() {
  const [activeIndex, setActiveIndex] = useState(0)
  const [phase, setPhase] = useState<"in" | "hold" | "out">("in")

  useEffect(() => {
    let cancelled = false
    const timers: ReturnType<typeof setTimeout>[] = []

    const cycle = () => {
      if (cancelled) return
      // 1) Mantém o item ativo destacado por HOLD_MS
      setPhase("hold")
      const holdTimer = setTimeout(() => {
        if (cancelled) return
        // 2) Fade-out do destaque atual
        setPhase("out")
        const outTimer = setTimeout(() => {
          if (cancelled) return
          // 3) Avança para próximo item e fade-in
          setActiveIndex((i) => (i + 1) % ITEMS.length)
          setPhase("in")
          const inTimer = setTimeout(cycle, FADE_MS)
          timers.push(inTimer)
        }, FADE_MS)
        timers.push(outTimer)
      }, HOLD_MS)
      timers.push(holdTimer)
    }

    cycle()

    return () => {
      cancelled = true
      timers.forEach((t) => clearTimeout(t))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const highlightVisible = phase === "in" || phase === "hold"

  return (
    <section
      id="solucoes"
      className="relative scroll-mt-24 border-t border-border/60 bg-background"
    >
      <div className="mx-auto grid w-full max-w-[1320px] gap-y-12 px-6 py-28 lg:grid-cols-[260px_1fr_240px] lg:gap-x-12 lg:px-10 lg:py-36">
        {/* Eyebrow */}
        <div className="self-start">
          <p className="text-[14px] leading-relaxed text-foreground/70">
            As melhores equipes
            <br />
            jurídicas utilizam Specter para
          </p>
        </div>

        {/* Lista empilhada: todos os itens visíveis em cinza,
            ativo ganha overlay escuro com fade in/out infinito */}
        <ul
          className="flex flex-col"
          aria-live="polite"
          aria-atomic="true"
          aria-label="Soluções da Specter"
        >
          {ITEMS.map((item, i) => {
            const isActive = i === activeIndex
            return (
              <li key={item} className="relative leading-[1.05]">
                {/* Camada base — sempre visível, cinza claro */}
                <span
                  aria-hidden={isActive}
                  className="block font-serif text-[42px] tracking-[-0.018em] text-foreground/15 sm:text-[56px] md:text-[68px]"
                >
                  {item}
                </span>
                {/* Camada destaque — só renderiza no item ativo,
                    fade in/out profissional */}
                {isActive ? (
                  <span
                    className="pointer-events-none absolute inset-0 block font-serif text-[42px] tracking-[-0.018em] text-foreground sm:text-[56px] md:text-[68px]"
                    style={{
                      opacity: highlightVisible ? 1 : 0,
                      transform: highlightVisible
                        ? "translateY(0)"
                        : "translateY(-6px)",
                      transition: `opacity ${FADE_MS}ms cubic-bezier(0.22, 0.61, 0.36, 1), transform ${FADE_MS}ms cubic-bezier(0.22, 0.61, 0.36, 1)`,
                    }}
                  >
                    {item}
                  </span>
                ) : null}
              </li>
            )
          })}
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
