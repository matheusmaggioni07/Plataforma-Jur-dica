"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  LayoutDashboard,
  ScrollText,
  Brain,
  Calculator,
  Scan,
  Search,
  LayoutTemplate,
  MessagesSquare,
  LogOut,
  Menu,
  Bell,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { createClient } from "@/lib/supabase/client"
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"

const items = [
  { href: "/dashboard", label: "Visão Geral", icon: LayoutDashboard, code: "00" },
  { href: "/dashboard/closer", label: "Ross", icon: ScrollText, code: "I" },
  { href: "/dashboard/julgador", label: "Harvey", icon: Brain, code: "II" },
  { href: "/dashboard/calculo", label: "Louis", icon: Calculator, code: "III" },
  { href: "/dashboard/scanner", label: "Saul", icon: Scan, code: "IV" },
  { href: "/dashboard/dossie", label: "Sherlock", icon: Search, code: "V" },
  { href: "/dashboard/architect", label: "Architect", icon: LayoutTemplate, code: "VI" },
  { href: "/dashboard/chat", label: "Conselho IA", icon: MessagesSquare, code: "VII" },
]

function initials(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((n) => n[0])
      .join("")
      .toUpperCase() || "S"
  )
}

/**
 * Conteúdo compartilhado entre o aside fixo desktop e o Sheet mobile.
 * Mantém a hierarquia visual idêntica para preservar a sensação de
 * Terminal premium em qualquer breakpoint.
 */
function SidebarBody({
  userName,
  userEmail,
  pathname,
  onLinkClick,
}: {
  userName: string
  userEmail: string
  pathname: string
  onLinkClick?: () => void
}) {
  const router = useRouter()

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    onLinkClick?.()
    router.push("/login")
    router.refresh()
  }

  return (
    <div className="flex h-full flex-col bg-sidebar">
      {/* Logo */}
      <div className="flex h-16 items-center gap-2.5 border-b border-sidebar-border px-6">
        <Link
          href="/"
          onClick={onLinkClick}
          className="flex items-center gap-2.5"
        >
          <span
            aria-hidden
            className="relative flex h-7 w-7 items-center justify-center rounded-full border border-foreground/15 bg-foreground"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-gold-bright" />
          </span>
          <span className="font-serif text-base tracking-tight text-foreground">
            Better Call <span className="italic text-gold">AI</span>
          </span>
        </Link>
      </div>

      {/* Section title */}
      <div className="px-6 pt-6">
        <span className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
          Terminal
        </span>
      </div>

      {/* Nav */}
      <nav
        className="mt-3 flex-1 overflow-y-auto px-3"
        aria-label="Navegação do terminal"
      >
        <ul className="flex flex-col gap-0.5">
          {items.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href))
            const Icon = item.icon
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onLinkClick}
                  className={cn(
                    "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all",
                    isActive
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground active:bg-sidebar-accent",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors",
                      isActive
                        ? "border-background/25 bg-background/10 text-background"
                        : "border-sidebar-border bg-card text-muted-foreground group-hover:border-foreground/40 group-hover:text-foreground",
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="flex-1 truncate">{item.label}</span>
                  <span
                    className={cn(
                      "font-serif text-[10px] italic tracking-[0.2em]",
                      isActive ? "text-background/70" : "text-muted-foreground/60",
                    )}
                  >
                    {item.code}
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      {/* User card */}
      <div className="border-t border-sidebar-border p-4">
        <div className="flex items-center gap-3 rounded-xl border border-sidebar-border bg-card p-3 shadow-[0_1px_2px_0_oklch(0_0_0/0.04)]">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-foreground font-serif text-sm text-background">
            {initials(userName)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-foreground">{userName}</p>
            <p className="truncate text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              {userEmail || "Sessão segura"}
            </p>
          </div>
          <button
            type="button"
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
            aria-label="Sair do terminal"
            onClick={handleLogout}
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}

/**
 * DashboardSidebar
 *
 * Renderiza:
 * - Desktop (≥md): aside fixo de 288px na lateral esquerda.
 * - Mobile (<md): header sticky com hamburger + logo + sino, e Sheet
 *   slide-in com a navegação completa. Substitui a antiga ausência total
 *   de navegação no celular.
 */
export function DashboardSidebar({
  userName,
  userEmail = "",
}: {
  userName: string
  userEmail?: string
}) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden w-72 shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex md:fixed md:inset-y-0 md:left-0 md:z-40">
        <SidebarBody
          userName={userName}
          userEmail={userEmail}
          pathname={pathname}
        />
      </aside>

      {/* Mobile header (apenas <md) */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-sidebar-border bg-sidebar/95 px-4 backdrop-blur-xl md:hidden">
        <button
          type="button"
          aria-label="Abrir menu de navegação"
          onClick={() => setOpen(true)}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors hover:bg-secondary active:scale-95"
        >
          <Menu className="h-4 w-4" strokeWidth={1.6} />
        </button>

        <Link
          href="/dashboard"
          className="flex min-w-0 items-center gap-2"
          aria-label="Better Call AI — Visão Geral"
        >
          <span
            aria-hidden
            className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-foreground/15 bg-foreground"
          >
            <span className="h-1 w-1 rounded-full bg-gold-bright" />
          </span>
          <span className="truncate font-serif text-sm tracking-tight text-foreground">
            Better Call <span className="italic text-gold">AI</span>
          </span>
        </Link>

        <button
          type="button"
          aria-label="Notificações"
          className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground active:scale-95"
        >
          <Bell className="h-4 w-4" strokeWidth={1.6} />
          <span
            aria-hidden
            className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-gold"
          />
        </button>
      </header>

      {/* Mobile drawer (Sheet) */}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="left"
          className="w-[20rem] max-w-[85vw] gap-0 border-sidebar-border bg-sidebar p-0 md:hidden"
        >
          <SheetTitle className="sr-only">Menu de navegação</SheetTitle>
          <SheetDescription className="sr-only">
            Navegue entre os módulos do Terminal Better Call AI: Ross, Harvey,
            Louis, Saul, Sherlock, Architect e Conselho IA.
          </SheetDescription>
          <SidebarBody
            userName={userName}
            userEmail={userEmail}
            pathname={pathname}
            onLinkClick={() => setOpen(false)}
          />
        </SheetContent>
      </Sheet>
    </>
  )
}
