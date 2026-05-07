"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowUpRight, Compass, Copy, Loader2, Sparkles } from "lucide-react"
import { getDonnaTool, type DonnaToolId } from "@/lib/donna/tools-catalog"

interface Recommendation {
  tool_id: DonnaToolId
  reason: string
  prompt_seed: string
  confidence: number
}

interface ResponseShape {
  recommendations: Recommendation[]
  fallback?: boolean
  error?: string
  message?: string
}

/**
 * ToolRecommendationsPanel — "Sugestão da Donna".
 *
 * Pede para a Donna escolher 1-3 ferramentas internas (Ross, Harvey,
 * Louis, Saul, Sherlock, Architect, Conselho IA) baseado no contexto
 * vivo do cliente — itens em aberto, prazos, comunicações recentes.
 *
 * Cada recomendação vem com um `prompt_seed` curto que o usuário
 * pode copiar com um clique antes de abrir a ferramenta. A ideia é
 * eliminar o "branco" de chegar no Ross sem saber por onde começar.
 *
 * Não é gerada automaticamente — só sob clique explícito (custo de
 * IA é real e o usuário pode entrar no perfil só para ver dados).
 */
export function ToolRecommendationsPanel({ clientId }: { clientId: string }) {
  const [recommendations, setRecommendations] = useState<Recommendation[] | null>(
    null,
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fallback, setFallback] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)

  async function handleAsk() {
    if (busy) return
    setBusy(true)
    setError(null)
    setRecommendations(null)
    setFallback(false)
    try {
      const res = await fetch(
        `/api/donna/clients/${clientId}/recommendations`,
        { method: "POST" },
      )
      const json = (await res.json()) as ResponseShape
      if (!res.ok) {
        setError(json.message ?? "Não foi possível obter a sugestão.")
        return
      }
      setRecommendations(json.recommendations ?? [])
      setFallback(!!json.fallback)
    } catch {
      setError("Falha de conexão ao chamar a Donna.")
    } finally {
      setBusy(false)
    }
  }

  async function handleCopySeed(rec: Recommendation) {
    if (!rec.prompt_seed) return
    try {
      await navigator.clipboard.writeText(rec.prompt_seed)
      setCopiedId(rec.tool_id)
      setTimeout(() => setCopiedId((c) => (c === rec.tool_id ? null : c)), 1800)
    } catch {
      /* clipboard pode falhar em iframe; ignora */
    }
  }

  return (
    <section
      aria-labelledby="recommendations-heading"
      className="glass-card flex flex-col gap-3 rounded-2xl p-4"
    >
      <header className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-secondary/40 text-foreground">
            <Compass className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <h3
              id="recommendations-heading"
              className="font-serif text-sm tracking-tight text-foreground"
            >
              Sugestão da Donna
            </h3>
            <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Qual ferramenta abrir agora
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleAsk}
          disabled={busy}
          className="dark-button inline-flex h-9 items-center gap-2 rounded-md px-3 text-[11px] uppercase tracking-[0.18em] disabled:opacity-60"
        >
          {busy ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Pensando
            </>
          ) : recommendations ? (
            <>
              <Sparkles className="h-3.5 w-3.5" /> Repensar
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5" /> Perguntar
            </>
          )}
        </button>
      </header>

      {error ? (
        <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-[11px] text-destructive">
          {error}
        </p>
      ) : null}

      {!recommendations && !error && !busy ? (
        <p className="rounded-md border border-border/60 bg-card/40 px-3 py-3 text-[12px] leading-relaxed text-muted-foreground">
          Clique em <span className="text-foreground">Perguntar</span> para que
          a Donna analise os itens, prazos e comunicações deste cliente e
          recomende a próxima ferramenta a abrir.
        </p>
      ) : null}

      {busy ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-xl bg-secondary/50"
            />
          ))}
        </div>
      ) : null}

      {recommendations && recommendations.length > 0 ? (
        <div className="flex flex-col gap-2">
          {fallback ? (
            <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Sem contexto suficiente · sugestão genérica
            </p>
          ) : null}
          {recommendations.map((rec) => (
            <RecommendationCard
              key={rec.tool_id}
              rec={rec}
              copied={copiedId === rec.tool_id}
              onCopy={() => handleCopySeed(rec)}
            />
          ))}
        </div>
      ) : null}
    </section>
  )
}

/* --------------------------- RecommendationCard --------------------------- */

function RecommendationCard({
  rec,
  copied,
  onCopy,
}: {
  rec: Recommendation
  copied: boolean
  onCopy: () => void
}) {
  const tool = getDonnaTool(rec.tool_id)
  // Defesa: se o id não casar com o catálogo, ainda assim renderiza
  // algo legível em vez de quebrar a UI.
  const Icon = tool?.icon ?? Sparkles
  const name = tool?.name ?? rec.tool_id
  const verb = tool?.verb ?? "Abrir"
  const code = tool?.code ?? "—"
  const href = tool?.href ?? "/dashboard"

  return (
    <article className="flex flex-col gap-2 rounded-xl border border-border/70 bg-card/60 p-3">
      <header className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-secondary/40 text-foreground">
            <Icon className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="font-serif text-base tracking-tight text-foreground">
              {name}
              <span className="ml-2 font-serif text-[10px] italic tracking-[0.3em] text-muted-foreground">
                {code}
              </span>
            </p>
            <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              {verb}
            </p>
          </div>
        </div>
        <ConfidenceDot value={rec.confidence} />
      </header>

      <p className="text-[12px] leading-relaxed text-muted-foreground">
        {rec.reason}
      </p>

      {rec.prompt_seed ? (
        <div className="flex flex-col gap-1.5 rounded-md border border-border/60 bg-secondary/30 p-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Como começar
            </span>
            <button
              type="button"
              onClick={onCopy}
              className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:text-foreground"
            >
              <Copy className="h-3 w-3" />
              {copied ? "Copiado" : "Copiar"}
            </button>
          </div>
          <p className="text-[12px] italic leading-relaxed text-foreground/85">
            &ldquo;{rec.prompt_seed}&rdquo;
          </p>
        </div>
      ) : null}

      <Link
        href={href}
        className="dark-button inline-flex h-9 items-center justify-center gap-2 rounded-md text-[11px] uppercase tracking-[0.18em]"
      >
        Abrir {name}
        <ArrowUpRight className="h-3.5 w-3.5" />
      </Link>
    </article>
  )
}

/* --------------------------- ConfidenceDot --------------------------- */

function ConfidenceDot({ value }: { value: number }) {
  // Mapeia 0..1 em 3 níveis: baixo (≤0.4), médio (≤0.7), alto.
  // Evita um "82%" cru — preferimos sinalização visual sutil.
  const level = value >= 0.7 ? "alta" : value >= 0.4 ? "média" : "baixa"
  const tone =
    level === "alta"
      ? "border-foreground/60 text-foreground"
      : level === "média"
        ? "border-border text-muted-foreground"
        : "border-border/60 text-muted-foreground/60"

  return (
    <span
      className={`shrink-0 rounded-full border bg-secondary/40 px-2 py-0.5 text-[10px] uppercase tracking-[0.22em] ${tone}`}
      title={`Confiança ${level}`}
    >
      {level}
    </span>
  )
}
