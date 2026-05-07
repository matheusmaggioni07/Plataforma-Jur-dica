"use client"

import { useState } from "react"
import useSWR, { mutate } from "swr"
import {
  Check,
  Lightbulb,
  Loader2,
  Sparkles,
  X,
} from "lucide-react"
import type { DonnaSuggestion } from "@/lib/donna/types"
import { kindLabel, priorityLabel } from "@/lib/donna/utils"

const fetcher = (url: string) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error("fetch_failed")
    return r.json()
  })

/**
 * Donna · Caderno Vivo (Sprint 2).
 *
 * Painel que mostra as sugestões de "próximo passo" geradas pela IA
 * para o workflow atual.
 *
 * Botão "Pedir sugestões" dispara a IA (sob demanda — nunca em
 * background) que olha todos os items e devolve 1-3 ações concretas
 * que o advogado ainda não tem na lista. O usuário pode aceitar
 * (vira item de verdade) ou descartar.
 */
export function SuggestionsPanel({ workflowId }: { workflowId: string }) {
  const url = `/api/donna/suggestions?workflow=${workflowId}`
  const { data, isLoading } = useSWR<{ suggestions: DonnaSuggestion[] }>(
    url,
    fetcher,
  )
  const suggestions = data?.suggestions ?? []

  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)

  async function generate() {
    setGenerating(true)
    setError(null)
    try {
      const res = await fetch("/api/donna/suggestions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workflow_id: workflowId }),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        if (res.status === 503) {
          setError(
            body.message ??
              "Estamos com sobrecarga momentânea. Tente em alguns segundos.",
          )
        } else {
          setError("Não foi possível gerar sugestões agora.")
        }
        return
      }
      const json = await res.json()
      if (json.note === "nothing_to_suggest") {
        setError("Donna não viu nada urgente para sugerir agora.")
      }
      mutate(url)
    } catch {
      setError("Não foi possível gerar sugestões agora.")
    } finally {
      setGenerating(false)
    }
  }

  async function resolve(id: string, action: "accept" | "dismiss") {
    setPendingId(id)
    try {
      await fetch(`/api/donna/suggestions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      })
      mutate(url)
      // Se aceito, recarrega o workflow para o item aparecer na lista.
      if (action === "accept") {
        mutate(`/api/donna/workflows/${workflowId}`)
        mutate("/api/donna/briefing")
      }
    } finally {
      setPendingId(null)
    }
  }

  return (
    <section className="glass-card rounded-2xl p-5">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-foreground/30 bg-foreground/5 text-foreground">
            <Lightbulb className="h-4 w-4" />
          </span>
          <h3 className="font-serif text-lg tracking-tight text-foreground">
            Donna sugere
          </h3>
        </div>
        <button
          type="button"
          onClick={generate}
          disabled={generating}
          className="inline-flex h-9 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-3 text-[11px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-60"
        >
          {generating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          {generating ? "Pensando…" : "Pedir sugestão"}
        </button>
      </header>

      {error ? (
        <p className="mt-3 rounded-md border border-border/60 bg-secondary/30 px-3 py-2 text-xs text-muted-foreground">
          {error}
        </p>
      ) : null}

      {isLoading ? (
        <div className="mt-4 h-16 animate-pulse rounded-lg bg-secondary/50" />
      ) : suggestions.length === 0 ? (
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Sem sugestões pendentes. Toque em &quot;Pedir sugestão&quot; quando
          quiser que Donna olhe o workflow.
        </p>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {suggestions.map((s) => {
            const isPending = pendingId === s.id
            return (
              <li
                key={s.id}
                className="rounded-xl border border-foreground/10 bg-foreground/[0.03] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                      {kindLabel(s.suggested_kind)} ·{" "}
                      {priorityLabel(s.suggested_priority)}
                      {s.suggested_due_offset_days != null
                        ? ` · em ${s.suggested_due_offset_days} dias`
                        : ""}
                    </p>
                    <p className="mt-1 text-sm text-foreground">{s.title}</p>
                    {s.rationale ? (
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {s.rationale}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => resolve(s.id, "dismiss")}
                      disabled={isPending}
                      className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border/80 bg-secondary/40 px-3 text-[11px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-60"
                    >
                      <X className="h-3 w-3" /> Descartar
                    </button>
                    <button
                      type="button"
                      onClick={() => resolve(s.id, "accept")}
                      disabled={isPending}
                      className="dark-button inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-[11px] uppercase tracking-[0.18em] disabled:opacity-60"
                    >
                      {isPending ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Check className="h-3 w-3" />
                      )}
                      Aceitar
                    </button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
