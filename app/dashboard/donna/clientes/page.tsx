"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import useSWR, { mutate } from "swr"
import {
  ArrowLeft,
  Cake,
  Loader2,
  Mail,
  Phone,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import type {
  DonnaClient,
  DonnaClientStatus,
} from "@/lib/donna/types"
import {
  fmtDate,
  nextBirthdayOccurrence,
  daysBetween,
  relativeDay,
} from "@/lib/donna/utils"

const fetcher = (url: string) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error("fetch_failed")
    return r.json()
  })

type SortKey = "name" | "birthday" | "updated"

/**
 * Donna · CRM forense.
 *
 * Cadastro centralizado de clientes com:
 *  - status (ativo/inativo/prospect)
 *  - aniversário com chip "Em N dias" / "Hoje"
 *  - tags livres
 *  - busca textual em nome/documento/email/telefone/notas
 *  - ordenação por nome, próximo aniversário ou últimas atualizações
 *
 * Toda mutação revalida o briefing diário para que os aniversários
 * apareçam imediatamente lá no hub da Donna.
 */
export default function ClientsPage() {
  const { data, isLoading } = useSWR<{ clients: DonnaClient[] }>(
    "/api/donna/clients",
    fetcher,
  )
  const clients = data?.clients ?? []
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState<"all" | DonnaClientStatus>("all")
  const [sort, setSort] = useState<SortKey>("name")
  const [showNew, setShowNew] = useState(false)
  const [editing, setEditing] = useState<DonnaClient | null>(null)

  const visible = useMemo(() => {
    let out = clients
    if (status !== "all") out = out.filter((c) => c.status === status)
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      out = out.filter((c) =>
        `${c.name} ${c.document ?? ""} ${c.email ?? ""} ${c.phone ?? ""} ${
          c.notes
        }`
          .toLowerCase()
          .includes(q),
      )
    }
    if (sort === "name") {
      out = [...out].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
    } else if (sort === "updated") {
      out = [...out].sort(
        (a, b) => +new Date(b.updated_at) - +new Date(a.updated_at),
      )
    } else {
      // birthday: clientes com aniversário primeiro, ordenados pela
      // proximidade da próxima ocorrência. Sem data ficam no fim.
      out = [...out].sort((a, b) => {
        if (!a.birthday && !b.birthday) return 0
        if (!a.birthday) return 1
        if (!b.birthday) return -1
        const da = daysBetween(new Date(), nextBirthdayOccurrence(a.birthday))
        const db = daysBetween(new Date(), nextBirthdayOccurrence(b.birthday))
        return da - db
      })
    }
    return out
  }, [clients, status, search, sort])

  return (
    <>
      <DashboardTopbar subtitle="Donna · CRM" />
      <header className="border-b border-border/60 px-4 py-5 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/donna"
              className="inline-flex h-9 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-3 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Donna
            </Link>
            <span className="font-serif text-xs italic tracking-[0.3em] text-foreground/55">
              VIII
            </span>
            <span className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
              Clientes
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowNew(true)}
            className="dark-button inline-flex h-9 items-center gap-2 rounded-md px-4 text-xs uppercase tracking-[0.18em]"
          >
            <Plus className="h-3.5 w-3.5" /> Novo cliente
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por nome, CPF/CNPJ, email…"
              className="h-9 w-72 rounded-md border border-border/80 bg-secondary/40 pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-foreground/40 focus:outline-none"
            />
          </div>

          <Pill
            label="Todos"
            active={status === "all"}
            onClick={() => setStatus("all")}
          />
          <Pill
            label="Ativos"
            active={status === "ativo"}
            onClick={() => setStatus("ativo")}
          />
          <Pill
            label="Prospects"
            active={status === "prospect"}
            onClick={() => setStatus("prospect")}
          />
          <Pill
            label="Inativos"
            active={status === "inativo"}
            onClick={() => setStatus("inativo")}
          />

          <div className="ml-auto flex items-center gap-1 rounded-md border border-border/80 bg-secondary/40 p-1">
            {(
              [
                { v: "name", label: "A → Z" },
                { v: "birthday", label: "Aniversário" },
                { v: "updated", label: "Recentes" },
              ] as { v: SortKey; label: string }[]
            ).map((o) => (
              <button
                key={o.v}
                type="button"
                onClick={() => setSort(o.v)}
                className={`rounded px-3 py-1.5 text-[11px] uppercase tracking-[0.18em] transition-colors ${
                  sort === o.v
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="px-4 py-6 sm:px-6 lg:px-8">
        {isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-32 animate-pulse rounded-2xl bg-secondary/50"
              />
            ))}
          </div>
        ) : clients.length === 0 ? (
          <div className="glass-card flex flex-col items-center justify-center gap-3 rounded-2xl p-12 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-secondary/40 text-muted-foreground">
              <Users className="h-5 w-5" />
            </span>
            <p className="font-serif text-xl text-foreground">
              CRM em branco.
            </p>
            <p className="max-w-md text-sm text-muted-foreground">
              Cadastre seus clientes para que Donna avise você dos
              aniversários e cruze prazos com cada um.
            </p>
            <button
              type="button"
              onClick={() => setShowNew(true)}
              className="dark-button mt-2 inline-flex h-10 items-center gap-2 rounded-md px-5 text-xs uppercase tracking-[0.18em]"
            >
              <Plus className="h-3.5 w-3.5" /> Cadastrar primeiro cliente
            </button>
          </div>
        ) : visible.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            Nenhum cliente corresponde aos filtros.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((c) => (
              <ClientCard
                key={c.id}
                client={c}
                onEdit={() => setEditing(c)}
              />
            ))}
          </ul>
        )}
      </div>

      {showNew ? (
        <ClientFormModal
          onClose={() => setShowNew(false)}
          onSaved={() => {
            mutate("/api/donna/clients")
            mutate("/api/donna/briefing")
            setShowNew(false)
          }}
        />
      ) : null}

      {editing ? (
        <ClientFormModal
          client={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            mutate("/api/donna/clients")
            mutate("/api/donna/briefing")
            setEditing(null)
          }}
        />
      ) : null}
    </>
  )
}

/* ----------------------------- Pill ----------------------------- */

function Pill({
  label,
  active,
  onClick,
}: {
  label: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-9 rounded-md border px-3 text-[11px] uppercase tracking-[0.18em] transition-colors ${
        active
          ? "border-foreground bg-foreground text-background"
          : "border-border/80 bg-secondary/40 text-muted-foreground hover:border-foreground/30 hover:text-foreground"
      }`}
    >
      {label}
    </button>
  )
}

/* --------------------------- ClientCard --------------------------- */

function ClientCard({
  client,
  onEdit,
}: {
  client: DonnaClient
  onEdit: () => void
}) {
  const birthdayInfo = client.birthday
    ? (() => {
        const next = nextBirthdayOccurrence(client.birthday)
        const days = daysBetween(new Date(), next)
        return { days, label: relativeDay(days), date: next }
      })()
    : null

  const isSoon = birthdayInfo && birthdayInfo.days >= 0 && birthdayInfo.days <= 14

  return (
    <li>
      <button
        type="button"
        onClick={onEdit}
        className="glass-card group block w-full rounded-2xl p-5 text-left"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p
              className={`text-[10px] uppercase tracking-[0.22em] ${
                client.status === "ativo"
                  ? "text-foreground/70"
                  : client.status === "prospect"
                    ? "text-muted-foreground"
                    : "text-muted-foreground/60"
              }`}
            >
              {client.status === "ativo"
                ? "Ativo"
                : client.status === "prospect"
                  ? "Prospect"
                  : "Inativo"}
            </p>
            <h3 className="mt-1 truncate font-serif text-lg tracking-tight text-foreground">
              {client.name}
            </h3>
            {client.document ? (
              <p className="font-mono text-[11px] text-muted-foreground">
                {client.document}
              </p>
            ) : null}
          </div>
          {isSoon ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/60 px-2 py-1 text-[10px] uppercase tracking-[0.18em] text-foreground">
              <Cake className="h-3 w-3" />
              {birthdayInfo!.label}
            </span>
          ) : null}
        </div>

        <div className="mt-3 flex flex-col gap-1.5 text-[11px] text-muted-foreground">
          {client.email ? (
            <span className="inline-flex items-center gap-1.5 truncate">
              <Mail className="h-3 w-3 shrink-0" />
              {client.email}
            </span>
          ) : null}
          {client.phone ? (
            <span className="inline-flex items-center gap-1.5">
              <Phone className="h-3 w-3 shrink-0" />
              {client.phone}
            </span>
          ) : null}
          {client.birthday ? (
            <span className="inline-flex items-center gap-1.5">
              <Cake className="h-3 w-3 shrink-0" />
              {fmtDate(client.birthday)}
            </span>
          ) : null}
        </div>

        {client.tags.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {client.tags.slice(0, 4).map((t) => (
              <span
                key={t}
                className="rounded-full border border-border bg-secondary/40 px-2 py-0.5 text-[10px] uppercase tracking-[0.18em] text-muted-foreground"
              >
                {t}
              </span>
            ))}
          </div>
        ) : null}
      </button>
    </li>
  )
}

