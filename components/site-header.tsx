"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"
import { SpecterLink } from "./specter-link"

/**
 * Header editorial estilo harvey.ai homepage 2026.
 *
 * Posicionamento (corrigido):
 *  - Wordmark "Specter" ENCOSTADO no canto superior esquerdo da
 *    viewport (não ao container central). Padding lateral grande
 *    em telas largas para respirar sem perder o "canto".
 *  - Nav inline centrada de forma absoluta (centro real da tela).
 *  - Actions ("Entrar" + "Solicitar demonstração") encostados no
 *    canto superior direito da viewport.
 *
 * Modos visuais:
 *  - over-hero: fundo transparente, texto branco — usado enquanto
 *    o usuário ainda está sobre a cena cinematográfica do Hero.
 *  - on-cream: fundo cream com blur e texto ink — depois do scroll.
 */

const NAV = [
  { label: "Plataforma", href: "#plataforma" },
  { label: "Soluções", href: "#solucoes" },
  { label: "Clientes", href: "#clientes" },
  { label: "Segurança", href: "#seguranca" },
  { label: "Manifesto", href: "#manifesto" },
]

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    // Threshold ~ 70% da viewport: enquanto a cena do Hero ainda
    // ocupar a maior parte da tela, mantemos o header em modo escuro.
    const compute = () => {
      const threshold = Math.max(window.innerHeight * 0.7, 360)
      setScrolled(window.scrollY > threshold)
    }
    compute()
    window.addEventListener("scroll", compute, { passive: true })
    window.addEventListener("resize", compute)
    return () => {
      window.removeEventListener("scroll", compute)
      window.removeEventListener("resize", compute)
    }
  }, [])

  return (
    <>
      {/*
       * Utility bar — contraste invertido em relação ao fundo,
       * espelhando harvey.ai:
       *   over-hero (vídeo escuro)   → faixa BRANCA com texto ink
       *   on-cream  (fundo claro)    → faixa INK com texto branco
       */}
      <div
        className={cn(
          "fixed inset-x-0 top-0 z-[60] hidden h-9 items-center justify-center gap-3 text-[12px] transition-colors duration-300 sm:flex",
          scrolled
            ? "bg-foreground text-background"
            : "bg-white text-ink",
        )}
      >
        <span>Specter chega ao Brasil para os escritórios mais exigentes.</span>
        <Link href="#manifesto" className="underline-offset-4 hover:underline">
          Saiba mais
        </Link>
      </div>

      <header
        className={cn(
          "fixed inset-x-0 z-50 transition-all duration-300 sm:top-9",
          "top-0",
          scrolled
            ? "border-b border-border/60 bg-background/85 text-foreground backdrop-blur-xl"
            : "border-b border-transparent bg-transparent text-white",
        )}
      >
        {/*
         * Layout em 3 zonas largura-total da viewport:
         *   left  → wordmark colado na borda esquerda real
         *   center → nav posicionada absoluta no centro da tela
         *   right → actions coladas na borda direita real
         * Padding lateral cresce com a largura: 24px → 40px → 56px → 80px.
         */}
        <div className="relative flex h-16 w-full items-center px-6 sm:px-10 lg:px-14 xl:px-20">
          {/* Wordmark — canto superior esquerdo real */}
          <Link
            href="/"
            aria-label="Specter — início"
            className="z-10 flex shrink-0 items-center"
          >
            <span
              className={cn(
                "font-serif text-[26px] leading-none tracking-tight transition-colors duration-300",
                scrolled ? "text-foreground" : "text-white",
              )}
            >
              Specter
            </span>
          </Link>

          {/*
           * Nav central — só aparece enquanto o usuário está sobre
           * o Hero. Ao rolar para a área cream do IntroStatement,
           * faz fade-out (opacity + pointer-events), ficando apenas
           * o wordmark à esquerda e os CTAs à direita, como Harvey.
           */}
          <nav
            aria-label="Navegação principal"
            aria-hidden={scrolled}
            className={cn(
              "pointer-events-none absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-9 transition-opacity duration-300 md:flex",
              scrolled ? "opacity-0" : "opacity-100",
            )}
          >
            {NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                tabIndex={scrolled ? -1 : 0}
                className={cn(
                  "text-[13.5px] tracking-[0.005em] transition-colors duration-200",
                  scrolled
                    ? "pointer-events-none text-white/0"
                    : "pointer-events-auto text-white/80 hover:text-white",
                )}
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Actions — canto superior direito real */}
          <div className="z-10 ml-auto flex shrink-0 items-center gap-5">
            <SpecterLink
              href="/login"
              className={cn(
                "hidden text-[13.5px] tracking-[0.005em] transition-colors duration-200 sm:inline",
                scrolled
                  ? "text-foreground/75 hover:text-foreground"
                  : "text-white/80 hover:text-white",
              )}
            >
              Entrar
            </SpecterLink>
            <SpecterLink
              href="/signup"
              className={cn(
                "inline-flex h-9 items-center rounded-md px-4 text-[12.5px] font-medium tracking-[0.01em] transition-[transform,filter,background-color,color] duration-200",
                scrolled
                  ? "bg-foreground text-background hover:brightness-110"
                  : "bg-white text-ink hover:scale-[1.02]",
              )}
            >
              Solicitar demonstração
            </SpecterLink>
          </div>
        </div>
      </header>
    </>
  )
}
