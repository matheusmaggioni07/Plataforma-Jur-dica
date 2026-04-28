"use client"

import { Bell, Search, Sparkles } from "lucide-react"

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
          {subtitle ?? "Terminal · Sessão ativa"}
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

        <button
          type="button"
          aria-label="Notificações"
          className="relative flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
        >
          <Bell className="h-4 w-4" />
          <span
            aria-hidden
            className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-gold"
          />
        </button>

        <span className="hidden items-center gap-2 rounded-full border border-foreground/10 bg-foreground/[0.04] px-3 py-1.5 text-[10px] uppercase tracking-[0.22em] text-foreground lg:inline-flex">
          <Sparkles className="h-3 w-3 text-gold" />
          Plano Letal
        </span>
      </div>
    </header>
  )
}
