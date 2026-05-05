"use client"

import { use, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import useSWR, { mutate } from "swr"
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  CalendarClock,
  Check,
  CheckSquare,
  Circle,
  Clock,
  Folder,
  Loader2,
  MapPin,
  NotebookPen,
  Plus,
  Search,
  StickyNote,
  Trash2,
  Users,
  X,
} from "lucide-react"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import type {
  DonnaClient,
  DonnaItem,
  DonnaItemKind,
  DonnaItemPriority,
  DonnaWorkflow,
} from "@/lib/donna/types"
import {
  fmtDate,
  fmtDateTime,
  formatProcessNumber,
  getItemTimeStatus,
  kindLabel,
  priorityLabel,
} from "@/lib/donna/utils"

const fetcher = (url: string) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error("fetch_failed")
    return r.json()
  })

const KINDS: { value: DonnaItemKind; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { value: "deadline", label: "Prazo", icon: AlertTriangle },
  { value: "task", label: "Tarefa", icon: CheckSquare },
  { value: "event", label: "Evento", icon: CalendarClock },
  { value: "reminder", label: "Lembrete", icon: Bell },
  { value: "note", label: "Nota", icon: StickyNote },
]

type Filter = "all" | "pending" | "completed" | DonnaItemKind

/**
 * Donna · Editor de workflow.
 *
 * Permite o usuário:
 *  - renomear o workflow e descrição (auto-save com debounce de 800ms)
 *  - adicionar items de 5 tipos diferentes (prazo, tarefa, evento, lembrete, nota)
 *  - vincular cada item a um cliente e a um número CNJ
 *  - completar / reabrir / excluir items
 *  - filtrar e buscar
 *
 * Toda escrita revalida o briefing diário e a listagem de workflows
 * para que o badge "pendentes" e o card "prazos críticos" se atualizem
 * imediatamente.
 */
