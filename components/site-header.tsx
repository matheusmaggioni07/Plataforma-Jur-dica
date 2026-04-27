"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"
import { Scale } from "lucide-react"

const NAV = [
  { label: "Plataforma", href: "#plataforma" },
  { label: "Inteligência", href: "#inteligencia" },
  { label: "Manifesto", href: "#manifesto" },
  { label: "Acesso", href: "#acesso" },
]

export function SiteHeader() {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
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
          : "border-b border-transparent",
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-sm border border-gold/40 bg-gold/10">
            <Scale className="h-3.5 w-3.5 text-gold" strokeWidth={1.5} />
          </div>
          <span className="font-serif text-lg tracking-tight text-foreground">
            Better Call <span className="italic text-gold">AI</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-8 md:flex">
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-[13px] tracking-wide text-muted-foreground transition-colors hover:text-foreground"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <a
            href="#acesso"
            className="hidden text-[13px] tracking-wide text-muted-foreground transition-colors hover:text-foreground sm:inline"
          >
            Login
          </a>
          <a
            href="#acesso"
            className="gold-button inline-flex h-9 items-center rounded-md px-4 text-[13px] font-medium tracking-wide text-black transition-all"
          >
            Solicitar Acesso
          </a>
        </div>
      </div>
    </header>
  )
}
