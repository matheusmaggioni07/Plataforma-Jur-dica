"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { ChevronDown, X } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  PLATAFORMA_ITEMS,
  SOLUCOES_ITEMS,
  type MenuItem,
} from "./site-mega-menu"

/**
 * Drawer mobile fullscreen — espelho fiel da experiência do harvey.ai
 * em iOS/Android.
 *
 *   ┌──────────────────────────────────────────┐
 *   │ Specter                              [X] │
 *   │                                          │
 *   │ Plataforma                          [v]  │  ← abre accordion
 *   │ Soluções                            [v]  │
 *   │ Clientes                                 │
 *   │ Segurança                                │
 *   │ Manifesto                                │
 *   │                                          │
 *   │ ┌─────────────┐ ┌─────────────────────┐  │
 *   │ │ Entrar      │ │ Solicitar demo      │  │
 *   │ └─────────────┘ └─────────────────────┘  │
 *   └──────────────────────────────────────────┘
 *
 * - Accordion: Plataforma e Soluções têm sub-itens (mesma fonte de
 *   verdade do mega-menu desktop, importada de site-mega-menu).
 * - Itens simples (Clientes/Segurança/Manifesto) levam direto a âncoras.
 * - Render dentro de SiteHeader, fora da árvore do <header> para evitar
 *   conflito de stacking com a topbar utility.
 *
 * Este drawer só é montado quando `open === true` para evitar overhead
 * em páginas onde o usuário nem abriu o menu.
 */

const SIMPLE_NAV: { label: string; href: string }[] = [
  { label: "Clientes", href: "#clientes" },
  { label: "Segurança", href: "#seguranca" },
  { label: "Manifesto", href: "#manifesto" },
]

type AccordionKey = "plataforma" | "solucoes" | null

export function SiteMobileMenu({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const [expanded, setExpanded] = useState<AccordionKey>(null)

  // Trava o scroll do body quando o drawer está aberto, replicando
  // o comportamento do Harvey: ninguém quer rolar o conteúdo de trás
  // por engano enquanto navega.
  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])

  // ESC fecha o drawer.
  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose])

  // Reseta o accordion sempre que reabrir o menu — UX previsível.
  useEffect(() => {
    if (open) setExpanded(null)
  }, [open])

  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Menu principal"
      className={cn(
        "fixed inset-0 z-[80] flex flex-col bg-ink text-ink-foreground",
        "specter-mobile-drawer-enter",
      )}
    >
      {/* Cabeçalho do drawer: wordmark + close. Altura igual à do
          SiteHeader (h-16) para não criar salto visual quando o drawer
          abre. */}
      <div className="flex h-16 shrink-0 items-center justify-between px-6">
        <Link
          href="/"
          onClick={onClose}
          aria-label="Specter — início"
          className="font-serif text-[26px] leading-none tracking-tight text-ink-foreground"
        >
          Specter
        </Link>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar menu"
          className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-ink-foreground transition-opacity hover:opacity-70"
        >
          <X className="h-6 w-6" strokeWidth={1.5} />
        </button>
      </div>

      {/* Lista navegável — área scrollável caso o conteúdo exceda a
          altura da viewport (acessibilidade em iPhone SE etc.). */}
      <nav
        aria-label="Navegação mobile"
        className="flex-1 overflow-y-auto px-6 pb-8 pt-6"
      >
        <ul className="flex flex-col gap-2">
          {/* Plataforma — accordion */}
          <AccordionSection
            label="Plataforma"
            isOpen={expanded === "plataforma"}
            onToggle={() =>
              setExpanded((prev) =>
                prev === "plataforma" ? null : "plataforma",
              )
            }
            items={PLATAFORMA_ITEMS}
            onItemClick={onClose}
          />

          {/* Soluções — accordion */}
          <AccordionSection
            label="Soluções"
            isOpen={expanded === "solucoes"}
            onToggle={() =>
              setExpanded((prev) =>
                prev === "solucoes" ? null : "solucoes",
              )
            }
            items={SOLUCOES_ITEMS}
            onItemClick={onClose}
          />

          {/* Itens simples — sem accordion, link direto. */}
          {SIMPLE_NAV.map((item) => (
            <li key={item.href} className="border-t border-white/8">
              <a
                href={item.href}
                onClick={onClose}
                className="block py-5 font-serif text-[34px] leading-[1.05] tracking-[-0.015em] text-ink-foreground transition-opacity hover:opacity-80"
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {/* CTA bar inferior — Entrar (outline) + Solicitar demonstração
          (preenchido), espelhando exatamente o layout Harvey mobile. */}
      <div className="shrink-0 border-t border-white/8 px-6 pb-8 pt-5">
        <div className="grid grid-cols-2 gap-3">
          <Link
            href="/login"
            onClick={onClose}
            className="inline-flex h-12 items-center justify-center rounded-md border border-white/30 px-5 text-[14px] tracking-[0.005em] text-ink-foreground transition-colors hover:border-white/60"
          >
            Entrar
          </Link>
          <Link
            href="/signup"
            onClick={onClose}
            className="inline-flex h-12 items-center justify-center rounded-md bg-ink-foreground px-5 text-[14px] font-medium tracking-[0.005em] text-ink transition-transform hover:scale-[1.02]"
          >
            Solicitar demo
          </Link>
        </div>
      </div>
    </div>
  )
}

/**
 * Linha de accordion na lista mobile. O label é renderizado em fonte
 * serif gigante para ecoar o estilo Harvey, com chevron animado à
 * direita. Quando aberto, expande verticalmente os sub-itens com fonte
 * serif média e descrições sutis.
 */
function AccordionSection({
  label,
  isOpen,
  onToggle,
  items,
  onItemClick,
}: {
  label: string
  isOpen: boolean
  onToggle: () => void
  items: MenuItem[]
  onItemClick: () => void
}) {
  return (
    <li className="border-t border-white/8">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onToggle}
        className="flex w-full items-center justify-between py-5 text-left transition-opacity hover:opacity-80"
      >
        <span className="font-serif text-[34px] leading-[1.05] tracking-[-0.015em] text-ink-foreground">
          {label}
        </span>
        <ChevronDown
          className={cn(
            "h-6 w-6 shrink-0 text-ink-foreground/70 transition-transform duration-200",
            isOpen ? "rotate-180" : "rotate-0",
          )}
          strokeWidth={1.5}
        />
      </button>

      {isOpen ? (
        <ul className="flex flex-col gap-1 pb-5 pl-1">
          {items.map((item) => (
            <li key={item.title}>
              <Link
                href={item.href}
                onClick={onItemClick}
                className="group block py-2"
              >
                <span className="block font-serif text-[20px] leading-[1.2] tracking-[-0.01em] text-ink-foreground/95 transition-colors group-hover:text-ink-foreground">
                  {item.title}
                </span>
                <span className="mt-1 block text-[13px] leading-[1.5] text-ink-foreground/55">
                  {item.description}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  )
}