export default function WorkflowEditorPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  const router = useRouter()

  const { data, error, isLoading } = useSWR<{
    workflow: DonnaWorkflow
    items: DonnaItem[]
  }>(`/api/donna/workflows/${id}`, fetcher)

  const { data: clientsData } = useSWR<{ clients: DonnaClient[] }>(
    "/api/donna/clients",
    fetcher,
  )
  const clients = clientsData?.clients ?? []

  const [showNewItem, setShowNewItem] = useState<DonnaItemKind | null>(null)
  const [filter, setFilter] = useState<Filter>("all")
  const [search, setSearch] = useState("")

  const items = data?.items ?? []
  const workflow = data?.workflow

  const filtered = useMemo(() => {
    let out = items
    if (filter === "pending") out = out.filter((i) => !i.completed)
    else if (filter === "completed") out = out.filter((i) => i.completed)
    else if (filter !== "all") out = out.filter((i) => i.kind === filter)
    if (search.trim()) {
      const q = search.toLowerCase()
      out = out.filter((i) =>
        `${i.title} ${i.description}`.toLowerCase().includes(q),
      )
    }
    return out
  }, [items, filter, search])

  // Agrupa items por status temporal para renderização em seções claras.
  const grouped = useMemo(() => {
    const overdue: DonnaItem[] = []
    const today: DonnaItem[] = []
    const soon: DonnaItem[] = []
    const scheduled: DonnaItem[] = []
    const noDate: DonnaItem[] = []
    const completed: DonnaItem[] = []
    for (const i of filtered) {
      const s = getItemTimeStatus(i)
      if (s === "completed") completed.push(i)
      else if (s === "overdue") overdue.push(i)
      else if (s === "today") today.push(i)
      else if (s === "soon") soon.push(i)
      else if (s === "scheduled") scheduled.push(i)
      else noDate.push(i)
    }
    return { overdue, today, soon, scheduled, noDate, completed }
  }, [filtered])

  if (error) {
    return (
      <div className="px-6 py-12 text-center text-sm text-destructive">
        Workflow não encontrado.
        <Link
          href="/dashboard/donna/workflows"
          className="ml-2 underline underline-offset-4"
        >
          Voltar
        </Link>
      </div>
    )
  }

  return (
    <>
      <DashboardTopbar subtitle="Donna · Editor" />

      <header className="border-b border-border/60 px-4 py-5 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/dashboard/donna/workflows"
            className="inline-flex h-9 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-3 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Canvas
          </Link>
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
            <Folder className="h-3.5 w-3.5" />
            Workflow
          </div>
        </div>

        {workflow ? (
          <WorkflowMeta
            workflow={workflow}
            onDeleted={() => {
              mutate("/api/donna/workflows")
              mutate("/api/donna/briefing")
              router.push("/dashboard/donna/workflows")
            }}
          />
        ) : (
          <div className="mt-4 h-12 w-2/3 animate-pulse rounded-md bg-secondary/50" />
        )}
      </header>

      <div className="px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar item..."
              className="h-9 w-56 rounded-md border border-border/80 bg-secondary/40 pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-foreground/40 focus:outline-none"
            />
          </div>

          <FilterBar value={filter} onChange={setFilter} />

          <div className="ml-auto flex flex-wrap items-center gap-2">
            {KINDS.map((k) => {
              const Icon = k.icon
              return (
                <button
                  key={k.value}
                  type="button"
                  onClick={() => setShowNewItem(k.value)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border/80 bg-secondary/40 px-3 text-[11px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
                >
                  <Icon className="h-3 w-3" />
                  {k.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Lista agrupada */}
        {isLoading ? (
          <div className="mt-6 flex flex-col gap-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-16 animate-pulse rounded-xl bg-secondary/50"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyEditor onAdd={(k) => setShowNewItem(k)} />
        ) : filtered.length === 0 ? (
          <p className="mt-10 text-center text-sm text-muted-foreground">
            Nenhum item corresponde aos filtros.
          </p>
        ) : (
          <div className="mt-6 flex flex-col gap-6">
            <Section
              title="Em atraso"
              tone="destructive"
              items={grouped.overdue}
              clients={clients}
              workflowId={id}
            />
            <Section
              title="Hoje"
              tone="emphasis"
              items={grouped.today}
              clients={clients}
              workflowId={id}
            />
            <Section
              title="Próximos 3 dias"
              items={grouped.soon}
              clients={clients}
              workflowId={id}
            />
            <Section
              title="Agendados"
              items={grouped.scheduled}
              clients={clients}
              workflowId={id}
            />
            <Section
              title="Sem data"
              items={grouped.noDate}
              clients={clients}
              workflowId={id}
            />
            <Section
              title="Concluídos"
              tone="muted"
              items={grouped.completed}
              clients={clients}
              workflowId={id}
            />
          </div>
        )}
      </div>

      {/* Modal de novo item */}
      {showNewItem ? (
        <NewItemModal
          workflowId={id}
          kind={showNewItem}
          clients={clients}
          onClose={() => setShowNewItem(null)}
          onCreated={() => {
            mutate(`/api/donna/workflows/${id}`)
            mutate("/api/donna/briefing")
            mutate("/api/donna/workflows")
            setShowNewItem(null)
          }}
        />
      ) : null}
    </>
  )
}

/* --------------------------- WorkflowMeta ---------------------------
 *
 * Cabeçalho editável: título, descrição e botão de excluir. Auto-save
 * com debounce — não há "Salvar". Mais fluido e elimina conflito de
 * estado quando o usuário fecha a aba antes de salvar.
 */
function WorkflowMeta({
  workflow,
  onDeleted,
}: {
  workflow: DonnaWorkflow
  onDeleted: () => void
}) {
  const [title, setTitle] = useState(workflow.title)
  const [desc, setDesc] = useState(workflow.description)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const debounceRef = useRef<NodeJS.Timeout | null>(null)
  const lastSavedRef = useRef({ title: workflow.title, desc: workflow.description })

  // Re-hidrata se o SWR trouxer dados atualizados de outra aba.
  useEffect(() => {
    setTitle(workflow.title)
    setDesc(workflow.description)
    lastSavedRef.current = { title: workflow.title, desc: workflow.description }
  }, [workflow.id, workflow.title, workflow.description])

  // Auto-save debounçado (800ms)
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (
      title === lastSavedRef.current.title &&
      desc === lastSavedRef.current.desc
    ) {
      return
    }
    debounceRef.current = setTimeout(async () => {
      try {
        await fetch(`/api/donna/workflows/${workflow.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: title.trim() || "Sem título", description: desc }),
        })
        lastSavedRef.current = { title, desc }
        mutate(`/api/donna/workflows/${workflow.id}`)
        mutate("/api/donna/workflows")
      } catch (err) {
        console.error("[v0] save workflow meta failed", err)
      }
    }, 800)
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [title, desc, workflow.id])

  async function handleDelete() {
    await fetch(`/api/donna/workflows/${workflow.id}`, { method: "DELETE" })
    onDeleted()
  }

  return (
    <div className="mt-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="min-w-0 flex-1 border-none bg-transparent font-serif text-2xl tracking-tight text-foreground outline-none focus:ring-0 sm:text-3xl"
          placeholder="Título do workflow"
        />
        {confirmDelete ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="inline-flex h-9 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-3 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="inline-flex h-9 items-center gap-2 rounded-md bg-destructive px-3 text-xs uppercase tracking-[0.18em] text-destructive-foreground"
            >
              <Trash2 className="h-3.5 w-3.5" /> Confirmar
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex h-9 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-3 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-destructive/40 hover:text-destructive"
          >
            <Trash2 className="h-3.5 w-3.5" /> Excluir
          </button>
        )}
      </div>
      <textarea
        value={desc}
        onChange={(e) => setDesc(e.target.value)}
        rows={2}
        className="w-full resize-none rounded-md border border-border/60 bg-card/30 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-foreground/40 focus:outline-none"
        placeholder="Adicione uma descrição (cliente, processo, contexto)…"
      />
      <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
        Atualizado em {fmtDateTime(workflow.updated_at)} · Auto-save ativo
      </p>
    </div>
  )
}

/* ------------------------------ FilterBar ------------------------------ */

function FilterBar({
  value,
  onChange,
}: {
  value: Filter
  onChange: (v: Filter) => void
}) {
  const filters: { v: Filter; label: string }[] = [
    { v: "all", label: "Todos" },
    { v: "pending", label: "Pendentes" },
    { v: "completed", label: "Concluídos" },
  ]
  return (
    <div className="flex items-center gap-1 rounded-md border border-border/80 bg-secondary/40 p-1">
      {filters.map((f) => (
        <button
          key={f.v}
          type="button"
          onClick={() => onChange(f.v)}
          className={`rounded px-3 py-1.5 text-[11px] uppercase tracking-[0.18em] transition-colors ${
            value === f.v
              ? "bg-foreground text-background"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {f.label}
        </button>
      ))}
    </div>
  )
}

/* ------------------------------ Section ------------------------------ */

function Section({
  title,
  items,
  clients,
  workflowId,
  tone = "default",
}: {
  title: string
  items: DonnaItem[]
  clients: DonnaClient[]
  workflowId: string
  tone?: "default" | "destructive" | "emphasis" | "muted"
}) {
  if (items.length === 0) return null
  const accent =
    tone === "destructive"
      ? "text-destructive"
      : tone === "emphasis"
        ? "text-foreground"
        : tone === "muted"
          ? "text-muted-foreground/60"
          : "text-muted-foreground"
  return (
    <div>
      <h3 className={`mb-2 text-[10px] uppercase tracking-[0.3em] ${accent}`}>
        {title} · {items.length}
      </h3>
      <ul className="flex flex-col gap-2">
        {items.map((it) => (
          <ItemRow
            key={it.id}
            item={it}
            clients={clients}
            workflowId={workflowId}
          />
        ))}
      </ul>
    </div>
  )
}

/* ------------------------------ ItemRow ------------------------------ */

function ItemRow({
  item,
  clients,
  workflowId,
}: {
  item: DonnaItem
  clients: DonnaClient[]
  workflowId: string
}) {
  const [busy, setBusy] = useState(false)
  const status = getItemTimeStatus(item)
  const client = clients.find((c) => c.id === item.client_id)
  const KindIcon =
    KINDS.find((k) => k.value === item.kind)?.icon ?? StickyNote

  async function toggle() {
    if (busy) return
    setBusy(true)
    try {
      await fetch(`/api/donna/items/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: !item.completed }),
      })
      mutate(`/api/donna/workflows/${workflowId}`)
      mutate("/api/donna/briefing")
      mutate("/api/donna/workflows")
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (busy) return
    if (!confirm("Excluir este item?")) return
    setBusy(true)
    try {
      await fetch(`/api/donna/items/${item.id}`, { method: "DELETE" })
      mutate(`/api/donna/workflows/${workflowId}`)
      mutate("/api/donna/briefing")
      mutate("/api/donna/workflows")
    } finally {
      setBusy(false)
    }
  }

  const isOverdue = status === "overdue"
  const isToday = status === "today"

  return (
    <li
      className={`group glass-card flex items-start gap-3 rounded-xl p-4 ${
        item.completed ? "opacity-60" : ""
      }`}
    >
      <button
        type="button"
        onClick={toggle}
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
          item.completed
            ? "border-foreground bg-foreground text-background"
            : "border-border bg-card hover:border-foreground/50"
        }`}
        aria-label={item.completed ? "Marcar como pendente" : "Marcar como concluído"}
      >
        {item.completed ? (
          <Check className="h-3 w-3" strokeWidth={3} />
        ) : (
          <Circle className="h-3 w-3 opacity-0" />
        )}
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.18em] ${
              isOverdue
                ? "border-destructive/40 bg-destructive/10 text-destructive"
                : "border-border bg-secondary/40 text-muted-foreground"
            }`}
          >
            <KindIcon className="h-3 w-3" />
            {kindLabel(item.kind)}
          </span>
          {item.priority !== "media" ? (
            <span
              className={`text-[10px] uppercase tracking-[0.18em] ${
                item.priority === "critica"
                  ? "text-destructive"
                  : item.priority === "alta"
                    ? "text-foreground"
                    : "text-muted-foreground"
              }`}
            >
              · {priorityLabel(item.priority)}
            </span>
          ) : null}
        </div>

        <p
          className={`mt-1.5 truncate text-sm ${
            item.completed
              ? "text-muted-foreground line-through"
              : "text-foreground"
          }`}
        >
          {item.title}
        </p>

        {item.description ? (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
            {item.description}
          </p>
        ) : null}

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
          {item.due_at ? (
            <span
              className={`inline-flex items-center gap-1 ${
                isOverdue
                  ? "text-destructive"
                  : isToday
                    ? "text-foreground"
                    : ""
              }`}
            >
              <Clock className="h-3 w-3" />
              {fmtDateTime(item.due_at)}
            </span>
          ) : null}
          {item.location ? (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              {item.location}
            </span>
          ) : null}
          {client ? (
            <span className="inline-flex items-center gap-1">
              <Users className="h-3 w-3" />
              {client.name}
            </span>
          ) : null}
          {item.process_number ? (
            <span className="inline-flex items-center gap-1 font-mono">
              {formatProcessNumber(item.process_number)}
            </span>
          ) : null}
        </div>
      </div>

      <button
        type="button"
        onClick={remove}
        className="shrink-0 rounded-md p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
        aria-label="Excluir item"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </li>
  )
}

/* ----------------------------- EmptyEditor ----------------------------- */

function EmptyEditor({ onAdd }: { onAdd: (k: DonnaItemKind) => void }) {
  return (
    <div className="glass-card mt-8 flex flex-col items-center justify-center gap-4 rounded-2xl p-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-secondary/40 text-muted-foreground">
        <NotebookPen className="h-5 w-5" />
      </span>
      <p className="font-serif text-xl text-foreground">Caderno em branco.</p>
      <p className="max-w-md text-sm text-muted-foreground">
        Comece adicionando o primeiro item. Donna organiza prazos,
        audiências, tarefas e lembretes neste workflow.
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        {KINDS.map((k) => {
          const Icon = k.icon
          return (
            <button
              key={k.value}
              type="button"
              onClick={() => onAdd(k.value)}
              className="dark-button inline-flex h-10 items-center gap-2 rounded-md px-4 text-xs uppercase tracking-[0.18em]"
            >
              <Icon className="h-3.5 w-3.5" /> {k.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ----------------------------- NewItemModal ----------------------------- */

function NewItemModal({
  workflowId,
  kind,
  clients,
  onClose,
  onCreated,
}: {
  workflowId: string
  kind: DonnaItemKind
  clients: DonnaClient[]
  onClose: () => void
  onCreated: () => void
}) {
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [dueDate, setDueDate] = useState("")
  const [dueTime, setDueTime] = useState("")
  const [location, setLocation] = useState("")
  const [processNumber, setProcessNumber] = useState("")
  const [priority, setPriority] = useState<DonnaItemPriority>("media")
  const [clientId, setClientId] = useState<string>("")
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const KindIcon = KINDS.find((k) => k.value === kind)?.icon ?? StickyNote

  // Esc fecha o modal — pequena cortesia que faz parecer aplicativo.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose()
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [onClose])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) {
      setErr("Informe um título.")
      return
    }
    setBusy(true)
    setErr(null)
    // Compõe due_at em ISO se data foi informada. Se só houver data
    // sem hora, assume 09:00 (horário comum de audiência).
    let due_at: string | null = null
    if (dueDate) {
      const [y, m, d] = dueDate.split("-").map(Number)
      const [hh, mm] = dueTime ? dueTime.split(":").map(Number) : [9, 0]
      const dt = new Date(y, m - 1, d, hh, mm)
      due_at = dt.toISOString()
    }
    try {
      const res = await fetch("/api/donna/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workflow_id: workflowId,
          kind,
          title: title.trim(),
          description: description.trim(),
          due_at,
          location: location.trim() || null,
          process_number: processNumber.replace(/\D/g, "") || null,
          priority,
          client_id: clientId || null,
        }),
      })
      if (!res.ok) throw new Error("create_failed")
      onCreated()
    } catch {
      setErr("Não foi possível criar o item.")
      setBusy(false)
    }
  }

  const needsDate = kind !== "note"

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="glass-card relative w-full max-w-lg rounded-2xl p-5 sm:p-6"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-secondary/60 text-foreground">
              <KindIcon className="h-4 w-4" />
            </span>
            <h2 className="font-serif text-lg tracking-tight text-foreground">
              Novo {kindLabel(kind).toLowerCase()}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="rounded-md p-1 text-muted-foreground hover:bg-secondary"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-3">
          <Field label="Título">
            <input
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Contestação · Processo Banco X"
              className="h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-foreground/40 focus:outline-none"
            />
          </Field>

          <Field label="Descrição (opcional)">
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full resize-none rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-foreground/40 focus:outline-none"
              placeholder="Detalhes, observações, links…"
            />
          </Field>

          {needsDate ? (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Data">
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground focus:border-foreground/40 focus:outline-none"
                />
              </Field>
              <Field label="Hora">
                <input
                  type="time"
                  value={dueTime}
                  onChange={(e) => setDueTime(e.target.value)}
                  className="h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground focus:border-foreground/40 focus:outline-none"
                />
              </Field>
            </div>
          ) : null}

          {kind === "event" ? (
            <Field label="Local (opcional)">
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Ex.: 2ª Vara Cível, Fórum Central"
                className="h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-foreground/40 focus:outline-none"
              />
            </Field>
          ) : null}

          <Field label="Cliente vinculado (opcional)">
            <select
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              className="h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground focus:border-foreground/40 focus:outline-none"
            >
              <option value="">— Nenhum —</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>

          {kind !== "note" && kind !== "reminder" ? (
            <Field label="Número CNJ (opcional)">
              <input
                value={processNumber}
                onChange={(e) => setProcessNumber(e.target.value)}
                placeholder="0000000-00.0000.0.00.0000"
                className="h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-foreground/40 focus:outline-none"
              />
            </Field>
          ) : null}

          <Field label="Prioridade">
            <div className="flex gap-2">
              {(["baixa", "media", "alta", "critica"] as DonnaItemPriority[]).map(
                (p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`flex-1 rounded-md border px-3 py-2 text-[11px] uppercase tracking-[0.18em] transition-colors ${
                      priority === p
                        ? "border-foreground bg-foreground text-background"
                        : "border-border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                    }`}
                  >
                    {priorityLabel(p)}
                  </button>
                ),
              )}
            </div>
          </Field>
        </div>

        {err ? (
          <p className="mt-3 text-xs text-destructive">{err}</p>
        ) : null}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-4 text-xs uppercase tracking-[0.18em] text-muted-foreground hover:border-foreground/30 hover:text-foreground"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={busy}
            className="dark-button inline-flex h-10 items-center gap-2 rounded-md px-5 text-xs uppercase tracking-[0.18em] disabled:opacity-60"
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            Adicionar
          </button>
        </div>
      </form>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  )
}
