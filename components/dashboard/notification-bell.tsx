"use client"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { Bell, Check } from "lucide-react"
import { useNotifications } from "@/hooks/use-notifications"
import { relativeTime } from "@/lib/format/relative-time"

interface Props {
  variant?: "topbar" | "mobile"
}

/**
 * Sino de notificações em tempo real (Supabase Realtime).
 * - Badge com contagem de não lidas (em tempo real, via INSERT subscription)
 * - Popover com últimas 30 notificações
 * - Marca como lida ao clicar; "Marcar todas como lidas" no topo
 */
export function NotificationBell({ variant = "topbar" }: Props) {
  const { items, unread, markAllRead, markRead } = useNotifications()
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)
  const [now, setNow] = useState<Date>(() => new Date())

  useEffect(() => {
    if (!open) return
    function onDocClick(e: MouseEvent) {
      if (!wrapRef.current) return
      if (!wrapRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    function onEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("mousedown", onDocClick)
    document.addEventListener("keydown", onEsc)
    return () => {
      document.removeEventListener("mousedown", onDocClick)
      document.removeEventListener("keydown", onEsc)
    }
  }, [open])

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])

  const buttonClass =
    variant === "mobile"
      ? "relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground active:scale-95"
      : "relative flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        aria-label={
          unread > 0
            ? `Notificações — ${unread} não lida${unread > 1 ? "s" : ""}`
            : "Notificações"
        }
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={buttonClass}
      >
        <Bell className="h-4 w-4" strokeWidth={1.6} />
        {unread > 0 ? (
          <span
            aria-hidden
            className="absolute -right-0.5 -top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full border border-background bg-foreground px-1 text-[9px] font-medium leading-none text-background"
          >
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Notificações"
          className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-border bg-popover shadow-2xl"
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div className="flex flex-col">
              <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Notificações
              </span>
              <span className="text-xs text-foreground">
                {unread > 0
                  ? `${unread} não lida${unread > 1 ? "s" : ""}`
                  : "Tudo em dia"}
              </span>
            </div>
            {unread > 0 ? (
              <button
                type="button"
                onClick={() => void markAllRead()}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1 text-[10px] uppercase tracking-[0.18em] text-foreground transition-colors hover:border-foreground/30"
              >
                <Check className="h-3 w-3" />
                Marcar lidas
              </button>
            ) : null}
          </div>

          <ul className="max-h-[24rem] divide-y divide-border/60 overflow-y-auto">
            {items.length === 0 ? (
              <li className="px-4 py-6 text-pretty text-xs leading-relaxed text-muted-foreground">
                Você ainda não tem notificações. Quando o Specter concluir uma
                peça, dossiê ou cálculo, você verá aqui em tempo real.
              </li>
            ) : (
              items.map((n) => {
                const inner = (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                        {n.module ?? "Specter"}
                      </span>
                      <span className="shrink-0 text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                        {relativeTime(n.created_at, now)}
                      </span>
                    </div>
                    <p className="mt-1 text-pretty text-sm text-foreground">
                      {n.title}
                    </p>
                    {n.detail ? (
                      <p className="mt-1 text-pretty text-xs leading-relaxed text-muted-foreground">
                        {n.detail}
                      </p>
                    ) : null}
                  </>
                )
                const baseClass =
                  "flex min-w-0 flex-col gap-1 px-4 py-3 text-left transition-colors " +
                  (!n.read_at ? "bg-foreground/[0.025]" : "")
                if (n.link) {
                  return (
                    <li key={n.id}>
                      <Link
                        href={n.link}
                        onClick={() => {
                          if (!n.read_at) void markRead(n.id)
                          setOpen(false)
                        }}
                        className={baseClass + " hover:bg-foreground/[0.04]"}
                      >
                        {inner}
                      </Link>
                    </li>
                  )
                }
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => {
                        if (!n.read_at) void markRead(n.id)
                      }}
                      className={
                        baseClass +
                        " w-full hover:bg-foreground/[0.04] focus:outline-none"
                      }
                    >
                      {inner}
                    </button>
                  </li>
                )
              })
            )}
          </ul>
        </div>
      ) : null}
    </div>
  )
}
