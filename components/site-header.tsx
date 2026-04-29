"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

/**
 * Header editorial estilo harvey.ai homepage 2026:
 *  - Wordmark "Specter" serifado, sem ícone.
 *  - Nav inline com tracking levemente expandido.
 *  - CTAs: "Entrar" texto + "Solicitar demonstração" botão sólido.
 *  - Utility bar superior fina anunciando a chegada da plataforma.
 *
 * Modos visuais:
 *   - over-hero: fundo transparente, texto branco — usado enquanto
 *     o usuário ainda está sobre o vídeo escuro do Hero.
 *   - on-cream: fundo cream com blur e texto ink — quando rola e o
 *     vídeo sai de cena.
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
    // Threshold ~ 70% da viewport: enquanto o vídeo do Hero ainda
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
      {/* Utility bar — discreta, no topo */}
      <div
        className={cn(
          "fixed inset-x-0 top-0 z-[60] hidden h-9 items-center justify-center gap-3 border-b text-[12px] transition-colors duration-300 sm:flex",
          scrolled
            ? "border-foreground/10 bg-foreground text-background"
            : "border-white/15 bg-black/45 text-white backdrop-blur-sm",
        )}
      >
        <span>
          Specter chega ao Brasil para os escritórios mais exigentes.
        </span>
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
        <div className="mx-auto flex h-16 w-full max-w-[1320px] items-center justify-between px-6 lg:px-10">
          {/* Wordmark */}
          <Link href="/" aria-label="Specter — início" className="group">
            <span
              className={cn(
                "font-serif text-[26px] leading-none tracking-tight transition-colors duration-300",
                scrolled ? "text-foreground" : "text-white",
              )}
            >
              Specter
            </span>
          </Link>

          {/* Nav */}
          <nav className="hidden items-center gap-9 md:flex">
            {NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={cn(
                  "text-[13.5px] tracking-[0.005em] transition-colors duration-200",
                  scrolled
                    ? "text-foreground/75 hover:text-foreground"
                    : "text-white/80 hover:text-white",
                )}
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-5">
            <Link
              href="/login"
              className={cn(
                "hidden text-[13.5px] tracking-[0.005em] transition-colors duration-200 sm:inline",
                scrolled
                  ? "text-foreground/75 hover:text-foreground"
                  : "text-white/80 hover:text-white",
              )}
            >
              Entrar
            </Link>
            <Link
              href="/signup"
              className={cn(
                "inline-flex h-9 items-center rounded-md px-4 text-[12.5px] font-medium tracking-[0.01em] transition-[transform,filter,background-color,color] duration-200",
                scrolled
                  ? "bg-foreground text-background hover:brightness-110"
                  : "bg-white text-ink hover:scale-[1.02]",
              )}
            >
              Solicitar demonstração
            </Link>
          </div>
        </div>
      </header>
    </>
  )
}
