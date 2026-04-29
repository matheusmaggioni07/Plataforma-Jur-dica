"use client"

import { useEffect, useState } from "react"

/**
 * Solutions section — espelha "The top legal teams use Harvey for…":
 *  - Esquerda: rótulo curto fixo
 *  - Centro: UMA palavra serifada gigante por vez, com fade-out/fade-in
 *    profissional em loop infinito (estilo Harvey). A palavra atual
 *    desaparece, sobe levemente, depois a próxima entra de baixo.
 *  - Direita: CTA âncora "Conhecer a plataforma"
 *
 *  Sem hype: estática, editorial, palavra enorme em Fraunces. O ciclo
 *  inteiro acontece em ~2.4s por palavra (200ms fade-out + 600ms espera +
 *  200ms fade-in + 1400ms hold).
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

const HOLD_MS = 2200 // tempo da palavra parada visível
const FADE_MS = 420 // duração do fade in/out

export function Solutions() {
  const [activeIndex, setActiveIndex] = useState(0)
  const [phase, setPhase] = useState<"in" | "hold" | "out">("in")

  useEffect(() => {
    let cancelled = false

    const cycle = () => {
      if (cancelled) return
      // 1) Mantém a palavra visível por HOLD_MS
      setPhase("hold")
      const holdTimer = setTimeout(() => {
        if (cancelled) return
        // 2) Fade-out da palavra atual
        setPhase("out")
        const outTimer = setTimeout(() => {
          if (cancelled) return
          // 3) Troca para a próxima palavra e dispara fade-in
          setActiveIndex((i) => (i + 1) % ITEMS.length)
          setPhase("in")
          // Quando o fade-in terminar, recomeça o ciclo via efeito
          // (o próximo render dispara um novo cycle por dependência).
          const inTimer = setTimeout(cycle, FADE_MS)
          timers.push(inTimer)
        }, FADE_MS)
        timers.push(outTimer)
      }, HOLD_MS)
      timers.push(holdTimer)
    }

    const timers: ReturnType<typeof setTimeout>[] = []
    cycle()

    return () => {
      cancelled = true
      timers.forEach((t) => clearTimeout(t))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const visible = phase === "in" || phase === "hold"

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

        {/* Single rotating word — fade in/out profissional */}
        <div
          className="relative flex min-h-[1.05em] items-center"
          aria-live="polite"
          aria-atomic="true"
          aria-label="O que a Specter executa"
        >
          <span
            key={activeIndex}
            className="specter-rotating-word block font-serif text-[42px] leading-[1.05] tracking-[-0.018em] text-foreground sm:text-[56px] md:text-[68px]"
            style={{
              opacity: visible ? 1 : 0,
              transform: visible ? "translateY(0)" : "translateY(-6px)",
              transition: `opacity ${FADE_MS}ms cubic-bezier(0.22, 0.61, 0.36, 1), transform ${FADE_MS}ms cubic-bezier(0.22, 0.61, 0.36, 1)`,
            }}
          >
            {ITEMS[activeIndex]}
          </span>
        </div>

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
