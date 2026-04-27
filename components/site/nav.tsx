"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

const links = [
  { href: "#plataforma", label: "Plataforma" },
  { href: "#funcionalidades", label: "Funcionalidades" },
  { href: "#manifesto", label: "Manifesto" },
  { href: "#contato", label: "Contato" },
]

export function SiteNav() {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-all duration-500",
        scrolled
          ? "border-b border-border/60 bg-background/70 backdrop-blur-xl"
          : "border-b border-transparent bg-transparent",
      )}
    >
      <nav
        aria-label="Navegação principal"
        className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-6 lg:px-10"
      >
        <a href="#" className="group flex items-center gap-2.5" aria-label="Better Call AI — início">
          <span
            aria-hidden
            className="relative flex h-7 w-7 items-center justify-center rounded-full border border-gold/40 bg-gold/5"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-gold shadow-[0_0_10px_2px_oklch(0.78_0.13_85_/_0.6)]" />
          </span>
          <span className="font-serif text-lg tracking-tight text-foreground">
            Better Call <span className="italic text-gold">AI</span>
          </span>
        </a>

        <ul className="hidden items-center gap-8 md:flex">
          {links.map((link) => (
            <li key={link.href}>
              <a
                href={link.href}
                className="text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="hidden text-sm text-muted-foreground transition-colors hover:text-foreground sm:inline-flex"
          >
            Entrar
          </Link>
          <Link
            href="/login"
            className="group inline-flex items-center gap-2 rounded-full border border-border/80 bg-secondary/60 px-4 py-2 text-xs font-medium tracking-wide text-foreground backdrop-blur transition-colors hover:border-gold/40 hover:bg-secondary"
          >
            Acessar Terminal
            <svg
              aria-hidden
              viewBox="0 0 12 12"
              className="h-3 w-3 transition-transform group-hover:translate-x-0.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M3 6h6m-2.5-2.5L9 6 6.5 8.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
        </div>
      </nav>
    </header>
  )
}
