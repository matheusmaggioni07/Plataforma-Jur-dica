"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  LayoutDashboard,
  ScrollText,
  Brain,
  Calculator,
  Scan,
  FileSearch,
  LayoutTemplate,
  MessagesSquare,
  LogOut,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { createClient } from "@/lib/supabase/client"

const items = [
  { href: "/dashboard", label: "Visão Geral", icon: LayoutDashboard, code: "00" },
  { href: "/dashboard/closer", label: "The Closer", icon: ScrollText, code: "I" },
  { href: "/dashboard/julgador", label: "Mente do Julgador", icon: Brain, code: "II" },
  { href: "/dashboard/calculo", label: "Cálculo Letal", icon: Calculator, code: "III" },
  { href: "/dashboard/scanner", label: "Scanner de Provas", icon: Scan, code: "IV" },
  { href: "/dashboard/dossie", label: "Dossiê Total", icon: FileSearch, code: "V" },
  { href: "/dashboard/architect", label: "Architect", icon: LayoutTemplate, code: "VI" },
  { href: "/dashboard/chat", label: "Conselho IA", icon: MessagesSquare, code: "VII" },
]

export function DashboardSidebar({
  userName,
  userEmail,
}: {
  userName: string
  userEmail?: string
}) {
  const pathname = usePathname()
  const router = useRouter()

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push("/login")
    router.refresh()
  }

  return (
    <aside className="hidden w-72 shrink-0 flex-col border-r border-border/60 bg-background/60 backdrop-blur-xl md:flex md:fixed md:inset-y-0 md:left-0 md:z-40">
      {/* Logo */}
      <div className="flex h-16 items-center gap-2.5 border-b border-border/60 px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span
            aria-hidden
            className="relative flex h-7 w-7 items-center justify-center rounded-full border border-gold/40 bg-gold/5"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-gold shadow-[0_0_10px_2px_oklch(0.78_0.13_85_/_0.6)]" />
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
      <nav className="mt-3 flex-1 overflow-y-auto px-3" aria-label="Navegação do terminal">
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
                  className={cn(
                    "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all",
                    isActive
                      ? "bg-secondary/80 text-foreground"
                      : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition-colors",
                      isActive
                        ? "border-gold/40 bg-gold/10 text-gold"
                        : "border-border/60 bg-background/40 text-muted-foreground group-hover:border-neon/30 group-hover:text-foreground",
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="flex-1 truncate">{item.label}</span>
                  <span
                    className={cn(
                      "font-serif text-[10px] italic tracking-[0.2em]",
                      isActive ? "text-gold/80" : "text-muted-foreground/60",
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
      <div className="border-t border-border/60 p-4">
        <div className="glass-card flex items-center gap-3 rounded-xl p-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-gold/40 bg-gold/10 font-serif text-sm text-gold">
            {userName
              .split(" ")
              .filter(Boolean)
              .slice(0, 2)
              .map((n) => n[0])
              .join("")
              .toUpperCase() || "S"}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-foreground">{userName}</p>
            <p className="truncate text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              {userEmail || "Sessão segura"}
            </p>
          </div>
          <button
            type="button"
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive-foreground"
            aria-label="Sair do terminal"
            onClick={handleLogout}
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  )
}
