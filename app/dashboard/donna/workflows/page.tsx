"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import useSWR, { mutate } from "swr"
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  CheckSquare,
  Flag,
  Loader2,
  Plus,
  Search,
  Sparkles,
} from "lucide-react"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import type { DonnaWorkflow } from "@/lib/donna/types"
import { fmtDate } from "@/lib/donna/utils"

type WorkflowWithCounts = DonnaWorkflow & {
  item_count: number
  pending_count: number
  /** Items pendentes com priority='alta'|'critica'. Alimenta o filtro. */
  high_priority_count: number
}

const fetcher = (url: string) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error("fetch_failed")
    return r.json()
  })

/**
 * Donna · Canvas de workflows.
 *
 * Inspirado no Harvey.ai: fundo dot-grid com botão flutuante central
 * "Criar workflow". Quando há workflows, exibe-os como cards posicionados
 * sobre o canvas. Mantém o tom Specter (cream + Fraunces serif).
 */
export default function WorkflowsCanvasPage() {
  const router = useRouter()
  const [creating, setCreating] = useState(false)
  const [search, setSearch] = useState("")
  const [onlyHighPriority, setOnlyHighPriority] = useState(false)

  const { data, isLoading, error } = useSWR<{ workflows: WorkflowWithCounts[] }>(
    "/api/donna/workflows",
    fetcher,
  )
  const workflows = data?.workflows ?? []

  // Filtro composto: busca textual + alta-prioridade. Aplica os dois
  // em sequência para que o usuário possa combinar (ex: "buscar
  // 'Banco X' entre os de alta prioridade").
  const filtered = (() => {
    let out = workflows
    if (onlyHighPriority) out = out.filter((w) => w.high_priority_count > 0)
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      out = out.filter((w) =>
        `${w.title} ${w.description}`.toLowerCase().includes(q),
      )
    }
    return out
  })()

  async function handleCreate() {
    if (creating) return
    setCreating(true)
    try {
      const res = await fetch("/api/donna/workflows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      })
      if (!res.ok) throw new Error("create_failed")
      const json = (await res.json()) as { workflow: DonnaWorkflow }
      // Revalida cache do hub e do canvas e abre direto o editor.
      mutate("/api/donna/workflows")
      mutate("/api/donna/briefing")
      router.push(`/dashboard/donna/workflows/${json.workflow.id}`)
    } catch (err) {
      console.error("[v0] create workflow failed", err)
      setCreating(false)
    }
  }

  return (
    <>
      <DashboardTopbar subtitle="Donna · Workflows" />

      {/* Topbar de página minimalista — substitui o PageHeader para
          dar protagonismo ao canvas, igual ao Harvey. */}
      <div className="flex flex-wrap items-center gap-3 border-b border-border/60 px-4 py-4 sm:px-6 lg:px-8">
        <Link
          href="/dashboard/donna"
          className="inline-flex h-9 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-3 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Donna
        </Link>
        <div className="flex items-center gap-2">
          <span className="font-serif text-xs italic tracking-[0.3em] text-foreground/55">
            VIII
          </span>
          <span className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
            Canvas de workflows
          </span>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOnlyHighPriority((v) => !v)}
            aria-pressed={onlyHighPriority}
            className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-[11px] uppercase tracking-[0.18em] transition-colors ${
              onlyHighPriority
                ? "border-foreground bg-foreground text-background"
                : "border-border/80 bg-secondary/40 text-muted-foreground hover:border-foreground/30 hover:text-foreground"
            }`}
          >
            <Flag className="h-3 w-3" />
            Alta prioridade
          </button>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar..."
              className="h-9 w-44 rounded-md border border-border/80 bg-secondary/40 pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-foreground/40 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleCreate}
            disabled={creating}
            className="dark-button inline-flex h-9 items-center gap-2 rounded-md px-4 text-xs uppercase tracking-[0.18em] disabled:opacity-60"
          >
            {creating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            Criar workflow
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div className="relative min-h-[calc(100vh-8rem)] overflow-hidden">
        <DotGridBackground />

        <div className="relative z-10 px-4 py-10 sm:px-6 lg:px-10">
          {error ? (
            <div className="mx-auto max-w-md rounded-2xl border border-destructive/40 bg-destructive/10 p-5 text-center text-sm text-destructive-foreground">
              Não foi possível carregar os workflows.
            </div>
          ) : isLoading ? (
            <CenterPanel>
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">
                Carregando canvas
              </p>
            </CenterPanel>
          ) : workflows.length === 0 ? (
            // Empty state estilo Harvey: botão centralizado no canvas
            <CenterPanel>
              <button
                type="button"
                onClick={handleCreate}
                disabled={creating}
                className="dark-button group relative inline-flex items-center gap-3 rounded-full px-7 py-4 text-sm font-medium tracking-wide shadow-[0_8px_30px_rgba(0,0,0,0.12)] transition-transform hover:scale-[1.02] disabled:opacity-60"
              >
                {creating ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Plus className="h-5 w-5" strokeWidth={2.2} />
                )}
                Criar workflow
              </button>
              <p className="max-w-sm text-center text-xs leading-relaxed text-muted-foreground">
                Cada workflow é um caderno vivo: pode reunir prazos
                processuais, audiências, tarefas, lembretes e notas, todos
                ligados a um cliente ou processo.
              </p>
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-muted-foreground/70">
                <Sparkles className="h-3 w-3" />
                Donna lembra você de tudo
              </div>
            </CenterPanel>
          ) : (
            // Grid de cards quando já existem workflows
            <>
              {filtered.length === 0 ? (
                <CenterPanel>
                  <Search className="h-5 w-5 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    Nenhum workflow corresponde a{" "}
                    <span className="text-foreground">"{search}"</span>.
                  </p>
                </CenterPanel>
              ) : (
                <div className="mx-auto grid max-w-6xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filtered.map((w) => (
                    <WorkflowCard key={w.id} workflow={w} />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  )
}

/* ------------------------ Dot-grid background ------------------------
 *
 * Reproduz o canvas do Harvey: pontos sutis em cima do fundo cream
 * do Specter. Usa um SVG inline + CSS pattern, sem imagens externas.
 * `pointer-events-none` para nunca interferir nos cliques do botão.
 */
function DotGridBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0"
      style={{
        backgroundImage:
          "radial-gradient(circle, var(--color-border) 1px, transparent 1px)",
        backgroundSize: "22px 22px",
        backgroundPosition: "0 0",
        opacity: 0.55,
        maskImage:
          "radial-gradient(ellipse at center, black 60%, transparent 100%)",
        WebkitMaskImage:
          "radial-gradient(ellipse at center, black 60%, transparent 100%)",
      }}
    />
  )
}

function CenterPanel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-5">
      {children}
    </div>
  )
}

/* --------------------------- WorkflowCard --------------------------- */

function WorkflowCard({ workflow }: { workflow: WorkflowWithCounts }) {
  const hasPending = workflow.pending_count > 0
  return (
    <Link
      href={`/dashboard/donna/workflows/${workflow.id}`}
      className="glass-card group relative block min-w-0 overflow-hidden rounded-2xl p-5 transition-all hover:-translate-y-0.5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            {fmtDate(workflow.updated_at)}
          </p>
          <h3 className="mt-1 truncate font-serif text-lg tracking-tight text-foreground">
            {workflow.title}
          </h3>
        </div>
        <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
      </div>

      {workflow.description ? (
        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
          {workflow.description}
        </p>
      ) : (
        <p className="mt-2 text-xs italic text-muted-foreground/70">
          Sem descrição
        </p>
      )}

      {workflow.tags.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {workflow.tags.slice(0, 3).map((t) => (
            <span
              key={t}
              className="rounded-full border border-border bg-secondary/40 px-2 py-0.5 text-[10px] uppercase tracking-[0.18em] text-muted-foreground"
            >
              {t}
            </span>
          ))}
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <CheckSquare className="h-3 w-3" />
          {workflow.item_count} itens
        </span>
        {hasPending ? (
          <>
            <span className="text-border">·</span>
            <span className="inline-flex items-center gap-1.5 text-foreground">
              <AlertTriangle className="h-3 w-3" />
              {workflow.pending_count} pendentes
            </span>
          </>
        ) : null}
        {workflow.high_priority_count > 0 ? (
          <>
            <span className="text-border">·</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-foreground/40 bg-foreground/10 px-2 py-0.5 text-foreground">
              <Flag className="h-3 w-3" />
              {workflow.high_priority_count} alta
            </span>
          </>
        ) : null}
      </div>
    </Link>
  )
}
