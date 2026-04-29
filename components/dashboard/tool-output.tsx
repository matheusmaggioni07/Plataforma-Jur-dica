"use client"

import { Check, Copy, Download, Loader2, Sparkles } from "lucide-react"
import { useState } from "react"

export function ToolOutput({
  output,
  isStreaming,
  error,
  emptyTitle,
  emptyDescription,
  filename = "specter.txt",
}: {
  output: string
  isStreaming: boolean
  error: string | null
  emptyTitle: string
  emptyDescription: string
  filename?: string
}) {
  const [copied, setCopied] = useState(false)

  const hasOutput = output.trim().length > 0

  function copy() {
    if (!output) return
    navigator.clipboard.writeText(output)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  function download() {
    if (!output) return
    const blob = new Blob([output], { type: "text/plain;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="glass-card relative flex h-full min-h-[480px] flex-col overflow-hidden rounded-2xl">
      {/* Toolbar */}
      <div className="flex items-center justify-between border-b border-border/60 px-5 py-3">
        <div className="flex items-center gap-2">
          <span
            aria-hidden
            className={
              "h-1.5 w-1.5 rounded-full " +
              (isStreaming
                ? "bg-foreground animate-pulse"
                : hasOutput
                  ? "bg-foreground"
                  : "bg-muted-foreground/40")
            }
          />
          <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            {isStreaming
              ? "Gerando…"
              : hasOutput
                ? "Pronto para juntada"
                : "Aguardando comando"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={copy}
            disabled={!hasOutput || isStreaming}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 text-[10px] uppercase tracking-[0.18em] text-foreground transition-colors hover:border-foreground/30 hover:bg-secondary disabled:opacity-50"
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            {copied ? "Copiado" : "Copiar"}
          </button>
          <button
            type="button"
            onClick={download}
            disabled={!hasOutput || isStreaming}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 text-[10px] uppercase tracking-[0.18em] text-foreground transition-colors hover:border-foreground/30 hover:bg-secondary disabled:opacity-50"
          >
            <Download className="h-3 w-3" /> Baixar
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-6 font-mono text-[13px] leading-relaxed text-foreground">
        {error ? (
          <div
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive-foreground"
          >
            {error}
          </div>
        ) : hasOutput ? (
          <pre className="whitespace-pre-wrap font-mono">{output}</pre>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <span
              aria-hidden
              className="flex h-12 w-12 items-center justify-center rounded-full border border-foreground/15 bg-foreground/[0.04] text-foreground"
            >
              <Sparkles className="h-5 w-5" />
            </span>
            <p className="font-serif text-lg tracking-tight text-foreground">
              {emptyTitle}
            </p>
            <p className="max-w-xs text-pretty text-xs text-muted-foreground">
              {emptyDescription}
            </p>
          </div>
        )}
        {isStreaming && hasOutput ? (
          <span
            aria-hidden
            className="ml-0.5 inline-block h-4 w-2 -translate-y-0.5 animate-pulse bg-foreground align-middle"
          />
        ) : null}
      </div>

      {/* Streaming bar */}
      {isStreaming ? (
        <div className="flex items-center gap-2 border-t border-border bg-secondary/60 px-5 py-2.5 text-[10px] uppercase tracking-[0.22em] text-foreground">
          <Loader2 className="h-3 w-3 animate-spin text-foreground/70" />
          Inferência em andamento · Streaming token a token
        </div>
      ) : null}
    </div>
  )
}
