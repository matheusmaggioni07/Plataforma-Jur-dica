"use client"

import { use, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import useSWR, { mutate } from "swr"
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  Bell,
  CalendarClock,
  Check,
  CheckSquare,
  Circle,
  Clock,
  Flag,
  Folder,
  GripVertical,
  MapPin,
  NotebookPen,
  Paperclip,
  Search,
  Sparkles,
  StickyNote,
  Trash2,
  Users,
  X,
} from "lucide-react"
import {
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core"
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"

import { DashboardTopbar } from "@/components/dashboard/topbar"
import { ItemModal } from "@/components/donna/item-modal"
import { AttachmentsPanel } from "@/components/donna/attachments-panel"
import { SuggestionsPanel } from "@/components/donna/suggestions-panel"
import type {
  DonnaClient,
  DonnaItem,
  DonnaItemKind,
  DonnaItemPriority,
  DonnaWorkflow,
} from "@/lib/donna/types"
import {
  fmtDateTime,
  formatProcessNumber,
  getItemTimeStatus,
  kindLabel,
} from "@/lib/donna/utils"

const fetcher = (url: string) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error("fetch_failed")
    return r.json()
  })

const KINDS: {
  value: DonnaItemKind
  label: string
  icon: React.ComponentType<{ className?: string }>
}[] = [
  { value: "deadline", label: "Prazo", icon: AlertTriangle },
  { value: "task", label: "Tarefa", icon: CheckSquare },
  { value: "event", label: "Evento", icon: CalendarClock },
  { value: "reminder", label: "Lembrete", icon: Bell },
  { value: "note", label: "Nota", icon: StickyNote },
]

type Filter = "all" | "pending" | "completed" | "high_priority" | DonnaItemKind

