"use client"

import { useEffect, useRef, useState } from "react"
import { Phone, PhoneCall, PhoneOff } from "lucide-react"
import { cn } from "@/lib/utils"

type Phase = "incoming" | "active"

export function PhoneWidget() {
  const [phase, setPhase] = useState<Phase>("incoming")
  const [seconds, setSeconds] = useState(0)
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Cycle: incoming (3.4s) -> active (5s) -> back to incoming
  useEffect(() => {
    if (phase === "incoming") {
      const t = setTimeout(() => setPhase("active"), 3400)
      return () => clearTimeout(t)
    }
    // active phase: start timer, end after 5s
    setSeconds(0)
    tickRef.current = setInterval(() => setSeconds((s) => s + 1), 1000)
    const t = setTimeout(() => {
      if (tickRef.current) clearInterval(tickRef.current)
      setPhase("incoming")
    }, 5000)
    return () => {
      clearTimeout(t)
      if (tickRef.current) clearInterval(tickRef.current)
    }
  }, [phase])

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60)
      .toString()
      .padStart(2, "0")
    const sec = (s % 60).toString().padStart(2, "0")
    return `${m}:${sec}`
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "glass-card pointer-events-auto relative w-[280px] overflow-hidden rounded-2xl p-4",
        "shadow-[0_20px_60px_-20px_rgba(0,0,0,0.8)]",
      )}
    >
      {/* Status dot + label */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span
              className={cn(
                "absolute inline-flex h-full w-full rounded-full opacity-75",
                phase === "incoming"
                  ? "animate-ping bg-gold"
                  : "bg-emerald-400",
              )}
            />
            <span
              className={cn(
                "relative inline-flex h-2 w-2 rounded-full",
                phase === "incoming" ? "bg-gold" : "bg-emerald-400",
              )}
            />
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            {phase === "incoming" ? "Chamada Recebida" : "Em Chamada"}
          </span>
        </div>
        <span className="font-mono text-[10px] tracking-wider text-muted-foreground">
          {phase === "active" ? formatTime(seconds) : "—:—"}
        </span>
      </div>

      <div className="my-3 h-px w-full bg-gradient-to-r from-transparent via-border to-transparent" />

      {/* Caller / Connected */}
      <div className="flex items-center gap-3">
        <div className="relative">
          <div
            className={cn(
              "flex h-11 w-11 items-center justify-center rounded-full border",
              phase === "incoming"
                ? "border-gold/40 bg-gold/10 animate-ring-glow"
                : "border-emerald-400/40 bg-emerald-400/10",
            )}
          >
            {phase === "incoming" ? (
              <Phone
                className="h-5 w-5 text-gold animate-ring-pulse"
                strokeWidth={1.6}
              />
            ) : (
              <PhoneCall
                className="h-5 w-5 text-emerald-400"
                strokeWidth={1.6}
              />
            )}
          </div>
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-serif text-base text-foreground">
            Cliente Premium
          </span>
          <span className="truncate font-mono text-[10px] tracking-wider text-muted-foreground">
            {phase === "incoming"
              ? "+55 11 • Linha Direta"
              : "Criptografia E2E ativa"}
          </span>
        </div>
      </div>

      {/* Action area */}
      <div className="mt-4">
        {phase === "incoming" ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-label="Recusar chamada"
              className="flex h-9 items-center justify-center gap-1.5 rounded-md border border-border bg-secondary/60 text-[12px] text-muted-foreground transition-colors hover:bg-secondary"
            >
              <PhoneOff className="h-3.5 w-3.5" strokeWidth={1.6} />
              Recusar
            </button>
            <button
              type="button"
              aria-label="Atender chamada"
              onClick={() => setPhase("active")}
              className="flex h-9 items-center justify-center gap-1.5 rounded-md bg-emerald-500/90 text-[12px] font-medium text-black transition-colors hover:bg-emerald-400"
            >
              <PhoneCall className="h-3.5 w-3.5" strokeWidth={2} />
              Atender
            </button>
          </div>
        ) : (
          <Waveform />
        )}
      </div>
    </div>
  )
}

function Waveform() {
  // 22 bars animated via CSS — each with delay
  const bars = Array.from({ length: 22 })
  return (
    <div className="flex h-9 items-center justify-between gap-[3px] rounded-md border border-border/60 bg-black/40 px-2">
      {bars.map((_, i) => (
        <span
          key={i}
          className="block w-[2px] rounded-full bg-emerald-400/80"
          style={{
            animation: `waveBar 1.1s ease-in-out ${(i % 11) * 0.07}s infinite`,
            height: "30%",
          }}
        />
      ))}
      <style jsx>{`
        @keyframes waveBar {
          0%, 100% { height: 18%; opacity: 0.5; }
          50% { height: 90%; opacity: 1; }
        }
      `}</style>
    </div>
  )
}
