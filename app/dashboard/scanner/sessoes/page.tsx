"use client"

/**
 * /dashboard/scanner/sessoes
 *
 * Histórico de sessões salvas do Saul. Cada card é uma sessão (audiência
 * ou depoimento) com:
 *  - título (editável depois — aqui mostramos só leitura),
 *  - data/hora,
 *  - métricas (modo, segmentos, palavras, documentos, análise),
 *  - botões "Abrir" (volta para `/dashboard/scanner?session=ID`) e "Excluir".
 *
 * Lê de `/api/saul/sessions` (GET) e dispara delete em
 * `/api/saul/sessions/[id]` (DELETE). RLS do Supabase garante que o
 * usuário só vê as próprias sessões.
 */

import Link from "next/link"
import { useEffect, useState } from "react"
import {
  ArrowRight,
  CalendarDays,
  FileText,
  Loader2,
  Mic,
  Search,
  SearchCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import { PageHeader } from "@/components/dashboard/page-header"

type SessionRow = {
  id: string
  title: string
  mode: "live" | "upload"
  transcript_text: string
  duration_seconds: number
  segment_count: number
  word_count: number
  document_count: number
  has_report: boolean
  created_at: string
  updated_at: string
}

export default function SaulSessionsPage() {
  const [sessions, setSessions] = useState<SessionRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch("/api/saul/sessions", { cache: "no-store" })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const json = (await res.json()) as { sessions: SessionRow[] }
        if (!cancelled) setSessions(json.sessions)
      } catch (err) {
        if (!cancelled)
          setError(err instanceof Error ? err.message : String(err))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  async function handleDelete(id: string) {
    if (!confirm("Excluir esta sessão? Esta ação não pode ser desfeita.")) {
      return
    }
    setDeletingId(id)
    try {
      const res = await fetch(`/api/saul/sessions/${id}`, { method: "DELETE" })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setSessions((prev) => prev.filter((s) => s.id !== id))
    } catch (err) {
      alert(
        "Não foi possível excluir esta sessão: " +
          (err instanceof Error ? err.message : String(err)),
      )
    } finally {
      setDeletingId(null)
    }
  }

  const filtered = query.trim()
    ? sessions.filter((s) => {
        const q = query.toLowerCase()
        return (
          (s.title || "").toLowerCase().includes(q) ||
          (s.transcript_text || "").toLowerCase().includes(q)
        )
      })
    : sessions

  return (
    <>
      <DashboardTopbar subtitle="Módulo IV · Saul — Histórico" />
      <PageHeader
        index="IV"
        eyebrow="Saul · Sessões"
        title={
          <>
            Cada audiência. Cada{" "}
            <span className="font-serif italic text-foreground">
              depoimento
            </span>
            . Sempre acessível.
          </>
        }
        description="Toda sessão é salva automaticamente: a transcrição, os documentos do processo anexados e a análise tática. Volte quando precisar — está tudo aqui."
        actions={
          <Link
            href="/dashboard/scanner"
            className="dark-button inline-flex h-10 items-center gap-2 rounded-md px-4 text-xs font-medium tracking-wide"
          >
            <Sparkles className="h-3.5 w-3.5" /> Nova sessão
          </Link>
        }
      />

      <div className="flex flex-col gap-5 px-6 py-8 lg:px-8">
        {/* Busca */}
        <div className="glass-card flex items-center gap-3 rounded-xl px-4 py-3">
          <Search className="h-4 w-4 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por título ou trecho da transcrição"
            className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none"
          />
          {query ? (
            <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              {filtered.length} de {sessions.length}
            </span>
          ) : null}
        </div>

        {/* Estado: loading */}
        {loading ? (
          <div className="glass-card flex items-center gap-3 rounded-2xl px-6 py-12 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Carregando sessões salvas…
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-6 text-sm text-destructive-foreground">
            Não foi possível carregar o histórico: {error}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState hasAny={sessions.length > 0} />
        ) : (
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((s) => (
              <SessionCard
                key={s.id}
                session={s}
                deleting={deletingId === s.id}
                onDelete={() => handleDelete(s.id)}
              />
            ))}
          </ul>
        )}
      </div>
    </>
  )
}

/* ============================ subcomponentes ============================ */

