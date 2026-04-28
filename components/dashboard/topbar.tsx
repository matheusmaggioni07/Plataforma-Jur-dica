"use client"

import { Bell, Search, Sparkles } from "lucide-react"

export function DashboardTopbar({ subtitle }: { subtitle?: string }) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/80 px-6 backdrop-blur-xl lg:px-8">
      <div className="flex items-center gap-3">
        <span className="hidden text-[10px] uppercase tracking-[0.3em] text-muted-foreground sm:inline">
          {subtitle ?? "Terminal · Sessão ativa"}
        </span>
      </div>

      <div className="flex items-center gap-3">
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

        <span className="hidden items-center gap-2 rounded-full border border-foreground/10 bg-foreground/[0.04] px-3 py-1.5 text-[10px] uppercase tracking-[0.22em] text-foreground sm:inline-flex">
          <Sparkles className="h-3 w-3 text-gold" />
          Plano Letal
        </span>
      </div>
    </header>
  )
}
