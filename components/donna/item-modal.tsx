"use client"

import { useEffect, useState } from "react"
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  CheckSquare,
  Loader2,
  Save,
  StickyNote,
  X,
} from "lucide-react"
import type {
  DonnaClient,
  DonnaItem,
  DonnaItemKind,
  DonnaItemPriority,
} from "@/lib/donna/types"
import { kindLabel, priorityLabel } from "@/lib/donna/utils"

const KIND_ICONS: Record<DonnaItemKind, React.ComponentType<{ className?: string }>> = {
  deadline: AlertTriangle,
  task: CheckSquare,
  event: CalendarClock,
  reminder: Bell,
  note: StickyNote,
}

/**
 * Donna · Modal único de criação/edição de item.
 *
 * Usado tanto pelo botão "Adicionar" do toolbar quanto pelo clique
 * em uma linha de item existente — clicar abre o modal pré-populado
 * para edição inline. Manter um único modal evita drift entre
 * formulários de criação e edição (uma das fontes mais comuns de
 * bug em apps com CRUD).
 *
 * Props:
 *  - `kind`: novo item (sem `existing`) precisa do tipo escolhido pelo
 *    usuário antes de abrir o modal.
 *  - `existing`: presente em modo de edição. Se passado, ignora `kind`.
 */
export function ItemModal({
  workflowId,
  kind,
  existing,
  clients,
  onClose,
  onSaved,
}: {
  workflowId: string
  kind?: DonnaItemKind
  existing?: DonnaItem
  clients: DonnaClient[]
  onClose: () => void
  onSaved: () => void
}) {
  const isEditing = !!existing
  const effectiveKind = existing?.kind ?? kind ?? "task"
  const KindIcon = KIND_ICONS[effectiveKind]

  const [title, setTitle] = useState(existing?.title ?? "")
  const [description, setDescription] = useState(existing?.description ?? "")
  // Quebra ISO em data e hora locais para o input nativo.
  const initialDateTime = existing?.due_at
    ? splitIsoLocal(existing.due_at)
    : { date: "", time: "" }
  const [dueDate, setDueDate] = useState(initialDateTime.date)
  const [dueTime, setDueTime] = useState(initialDateTime.time)
  const [location, setLocation] = useState(existing?.location ?? "")
  const [processNumber, setProcessNumber] = useState(existing?.process_number ?? "")
  const [priority, setPriority] = useState<DonnaItemPriority>(
    existing?.priority ?? "media",
  )
  const [clientId, setClientId] = useState<string>(existing?.client_id ?? "")
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  // Esc fecha — fluência tipo aplicativo nativo.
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

    let due_at: string | null = null
    if (dueDate) {
      const [y, m, d] = dueDate.split("-").map(Number)
      const [hh, mm] = dueTime ? dueTime.split(":").map(Number) : [9, 0]
      const dt = new Date(y, m - 1, d, hh, mm)
      due_at = dt.toISOString()
    }

    const payload = {
      kind: effectiveKind,
      title: title.trim(),
      description: description.trim(),
      due_at,
      location: location.trim() || null,
      process_number: processNumber.replace(/\D/g, "") || null,
      priority,
      client_id: clientId || null,
    }

    try {
      const res = isEditing
        ? await fetch(`/api/donna/items/${existing!.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch("/api/donna/items", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ workflow_id: workflowId, ...payload }),
          })
      if (!res.ok) throw new Error("save_failed")
      onSaved()
    } catch {
      setErr("Não foi possível salvar.")
      setBusy(false)
    }
  }

  const needsDate = effectiveKind !== "note"

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="glass-card relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl p-5 sm:p-6"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-secondary/60 text-foreground">
              <KindIcon className="h-4 w-4" />
            </span>
            <h2 className="font-serif text-lg tracking-tight text-foreground">
              {isEditing
                ? `Editar ${kindLabel(effectiveKind).toLowerCase()}`
                : `Novo ${kindLabel(effectiveKind).toLowerCase()}`}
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
              autoFocus={!isEditing}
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

          {effectiveKind === "event" ? (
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

          {effectiveKind !== "note" && effectiveKind !== "reminder" ? (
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

        {err ? <p className="mt-3 text-xs text-destructive">{err}</p> : null}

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
              <Save className="h-3.5 w-3.5" />
            )}
            {isEditing ? "Salvar" : "Adicionar"}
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

/**
 * Quebra um ISO em "YYYY-MM-DD" + "HH:MM" no fuso LOCAL — preciso
 * para popular `<input type="date">` e `<input type="time">` com o
 * mesmo instante que o usuário verá renderizado em outros lugares.
 */
function splitIsoLocal(iso: string): { date: string; time: string } {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, "0")
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  }
}