/**
 * Donna · Editor de workflow.
 *
 * Permite o usuário:
 *  - renomear/auto-save título e descrição
 *  - adicionar items de 5 tipos (prazo, tarefa, evento, lembrete, nota)
 *  - arrastar para reordenar (`@dnd-kit/sortable`) — só ativo no modo
 *    "Todos / Pendentes" (sem agrupamento por data e sem filtros de
 *    prioridade), porque reordenar dentro de um agrupamento computado
 *    seria UX ambígua
 *  - destacar visualmente prioridade alta/crítica
 *  - filtrar por "Alta prioridade" (alta + crítica)
 *  - abrir painel de anexos (Vercel Blob privado) e Caderno Vivo
 *    (sugestões da Donna — Sprint 2)
 *
 * Toda escrita revalida `briefing`, `workflows` e o caderno do cliente
 * vinculado para que badges e timeline reajam imediatamente.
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
  const [editingItem, setEditingItem] = useState<DonnaItem | null>(null)
  const [filter, setFilter] = useState<Filter>("all")
  const [search, setSearch] = useState("")
  const [openPanel, setOpenPanel] = useState<"attachments" | "suggestions" | null>(
    null,
  )

  const items = data?.items ?? []
  const workflow = data?.workflow

  const filtered = useMemo(() => {
    let out = items
    if (filter === "pending") out = out.filter((i) => !i.completed)
    else if (filter === "completed") out = out.filter((i) => i.completed)
    else if (filter === "high_priority")
      out = out.filter(
        (i) => !i.completed && (i.priority === "alta" || i.priority === "critica"),
      )
    else if (filter !== "all") out = out.filter((i) => i.kind === filter)
    if (search.trim()) {
      const q = search.toLowerCase()
      out = out.filter((i) =>
        `${i.title} ${i.description}`.toLowerCase().includes(q),
      )
    }
    return out
  }, [items, filter, search])

  // Drag & drop só faz sentido quando estamos exibindo a lista linear
  // (sem agrupamento por status temporal). Caso contrário o usuário
  // arrasta dentro de "Hoje" mas a position global muda, gerando
  // surpresas visuais. Regra: dnd ativo se filter !== "all" OU se
  // search está ativa. A lista agrupada só aparece em filter==="all".
  const dndEnabled = filter !== "all" || search.trim().length > 0

  // Agrupa items por status temporal — só usado no modo "all" sem busca.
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

          {/* Atalhos para painéis laterais — anexos e Caderno Vivo */}
          <button
            type="button"
            onClick={() =>
              setOpenPanel(openPanel === "attachments" ? null : "attachments")
            }
            className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-[11px] uppercase tracking-[0.18em] transition-colors ${
              openPanel === "attachments"
                ? "border-foreground bg-foreground text-background"
                : "border-border/80 bg-secondary/40 text-muted-foreground hover:border-foreground/30 hover:text-foreground"
            }`}
          >
            <Paperclip className="h-3 w-3" />
            Anexos
          </button>
          <button
            type="button"
            onClick={() =>
              setOpenPanel(openPanel === "suggestions" ? null : "suggestions")
            }
            className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-[11px] uppercase tracking-[0.18em] transition-colors ${
              openPanel === "suggestions"
                ? "border-foreground bg-foreground text-background"
                : "border-border/80 bg-secondary/40 text-muted-foreground hover:border-foreground/30 hover:text-foreground"
            }`}
          >
            <Sparkles className="h-3 w-3" />
            Caderno Vivo
          </button>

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

        {/* Layout principal: lista (col esq) + painel lateral opcional */}
        <div
          className={`mt-6 grid gap-6 ${
            openPanel ? "grid-cols-1 lg:grid-cols-[1fr_360px]" : "grid-cols-1"
          }`}
        >
          <div className="min-w-0">
            {isLoading ? (
              <div className="flex flex-col gap-3">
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
            ) : dndEnabled ? (
              <SortableList
                workflowId={id}
                items={filtered}
                clients={clients}
                onEdit={setEditingItem}
              />
            ) : (
              <div className="flex flex-col gap-6">
                <Section
                  title="Em atraso"
                  tone="destructive"
                  items={grouped.overdue}
                  clients={clients}
                  workflowId={id}
                  onEdit={setEditingItem}
                />
                <Section
                  title="Hoje"
                  tone="emphasis"
                  items={grouped.today}
                  clients={clients}
                  workflowId={id}
                  onEdit={setEditingItem}
                />
                <Section
                  title="Próximos 3 dias"
                  items={grouped.soon}
                  clients={clients}
                  workflowId={id}
                  onEdit={setEditingItem}
                />
                <Section
                  title="Agendados"
                  items={grouped.scheduled}
                  clients={clients}
                  workflowId={id}
                  onEdit={setEditingItem}
                />
                <Section
                  title="Sem data"
                  items={grouped.noDate}
                  clients={clients}
                  workflowId={id}
                  onEdit={setEditingItem}
                />
                <Section
                  title="Concluídos"
                  tone="muted"
                  items={grouped.completed}
                  clients={clients}
                  workflowId={id}
                  onEdit={setEditingItem}
                />
              </div>
            )}
          </div>

          {/* Painel lateral — botão de fechar fica no header da seção
              porque os componentes Attachments/Suggestions são reutilizáveis
              em outras páginas (timeline do cliente, etc.) sem precisar
              gerenciar lifecycle de fechamento. */}
          {openPanel ? (
            <aside className="lg:sticky lg:top-4 lg:self-start">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
                  Painel lateral
                </span>
                <button
                  type="button"
                  onClick={() => setOpenPanel(null)}
                  aria-label="Fechar painel"
                  className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              {openPanel === "attachments" ? (
                <AttachmentsPanel workflowId={id} />
              ) : (
                <SuggestionsPanel workflowId={id} />
              )}
            </aside>
          ) : null}
        </div>
      </div>

      {/* Modal de novo item — modo é inferido pela presença de `existing` */}
      {showNewItem ? (
        <ItemModal
          workflowId={id}
          kind={showNewItem}
          clients={clients}
          onClose={() => setShowNewItem(null)}
          onSaved={() => {
            mutate(`/api/donna/workflows/${id}`)
            mutate("/api/donna/briefing")
            mutate("/api/donna/workflows")
            mutate(`/api/donna/suggestions?workflow=${id}`)
            setShowNewItem(null)
          }}
        />
      ) : null}

      {editingItem ? (
        <ItemModal
          workflowId={id}
          existing={editingItem}
          clients={clients}
          onClose={() => setEditingItem(null)}
          onSaved={() => {
            mutate(`/api/donna/workflows/${id}`)
            mutate("/api/donna/briefing")
            mutate(`/api/donna/suggestions?workflow=${id}`)
            setEditingItem(null)
          }}
        />
      ) : null}
    </>
  )
}

