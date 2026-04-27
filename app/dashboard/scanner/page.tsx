"use client"

import { useEffect, useRef, useState } from "react"
import {
  AlertTriangle,
  Download,
  Flag,
  Mic,
  MicOff,
  Trash2,
  Waves,
} from "lucide-react"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import { PageHeader } from "@/components/dashboard/page-header"

type Entry = {
  id: string
  ts: number
  speaker: string
  text: string
  flagged?: boolean
}

// Minimal Web Speech API typing
type SpeechRecognitionResult = {
  isFinal: boolean
  0: { transcript: string }
}
type SpeechRecognitionEvent = {
  resultIndex: number
  results: ArrayLike<ArrayLike<SpeechRecognitionResult> & { isFinal: boolean; 0: { transcript: string } }>
}
type SpeechRecognitionInstance = {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((event: SpeechRecognitionEvent) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}
type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance

export default function ScannerPage() {
  const [supported, setSupported] = useState<boolean | null>(null)
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState("")
  const [entries, setEntries] = useState<Entry[]>([])
  const [speaker, setSpeaker] = useState("Depoente")
  const [error, setError] = useState<string | null>(null)
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null)
  const startedAtRef = useRef<number | null>(null)
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    const SR =
      (typeof window !== "undefined" &&
        ((window as unknown as { SpeechRecognition?: SpeechRecognitionConstructor })
          .SpeechRecognition ||
          (window as unknown as { webkitSpeechRecognition?: SpeechRecognitionConstructor })
            .webkitSpeechRecognition)) ||
      null
    setSupported(Boolean(SR))
  }, [])

  useEffect(() => {
    if (!listening) return
    const id = setInterval(() => {
      if (startedAtRef.current) {
        setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000))
      }
    }, 250)
    return () => clearInterval(id)
  }, [listening])

  function start() {
    setError(null)
    const SR =
      (window as unknown as { SpeechRecognition?: SpeechRecognitionConstructor })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: SpeechRecognitionConstructor })
        .webkitSpeechRecognition
    if (!SR) {
      setError("Seu navegador não suporta reconhecimento de fala.")
      return
    }
    const rec = new SR()
    rec.lang = "pt-BR"
    rec.interimResults = true
    rec.continuous = true

    rec.onresult = (event) => {
      let interimText = ""
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i] as unknown as {
          isFinal: boolean
          0: { transcript: string }
        }
        const text = result[0].transcript
        if (result.isFinal) {
          setEntries((prev) => [
            ...prev,
            {
              id: crypto.randomUUID(),
              ts: Date.now(),
              speaker,
              text: text.trim(),
            },
          ])
          interimText = ""
        } else {
          interimText += text
        }
      }
      setInterim(interimText)
    }
    rec.onerror = (event) => {
      setError(`Erro no reconhecimento: ${event.error}`)
    }
    rec.onend = () => {
      setListening(false)
      setInterim("")
    }

    recognitionRef.current = rec
    startedAtRef.current = Date.now()
    setElapsed(0)
    rec.start()
    setListening(true)
  }

  function stop() {
    recognitionRef.current?.stop()
    recognitionRef.current = null
    setListening(false)
  }

  function clearAll() {
    stop()
    setEntries([])
    setInterim("")
    setElapsed(0)
    startedAtRef.current = null
  }

  function flag(id: string) {
    setEntries((prev) =>
      prev.map((e) => (e.id === id ? { ...e, flagged: !e.flagged } : e)),
    )
  }

  function exportTranscript() {
    const lines = entries.map((e) => {
      const t = new Date(e.ts).toLocaleTimeString("pt-BR")
      return `[${t}] ${e.speaker}: ${e.text}${e.flagged ? "  [⚑ contradição]" : ""}`
    })
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "scanner-transcricao.txt"
    a.click()
    URL.revokeObjectURL(url)
  }

  const flaggedCount = entries.filter((e) => e.flagged).length
  const wordCount = entries.reduce((acc, e) => acc + e.text.split(/\s+/).length, 0)

  return (
    <>
      <DashboardTopbar subtitle="Módulo IV · Scanner de Provas" />
      <PageHeader
        index="IV"
        eyebrow="Scanner de provas"
        title={
          <>
            Transcrição forense{" "}
            <span className="gold-text italic">em tempo real</span>.
          </>
        }
        description="Capture audiências ao vivo pelo microfone do navegador. Marque contradições, exporte o transcript e cruze com peças do processo."
      />

      <div className="grid gap-5 px-6 py-8 lg:grid-cols-5 lg:px-8">
        {/* Controls */}
        <aside className="glass-card flex flex-col gap-5 rounded-2xl p-6 lg:col-span-2">
          <div className="flex items-center gap-3 border-b border-border/60 pb-4">
            <span
              aria-hidden
              className={
                "flex h-9 w-9 items-center justify-center rounded-full border " +
                (listening
                  ? "animate-ring-glow border-gold/40 bg-gold/10 text-gold"
                  : "border-border/60 bg-background/40 text-muted-foreground")
              }
            >
              {listening ? <Waves className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </span>
            <div className="flex-1">
              <p className="font-serif text-base text-foreground">
                {listening ? "Captura ativa" : "Captura ociosa"}
              </p>
              <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                {listening
                  ? `Em andamento · ${formatTime(elapsed)}`
                  : "Pronto para iniciar"}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Locutor atual
            </label>
            <select
              value={speaker}
              onChange={(e) => setSpeaker(e.target.value)}
              className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground outline-none transition-colors focus:border-gold/50"
            >
              <option value="Depoente">Depoente</option>
              <option value="Testemunha">Testemunha</option>
              <option value="Magistrado">Magistrado</option>
              <option value="Advogado A">Advogado A</option>
              <option value="Advogado B">Advogado B</option>
              <option value="MP">MP</option>
            </select>
            <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Trocar antes de cada nova fala para identificar locutor.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!listening ? (
              <button
                type="button"
                onClick={start}
                disabled={supported === false}
                className="gold-button inline-flex h-10 items-center gap-2 rounded-md px-4 text-xs font-medium tracking-wide text-black disabled:opacity-50"
              >
                <Mic className="h-3.5 w-3.5" /> Iniciar captura
              </button>
            ) : (
              <button
                type="button"
                onClick={stop}
                className="inline-flex h-10 items-center gap-2 rounded-md border border-destructive/50 bg-destructive/15 px-4 text-xs uppercase tracking-[0.18em] text-destructive-foreground transition-colors hover:border-destructive/80"
              >
                <MicOff className="h-3.5 w-3.5" /> Parar
              </button>
            )}
            <button
              type="button"
              onClick={exportTranscript}
              disabled={entries.length === 0}
              className="inline-flex h-10 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-4 text-xs uppercase tracking-[0.18em] text-foreground transition-colors hover:border-gold/40 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" /> Exportar
            </button>
            <button
              type="button"
              onClick={clearAll}
              disabled={entries.length === 0 && !listening}
              className="inline-flex h-10 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-4 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-gold/40 hover:text-foreground disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" /> Limpar
            </button>
          </div>

          {error ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive-foreground"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5" />
              <span>{error}</span>
            </div>
          ) : null}
          {supported === false ? (
            <div
              role="status"
              className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
            >
              Web Speech API não disponível neste navegador. Use Chrome ou Edge desktop.
            </div>
          ) : null}

          {/* Stats */}
          <div className="grid grid-cols-3 gap-2 border-t border-border/60 pt-4">
            <Stat label="Falas" value={String(entries.length)} />
            <Stat label="Palavras" value={String(wordCount)} />
            <Stat
              label="Contradições"
              value={String(flaggedCount)}
              accent={flaggedCount > 0 ? "gold" : "neutral"}
            />
          </div>
        </aside>

        {/* Transcript */}
        <section className="glass-card flex h-full min-h-[560px] flex-col overflow-hidden rounded-2xl lg:col-span-3">
          <div className="flex items-center justify-between border-b border-border/60 px-5 py-3">
            <div className="flex items-center gap-2">
              <span
                aria-hidden
                className={
                  "h-1.5 w-1.5 rounded-full " +
                  (listening
                    ? "bg-gold shadow-[0_0_8px_oklch(0.78_0.13_85_/_0.8)] animate-pulse"
                    : "bg-muted-foreground/40")
                }
              />
              <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                {listening ? "Transcrição ao vivo" : "Transcrição"}
              </span>
            </div>
            <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              pt-BR · 16 kHz
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-5">
            {entries.length === 0 && !interim ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 text-center text-muted-foreground">
                <Mic className="h-8 w-8 text-gold/70" />
                <p className="font-serif text-lg tracking-tight text-foreground">
                  O microfone aguarda.
                </p>
                <p className="max-w-xs text-pretty text-xs">
                  Inicie a captura para que o Scanner transcreva e indexe cada fala da
                  audiência em tempo real.
                </p>
              </div>
            ) : (
              <ul className="flex flex-col gap-3">
                {entries.map((e) => (
                  <li
                    key={e.id}
                    className={
                      "rounded-lg border bg-background/40 p-3 transition-colors " +
                      (e.flagged
                        ? "border-gold/50 bg-gold/5"
                        : "border-border/60 hover:border-border")
                    }
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] uppercase tracking-[0.22em] text-gold">
                          {e.speaker}
                        </span>
                        <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                          {new Date(e.ts).toLocaleTimeString("pt-BR")}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => flag(e.id)}
                        className={
                          "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] uppercase tracking-[0.18em] transition-colors " +
                          (e.flagged
                            ? "border-gold/60 bg-gold/10 text-gold"
                            : "border-border/80 text-muted-foreground hover:border-gold/40 hover:text-foreground")
                        }
                      >
                        <Flag className="h-3 w-3" />
                        {e.flagged ? "Contradição" : "Sinalizar"}
                      </button>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-foreground">{e.text}</p>
                  </li>
                ))}
                {interim ? (
                  <li className="rounded-lg border border-dashed border-border/60 bg-background/30 p-3 text-sm leading-relaxed text-muted-foreground">
                    <span className="text-[10px] uppercase tracking-[0.22em] text-gold">
                      {speaker} · ao vivo
                    </span>
                    <p className="mt-2">{interim}…</p>
                  </li>
                ) : null}
              </ul>
            )}
          </div>
        </section>
      </div>
    </>
  )
}

function Stat({
  label,
  value,
  accent = "neutral",
}: {
  label: string
  value: string
  accent?: "neutral" | "gold"
}) {
  return (
    <div className="flex flex-col gap-1 rounded-md border border-border/60 bg-background/40 p-3">
      <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
        {label}
      </span>
      <span
        className={
          "font-serif text-2xl tracking-tight " +
          (accent === "gold" ? "text-gold" : "text-foreground")
        }
      >
        {value}
      </span>
    </div>
  )
}

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0")
  const s = (seconds % 60).toString().padStart(2, "0")
  return `${m}:${s}`
}