function SessionCard({
  session: s,
  deleting,
  onDelete,
}: {
  session: SessionRow
  deleting: boolean
  onDelete: () => void
}) {
  const created = new Date(s.created_at)
  const updated = new Date(s.updated_at)
  const dateLabel = created.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
  const timeLabel = created.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  })
  const updatedLabel = updated.toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  })

  // Título exibido — usa o título salvo se houver, senão deriva dos
  // primeiros caracteres da transcrição. Se nem isso existir (sessão
  // só com documentos), usa a data como label.
  const title =
    s.title?.trim() ||
    s.transcript_text?.trim().slice(0, 80) ||
    `Sessão de ${dateLabel}`

  // Snippet da transcrição — primeiros ~180 chars depois do título,
  // para o usuário lembrar do conteúdo sem ter que abrir.
  const snippet = s.transcript_text?.trim().slice(0, 220) ?? ""

  return (
    <li className="glass-card flex flex-col gap-4 rounded-2xl p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            {s.mode === "upload" ? (
              <>
                <Upload className="h-3 w-3" /> Áudio gravado
              </>
            ) : (
              <>
                <Mic className="h-3 w-3" /> Ao vivo
              </>
            )}
            <span aria-hidden>·</span>
            <CalendarDays className="h-3 w-3" />
            {dateLabel} · {timeLabel}
          </span>
          <h3 className="line-clamp-2 break-words font-serif text-lg leading-tight text-foreground">
            {title}
          </h3>
        </div>
      </div>

      {snippet ? (
        <p className="line-clamp-3 break-words text-[13px] leading-relaxed text-muted-foreground">
          {snippet}
          {s.transcript_text && s.transcript_text.length > 220 ? "…" : ""}
        </p>
      ) : (
        <p className="text-[13px] italic text-muted-foreground/70">
          Sem transcrição registrada.
        </p>
      )}

      {/* Métricas */}
      <dl className="grid grid-cols-3 gap-2 border-t border-border/60 pt-4">
        <Metric label="Segmentos" value={s.segment_count} />
        <Metric label="Palavras" value={s.word_count} />
        <Metric
          label="Documentos"
          value={s.document_count}
          icon={<FileText className="h-3 w-3" />}
        />
      </dl>

      {s.has_report ? (
        <div className="flex items-center gap-2 rounded-md border border-gold/40 bg-gold/[0.06] px-3 py-2 text-[11px] uppercase tracking-[0.22em] text-gold">
          <SearchCheck className="h-3 w-3" /> Análise tática gerada
        </div>
      ) : null}

      <div className="flex items-center justify-between gap-2 pt-1">
        <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          Atualizada {updatedLabel}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onDelete}
            disabled={deleting}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border/80 bg-secondary/40 px-3 text-[11px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-destructive/60 hover:text-destructive-foreground disabled:opacity-50"
          >
            {deleting ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Trash2 className="h-3 w-3" />
            )}
            Excluir
          </button>
          <Link
            href={`/dashboard/scanner?session=${s.id}`}
            className="dark-button inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-[11px] font-medium tracking-wide"
          >
            Abrir <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </li>
  )
}

function Metric({
  label,
  value,
  icon,
}: {
  label: string
  value: number
  icon?: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="flex items-center gap-1 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
        {icon}
        {label}
      </span>
      <span className="font-serif text-lg text-foreground">{value}</span>
    </div>
  )
}

function EmptyState({ hasAny }: { hasAny: boolean }) {
  if (hasAny) {
    return (
      <div className="glass-card rounded-2xl px-6 py-10 text-center">
        <p className="font-serif text-lg text-foreground">
          Nenhuma sessão corresponde à busca.
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Tente outro termo, ou limpe o campo para ver tudo.
        </p>
      </div>
    )
  }
  return (
    <div className="glass-card rounded-2xl px-6 py-12 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-border/60 bg-background/40">
        <Mic className="h-5 w-5 text-muted-foreground" aria-hidden />
      </div>
      <p className="font-serif text-xl text-foreground">
        Nenhuma sessão salva ainda.
      </p>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
        Quando você iniciar uma transcrição, anexar um documento ou
        fizer uma análise no Saul, salvamos tudo automaticamente — pronto
        para ser reaberto a qualquer momento.
      </p>
      <Link
        href="/dashboard/scanner"
        className="dark-button mt-6 inline-flex h-10 items-center gap-2 rounded-md px-4 text-xs font-medium tracking-wide"
      >
        <Sparkles className="h-3.5 w-3.5" /> Iniciar uma sessão
      </Link>
    </div>
  )
}