/* --------------------------- WorkflowMeta --------------------------- */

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

  useEffect(() => {
    setTitle(workflow.title)
    setDesc(workflow.description)
    lastSavedRef.current = { title: workflow.title, desc: workflow.description }
  }, [workflow.id, workflow.title, workflow.description])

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
          body: JSON.stringify({
            title: title.trim() || "Sem título",
            description: desc,
          }),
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
  const filters: { v: Filter; label: string; icon?: React.ComponentType<{ className?: string }> }[] = [
    { v: "all", label: "Todos" },
    { v: "pending", label: "Pendentes" },
    { v: "high_priority", label: "Alta prioridade", icon: Flag },
    { v: "completed", label: "Concluídos" },
  ]
  return (
    <div className="flex items-center gap-1 rounded-md border border-border/80 bg-secondary/40 p-1">
      {filters.map((f) => {
        const Icon = f.icon
        return (
          <button
            key={f.v}
            type="button"
            onClick={() => onChange(f.v)}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-[11px] uppercase tracking-[0.18em] transition-colors ${
              value === f.v
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {Icon ? <Icon className="h-3 w-3" /> : null}
            {f.label}
          </button>
        )
      })}
    </div>
  )
}

/* ----------------------------- Section ----------------------------- */

function Section({
  title,
  items,
  clients,
  workflowId,
  onEdit,
  tone = "default",
}: {
  title: string
  items: DonnaItem[]
  clients: DonnaClient[]
  workflowId: string
  onEdit: (it: DonnaItem) => void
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
            onEdit={onEdit}
          />
        ))}
      </ul>
    </div>
  )
}

/* --------------------------- SortableList --------------------------- */

/**
 * Lista linear ordenável por position. Usa optimistic UI: arrasta,
 * atualiza a ordem local imediatamente, e em paralelo manda o PATCH
 * para `/api/donna/items/reorder`. Se o servidor falhar, revalida.
 */
function SortableList({
  workflowId,
  items,
  clients,
  onEdit,
}: {
  workflowId: string
  items: DonnaItem[]
  clients: DonnaClient[]
  onEdit: (it: DonnaItem) => void
}) {
  const sensors = useSensors(
    // distance:6 evita disparo acidental ao clicar no checkbox.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  // Estado local "otimista" enquanto o servidor confirma.
  const [order, setOrder] = useState<DonnaItem[]>(items)
  useEffect(() => setOrder(items), [items])

  async function handleDragEnd(e: DragEndEvent) {
    const { active, over } = e
    if (!over || active.id === over.id) return
    const oldIndex = order.findIndex((i) => i.id === active.id)
    const newIndex = order.findIndex((i) => i.id === over.id)
    if (oldIndex < 0 || newIndex < 0) return
    const next = arrayMove(order, oldIndex, newIndex)
    setOrder(next)
    try {
      await fetch("/api/donna/items/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workflow_id: workflowId,
          ids: next.map((i) => i.id),
        }),
      })
      mutate(`/api/donna/workflows/${workflowId}`)
    } catch (err) {
      console.error("[v0] reorder failed", err)
      // Reverte se falhar.
      mutate(`/api/donna/workflows/${workflowId}`)
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
    >
      <SortableContext
        items={order.map((i) => i.id)}
        strategy={verticalListSortingStrategy}
      >
        <ul className="flex flex-col gap-2">
          {order.map((it) => (
            <SortableItemRow
              key={it.id}
              item={it}
              clients={clients}
              workflowId={workflowId}
              onEdit={onEdit}
            />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  )
}

function SortableItemRow(props: {
  item: DonnaItem
  clients: DonnaClient[]
  workflowId: string
  onEdit: (it: DonnaItem) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: props.item.id })

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 10 : undefined,
    opacity: isDragging ? 0.85 : 1,
  }

  return (
    <ItemRow
      {...props}
      sortableProps={{
        setNodeRef,
        style,
        listeners,
        attributes,
        isDragging,
      }}
    />
  )
}

