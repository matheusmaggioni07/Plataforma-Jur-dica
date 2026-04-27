"use client"

import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

type Phase = "ringing" | "answering" | "connected"

export function PhoneCallBadge({ className }: { className?: string }) {
  const [phase, setPhase] = useState<Phase>("ringing")
  const [seconds, setSeconds] = useState(0)

  useEffect(() => {
    let timers: ReturnType<typeof setTimeout>[] = []

    const cycle = () => {
      setPhase("ringing")
      setSeconds(0)
      timers.push(
        setTimeout(() => setPhase("answering"), 5200),
        setTimeout(() => setPhase("connected"), 6200),
      )
    }

    cycle()
    const id = setInterval(cycle, 16000)
    return () => {
      clearInterval(id)
      timers.forEach(clearTimeout)
    }
  }, [])

  useEffect(() => {
    if (phase !== "connected") return
    const id = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(id)
  }, [phase])

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0")
  const ss = String(seconds % 60).padStart(2, "0")

  return (
    <div
      className={cn(
        "pointer-events-none flex w-full max-w-sm items-center gap-3 rounded-2xl border border-border/70 bg-card/70 p-3 pr-4 shadow-2xl backdrop-blur-xl",
        className,
      )}
      role="status"
      aria-live="polite"
    >
      {/* Phone icon w/ ring animation */}
      <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
        {phase === "ringing" && (
          <>
            <span
              aria-hidden
              className="absolute inset-0 rounded-full border border-gold/30 animate-ring-glow"
            />
            <span
              aria-hidden
              className="absolute inset-1 rounded-full border border-gold/20 animate-ring-glow"
              style={{ animationDelay: "0.4s" }}
            />
          </>
        )}
        <span
          className={cn(
            "relative flex h-10 w-10 items-center justify-center rounded-full transition-colors",
            phase === "connected"
              ? "bg-gold text-background"
              : "bg-secondary text-gold border border-gold/30",
          )}
        >
          <svg
            viewBox="0 0 24 24"
            className={cn(
              "h-5 w-5",
              phase === "ringing" && "animate-ring-pulse",
            )}
            aria-hidden
          >
            <path
              d="M5.5 4.5C5.5 3.67 6.17 3 7 3h2.4c.45 0 .85.3.97.74l1.04 3.74c.12.43-.04.89-.4 1.16l-1.6 1.2c.93 1.95 2.5 3.52 4.45 4.45l1.2-1.6c.27-.36.73-.52 1.16-.4l3.74 1.04c.44.12.74.52.74.97V18c0 .83-.67 1.5-1.5 1.5C10.6 19.5 4.5 13.4 4.5 5.5z"
              fill="currentColor"
            />
          </svg>
        </span>
      </div>

      {/* Caller info / status */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            {phase === "ringing"
              ? "Chamada recebida"
              : phase === "answering"
                ? "Conectando…"
                : "Em chamada"}
          </span>
          <span
            aria-hidden
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              phase === "connected"
                ? "bg-emerald-400 shadow-[0_0_8px_oklch(0.7_0.18_150_/_0.8)]"
                : "bg-gold",
            )}
          />
        </div>
        <span className="truncate font-serif text-base text-foreground">
          {phase === "connected" ? "S. Goodman" : "Caso 23.418-LX"}
        </span>
        <span className="truncate text-xs text-muted-foreground">
          {phase === "ringing"
            ? "Tribunal de Justiça • Linha segura"
            : phase === "answering"
              ? "Estabelecendo canal criptografado"
              : `Better Call AI • ${mm}:${ss}`}
        </span>
      </div>

      {/* Call buttons */}
      <div className="flex shrink-0 flex-col items-center gap-1">
        {phase === "ringing" ? (
          <span className="flex h-7 items-center gap-1 rounded-full bg-emerald-500/15 px-2 text-[10px] font-medium uppercase tracking-wider text-emerald-400">
            <span className="h-1 w-1 animate-pulse rounded-full bg-emerald-400" />
            Atender
          </span>
        ) : (
          <span className="flex h-7 items-center gap-1 rounded-full bg-gold/15 px-2 text-[10px] font-medium uppercase tracking-wider text-gold">
            Ao vivo
          </span>
        )}
      </div>
    </div>
  )
}
