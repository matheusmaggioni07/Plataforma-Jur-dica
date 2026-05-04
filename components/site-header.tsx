"use client"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { ChevronDown, Menu } from "lucide-react"
import { cn } from "@/lib/utils"
import { SpecterLink } from "./specter-link"
import { SiteMegaMenu, type MenuKind } from "./site-mega-menu"
import { SiteMobileMenu } from "./site-mobile-menu"

/**
 * Header editorial estilo harvey.ai homepage 2026.
 *
 * Posicionamento:
 *  - Wordmark "Specter" colado ao canto superior esquerdo da viewport.
 *  - Nav inline centrada (centro real da tela).
 *  - Actions ("Entrar" + "Solicitar demonstração") coladas ao canto direito.
 *
 * Modos visuais:
 *  - over-hero: fundo transparente, texto branco — usuário sobre o vídeo do Hero.
 *  - on-cream:  fundo cream com blur e texto ink — depois do scroll.
 *  - menu-open: fundo INK escuro mesmo sobre cream, durante mega-menu aberto.
 *
 * Mega-menus:
 *  - Plataforma e Soluções abrem em hover (com forgiving bridge de 180ms para
 *    o usuário atravessar a fenda do trigger até o painel sem fechar).
 *  - Painel é full-width, dark, posicionado top:full do header.
 *  - Fechamento: mouseleave (com delay), Escape, ou clique em um item.
 */

const SIMPLE_NAV: { label: string; href: string }[] = [
  { label: "Clientes", href: "#clientes" },
  { label: "Segurança", href: "#seguranca" },
  { label: "Manifesto", href: "#manifesto" },
]

const MENU_TRIGGERS: { label: string; kind: MenuKind }[] = [
  { label: "Plataforma", kind: "plataforma" },
  { label: "Soluções", kind: "solucoes" },
]

/**
 * @param forceSolid quando true, o header inicia já no estado "scrolled"
 *  (fundo sólido, texto ink). Necessário para subpáginas (ex.: /plataforma/ross,
 *  /legal/privacidade) que não têm o vídeo escuro do Hero por trás. Sem isso,
 *  o header carrega com texto branco sobre cream e fica invisível.
 */
