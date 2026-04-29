"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

/**
 * Header editorial estilo harvey.ai:
 *  - Wordmark tipográfico ("Specter") sem ícone — só letra serifada.
 *  - Nav inline em sans com tracking levemente expandido.
 *  - CTAs: "Entrar" texto + "Solicitar demonstração" botão escuro.
 *  - Filete de utility-bar acima (anuncia agentes / produto).
 *  - Cresce backdrop-blur on scroll, sem mudar altura.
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
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  return (
    <>
      {/* Utility bar — discreta como a do harvey.ai */}
      <div className="fixed inset-x-0 top-0 z-[60] hidden h-9 items-center justify-center gap-3 border-b border-foreground/10 bg-foreground text-[12px] text-background sm:flex">
        <span>Specter chega ao Brasil para os escritórios mais exigentes.</span>
        <Link
          href="#manifesto"
          className="underline-offset-4 hover:underline"
        >
          Saiba mais
        </Link>
      </div>

      <header
        className={cn(
          "fixed inset-x-0 z-50 transition-all duration-300 sm:top-9",
          "top-0",
          scrolled
            ? "border-b border-border/60 bg-background/85 backdrop-blur-xl"
            : "border-b border-transparent bg-background/0",
        )}
      >
        <div className="mx-auto flex h-16 w-full max-w-[1320px] items-center justify-between px-6 lg:px-10">
          {/* Wordmark */}
          <Link href="/" aria-label="Specter — início" className="group">
            <span className="font-serif text-[26px] leading-none tracking-tight text-foreground">
              Specter
            </span>
          </Link>

          {/* Nav */}
          <nav className="hidden items-center gap-9 md:flex">
            {NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-[13.5px] tracking-[0.005em] text-foreground/75 transition-colors hover:text-foreground"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-5">
            <Link
              href="/login"
              className="hidden text-[13.5px] tracking-[0.005em] text-foreground/75 transition-colors hover:text-foreground sm:inline"
            >
              Entrar
            </Link>
            <Link
              href="/signup"
              className="dark-button inline-flex h-9 items-center rounded-md px-4 text-[12.5px] font-medium tracking-[0.01em]"
            >
              Solicitar demonstração
            </Link>
          </div>
        </div>
      </header>
    </>
  )
}