/* ----------------------------- ItemRow ----------------------------- */

function priorityRing(priority: DonnaItemPriority): string {
  switch (priority) {
    case "critica":
      return "ring-2 ring-destructive/60"
    case "alta":
      return "ring-2 ring-foreground/60"
    default:
      return ""
  }
}

function priorityPill(priority: DonnaItemPriority): {
  className: string
  label: string
} | null {
  if (priority === "critica") {
    return {
      className:
        "border-destructive/40 bg-destructive/10 text-destructive",
      label: "Crítica",
    }
  }
  if (priority === "alta") {
    return {
      className: "border-foreground/40 bg-foreground/10 text-foreground",
      label: "Alta",
    }
  }
  return null
}

function ItemRow({
  item,
  clients,
  workflowId,
  onEdit,
  sortableProps,
}: {
  item: DonnaItem
  clients: DonnaClient[]
  workflowId: string
  onEdit: (it: DonnaItem) => void
  sortableProps?: {
    setNodeRef: (node: HTMLElement | null) => void
    style: React.CSSProperties
    listeners: ReturnType<typeof useSortable>["listeners"]
    attributes: ReturnType<typeof useSortable>["attributes"]
    isDragging: boolean
  }
}) {
  const [busy, setBusy] = useState(false)
  const status = getItemTimeStatus(item)
  const client = clients.find((c) => c.id === item.client_id)
  const KindIcon = KINDS.find((k) => k.value === item.kind)?.icon ?? StickyNote
  const pill = priorityPill(item.priority)
  const ring = priorityRing(item.priority)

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
      // O Caderno Vivo é sob demanda — não auto-dispara aqui (custo
      // previsível e qualidade superior quando o usuário pede).
    } finally {
      setBusy(false)
    }
  }

  async function remove(e: React.MouseEvent) {
    e.stopPropagation()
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
      ref={sortableProps?.setNodeRef}
      style={sortableProps?.style}
      className={`group glass-card flex items-start gap-3 rounded-xl p-4 ${ring} ${
        item.completed ? "opacity-60" : ""
      } ${sortableProps?.isDragging ? "shadow-[0_8px_24px_rgba(0,0,0,0.12)]" : ""}`}
      onDoubleClick={() => onEdit(item)}
    >
      {/* Drag handle (apenas se sortable) */}
      {sortableProps ? (
        <button
          type="button"
          aria-label="Arrastar para reordenar"
          className="mt-0.5 shrink-0 cursor-grab touch-none rounded p-0.5 text-muted-foreground/40 transition-colors hover:bg-secondary/50 hover:text-foreground active:cursor-grabbing"
          {...sortableProps.listeners}
          {...sortableProps.attributes}
        >
          <GripVertical className="h-4 w-4" />
        </button>
      ) : null}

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

      <div className="min-w-0 flex-1 cursor-pointer" onClick={() => onEdit(item)}>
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
          {pill ? (
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.18em] ${pill.className}`}
            >
              <Flag className="h-3 w-3" />
              {pill.label}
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
                isOverdue ? "text-destructive" : isToday ? "text-foreground" : ""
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
            <Link
              href={`/dashboard/donna/clientes/${client.id}`}
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground hover:underline underline-offset-4"
            >
              <Users className="h-3 w-3" />
              {client.name}
              <ArrowUpRight className="h-3 w-3 opacity-50" />
            </Link>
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

