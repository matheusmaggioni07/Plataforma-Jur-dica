"use client"

import Link from "next/link"
import { Search } from "lucide-react"
import { NotificationBell } from "@/components/dashboard/notification-bell"

/**
 * Topbar das páginas internas.
 *
 * Renderizado APENAS em desktop (≥md). Em mobile, o header equivalente é
 * fornecido pelo `DashboardSidebar` (logo + hamburger + sino), que já cobre
 * navegação e notificações no celular sem desperdiçar viewport.
 */
export function DashboardTopbar({ subtitle }: { subtitle?: string }) {
  return (
    <header className="sticky top-0 z-30 hidden h-16 items-center justify-between gap-4 border-b border-border bg-background/80 px-6 backdrop-blur-xl md:flex lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        <span className="truncate text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
          {subtitle ?? "Plataforma · Sessão ativa"}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <div className="relative hidden items-center md:flex">
          <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="search"
            placeholder="Buscar processos, juízes, partes…"
            className="h-9 w-72 rounded-full border border-border bg-card pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground outline-none transition-colors focus:border-foreground/40 focus:ring-2 focus:ring-foreground/5"
            aria-label="Buscar"
          />
        </div>

        <NotificationBell variant="topbar" />

        <Link
          href="/planos"
          aria-label="Ver planos"
          className="hidden items-center gap-2 rounded-full border border-foreground/15 bg-foreground/[0.04] px-3 py-1.5 text-[10px] uppercase tracking-[0.22em] text-foreground transition-colors hover:border-foreground/35 hover:bg-foreground/[0.08] focus-visible:border-foreground/35 focus-visible:bg-foreground/[0.08] focus-visible:outline-none lg:inline-flex"
        >
          <span aria-hidden className="h-1 w-1 rounded-full bg-foreground" />
          Planos
        </Link>
      </div>
    </header>
  )
}