/* --------------------------- ClientFormModal --------------------------- */

function ClientFormModal({
  client,
  onClose,
  onSaved,
}: {
  client?: DonnaClient
  onClose: () => void
  onSaved: () => void
}) {
  const isEditing = !!client
  const [name, setName] = useState(client?.name ?? "")
  const [doc, setDoc] = useState(client?.document ?? "")
  const [email, setEmail] = useState(client?.email ?? "")
  const [phone, setPhone] = useState(client?.phone ?? "")
  const [birthday, setBirthday] = useState(client?.birthday ?? "")
  const [notes, setNotes] = useState(client?.notes ?? "")
  const [status, setStatus] = useState<DonnaClientStatus>(client?.status ?? "ativo")
  const [tagsText, setTagsText] = useState((client?.tags ?? []).join(", "))
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      setErr("Informe o nome.")
      return
    }
    setBusy(true)
    setErr(null)

    const tags = tagsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)

    const payload = {
      name: name.trim(),
      document: doc.trim() || null,
      email: email.trim() || null,
      phone: phone.trim() || null,
      birthday: birthday || null,
      notes: notes.trim(),
      status,
      tags,
    }

    try {
      const url = isEditing
        ? `/api/donna/clients/${client.id}`
        : "/api/donna/clients"
      const res = await fetch(url, {
        method: isEditing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      if (!res.ok) throw new Error("save_failed")
      onSaved()
    } catch {
      setErr("Não foi possível salvar.")
      setBusy(false)
    }
  }

  async function handleDelete() {
    if (!client) return
    setBusy(true)
    try {
      await fetch(`/api/donna/clients/${client.id}`, { method: "DELETE" })
      onSaved()
    } catch {
      setBusy(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/40 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="glass-card relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl p-5 sm:p-6"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg tracking-tight text-foreground">
            {isEditing ? "Editar cliente" : "Novo cliente"}
          </h2>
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
          <Field label="Nome / Razão social">
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground focus:border-foreground/40 focus:outline-none"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="CPF / CNPJ">
              <input
                value={doc}
                onChange={(e) => setDoc(e.target.value)}
                placeholder="000.000.000-00"
                className="h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-foreground/40 focus:outline-none"
              />
            </Field>
            <Field label="Status">
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as DonnaClientStatus)}
                className="h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground focus:border-foreground/40 focus:outline-none"
              >
                <option value="ativo">Ativo</option>
                <option value="prospect">Prospect</option>
                <option value="inativo">Inativo</option>
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Email">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground focus:border-foreground/40 focus:outline-none"
              />
            </Field>
            <Field label="Telefone">
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="(11) 99999-9999"
                className="h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-foreground/40 focus:outline-none"
              />
            </Field>
          </div>
          <Field label="Aniversário">
            <input
              type="date"
              value={birthday}
              onChange={(e) => setBirthday(e.target.value)}
              className="h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground focus:border-foreground/40 focus:outline-none"
            />
          </Field>
          <Field label="Tags (separadas por vírgula)">
            <input
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="trabalhista, vip, recorrente"
              className="h-10 w-full rounded-md border border-border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground focus:border-foreground/40 focus:outline-none"
            />
          </Field>
          <Field label="Notas">
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="w-full resize-none rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:border-foreground/40 focus:outline-none"
              placeholder="Histórico, preferências, observações…"
            />
          </Field>
        </div>

        {err ? (
          <p className="mt-3 text-xs text-destructive">{err}</p>
        ) : null}

        <div className="mt-5 flex items-center justify-between gap-2">
          {isEditing ? (
            confirmDelete ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground hover:text-foreground"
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
                className="inline-flex h-9 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-3 text-xs uppercase tracking-[0.18em] text-muted-foreground hover:border-destructive/40 hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" /> Excluir
              </button>
            )
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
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
              ) : null}
              {isEditing ? "Salvar alterações" : "Cadastrar"}
            </button>
          </div>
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