export function SiteHeader({ forceSolid = false }: { forceSolid?: boolean } = {}) {
  const [scrolled, setScrolled] = useState(forceSolid)
  const [openMenu, setOpenMenu] = useState<MenuKind | null>(null)
  // Drawer mobile fullscreen — controlado independentemente do mega-menu
  // desktop. Os dois nunca aparecem juntos porque o trigger hamburguer
  // só é visível em <md.
  const [mobileOpen, setMobileOpen] = useState(false)

  // Timer compartilhado para forgiving close no hover bridge entre o
  // trigger e o painel. Sem ele, mover o mouse uma fração diagonal
  // já fecharia o menu — UX horrorosa.
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    // Em subpáginas (forceSolid) o header já entra sólido e não
    // depende do scroll — não há hero transparente para revelar.
    if (forceSolid) {
      setScrolled(true)
      return
    }
    const compute = () => {
      // Threshold ~ 70% da viewport: enquanto a cena do Hero ainda
      // ocupar a maior parte da tela, mantemos o header transparente.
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
  }, [forceSolid])

  // ESC fecha qualquer menu aberto.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenMenu(null)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  function clearCloseTimer() {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current)
      closeTimer.current = null
    }
  }
  function scheduleClose() {
    clearCloseTimer()
    closeTimer.current = setTimeout(() => setOpenMenu(null), 180)
  }
  function openImmediate(kind: MenuKind) {
    clearCloseTimer()
    setOpenMenu(kind)
  }

  // Quando o menu está aberto, forçamos visual escuro independente
  // do scroll — o painel é dark e o header precisa combinar.
  const dark = scrolled || openMenu !== null

  return (
    <>
      {/*
       * Utility bar — contraste invertido em relação ao fundo,
       * espelhando harvey.ai:
       *   over-hero (vídeo escuro)   → faixa BRANCA com texto ink
       *   on-cream  (fundo claro) ou menu aberto → faixa INK com texto branco
       */}
      <div
        className={cn(
          "fixed inset-x-0 top-0 z-[60] hidden h-9 items-center justify-center gap-3 text-[12px] transition-colors duration-300 sm:flex",
          dark ? "bg-foreground text-background" : "bg-white text-ink",
        )}
      >
        <span>A plataforma jurídica feita para Advogados vencedores.</span>
        <Link href="#manifesto" className="underline-offset-4 hover:underline">
          Saber mais
        </Link>
      </div>

      <header
        className={cn(
          "fixed inset-x-0 z-50 transition-colors duration-300 sm:top-9",
          "top-0",
          openMenu !== null
            ? "bg-ink text-ink-foreground"
            : scrolled
              ? "border-b border-border/60 bg-background/85 text-foreground backdrop-blur-xl"
              : "border-b border-transparent bg-transparent text-white",
        )}
      >
        <div className="relative flex h-16 w-full items-center px-6 sm:px-10 lg:px-14 xl:px-20">
          {/* Wordmark */}
          <Link
            href="/"
            aria-label="Specter — início"
            className="z-10 flex shrink-0 items-center"
            onMouseEnter={scheduleClose}
          >
            <span
              className={cn(
                "font-serif text-[26px] leading-none tracking-tight transition-colors duration-300",
                dark
                  ? openMenu !== null
                    ? "text-ink-foreground"
                    : "text-foreground"
                  : "text-white",
              )}
            >
              Specter
            </span>
          </Link>

          {/*
           * Nav central — sempre visível (Harvey nunca esconde a nav).
           * Plataforma e Soluções têm chevron e abrem mega-menu em hover.
           */}
          <nav
            aria-label="Navegação principal"
            className="pointer-events-auto absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-9 md:flex"
          >
            {MENU_TRIGGERS.map((trigger) => {
              const isOpen = openMenu === trigger.kind
              return (
                <button
                  key={trigger.kind}
                  type="button"
                  aria-haspopup="true"
                  aria-expanded={isOpen}
                  onMouseEnter={() => openImmediate(trigger.kind)}
                  onMouseLeave={scheduleClose}
                  onFocus={() => openImmediate(trigger.kind)}
                  onClick={() =>
                    setOpenMenu(isOpen ? null : trigger.kind)
                  }
                  className={cn(
                    "inline-flex items-center gap-1 text-[13.5px] tracking-[0.005em] transition-colors duration-200",
                    openMenu !== null
                      ? "text-ink-foreground/80 hover:text-ink-foreground"
                      : scrolled
                        ? "text-foreground/75 hover:text-foreground"
                        : "text-white/80 hover:text-white",
                    isOpen &&
                      (openMenu !== null
                        ? "text-ink-foreground"
                        : scrolled
                          ? "text-foreground"
                          : "text-white"),
                  )}
                >
                  {trigger.label}
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 transition-transform duration-200",
                      isOpen ? "rotate-180" : "rotate-0",
                    )}
                    strokeWidth={1.5}
                  />
                </button>
              )
            })}

            {SIMPLE_NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onMouseEnter={scheduleClose}
                className={cn(
                  "text-[13.5px] tracking-[0.005em] transition-colors duration-200",
                  openMenu !== null
                    ? "text-ink-foreground/80 hover:text-ink-foreground"
                    : scrolled
                      ? "text-foreground/75 hover:text-foreground"
                      : "text-white/80 hover:text-white",
                )}
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Actions desktop — escondidas em <md, onde o hamburguer
              assume o controle. */}
          <div
            className="z-10 ml-auto hidden shrink-0 items-center gap-5 md:flex"
            onMouseEnter={scheduleClose}
          >
            <SpecterLink
              href="/login"
              className={cn(
                "text-[13.5px] tracking-[0.005em] transition-colors duration-200",
                openMenu !== null
                  ? "text-ink-foreground/80 hover:text-ink-foreground"
                  : scrolled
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
                openMenu !== null
                  ? "bg-ink-foreground text-ink hover:scale-[1.02]"
                  : scrolled
                    ? "bg-foreground text-background hover:brightness-110"
                    : "bg-white text-ink hover:scale-[1.02]",
              )}
            >
              Solicitar demonstração
            </SpecterLink>
          </div>

          {/* Hamburguer mobile — visível apenas em <md, alinhado ao
              canto direito (mirror do harvey.ai). Os dois traços do
              ícone ficam brancos sobre o vídeo do hero (over-hero) e
              ink quando a página rola para o cream. */}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menu"
            aria-expanded={mobileOpen}
            className={cn(
              "z-10 ml-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors md:hidden",
              scrolled
                ? "text-foreground hover:bg-foreground/5"
                : "text-white hover:bg-white/10",
            )}
          >
            <Menu className="h-6 w-6" strokeWidth={1.75} />
          </button>
        </div>

        {/* Mega-menu panel */}
        {openMenu !== null ? (
          <SiteMegaMenu
            kind={openMenu}
            onClose={() => setOpenMenu(null)}
            onMouseEnter={clearCloseTimer}
            onMouseLeave={scheduleClose}
          />
        ) : null}
      </header>

      {/* Backdrop atrás do mega-menu para escurecer o resto da página */}
      {openMenu !== null ? (
        <button
          type="button"
          aria-label="Fechar menu"
          onClick={() => setOpenMenu(null)}
          className="fixed inset-0 z-40 cursor-default bg-ink/50 backdrop-blur-[1px] sm:top-9"
        />
      ) : null}

      {/* Drawer mobile — montado fora do <header> para garantir que
          cubra inclusive a topbar utility (z-[80] vs. topbar z-[60]). */}
      <SiteMobileMenu
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />
    </>
  )
}
