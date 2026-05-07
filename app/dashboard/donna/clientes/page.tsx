"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import useSWR, { mutate } from "swr"
import {
  ArrowLeft,
  ArrowUpRight,
  Cake,
  FileText,
  Loader2,
  Mail,
  Pencil,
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
  daysBetween,
  fmtDate,
  formatProcessNumber,
  nextBirthdayOccurrence,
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

  // Suporte a `?edit=<id>` na URL — usado pelo botão "Editar" do
  // perfil do cliente para voltar ao CRM já com o modal aberto.
  // Quando o id resolve para um cliente real, abre o modal e remove
  // o param da URL (router.replace) para não reabrir em refresh.
  const searchParams = useSearchParams()
  const router = useRouter()
  useEffect(() => {
    const editId = searchParams.get("edit")
    if (!editId || clients.length === 0) return
    const target = clients.find((c) => c.id === editId)
    if (target) {
      setEditing(target)
      router.replace("/dashboard/donna/clientes", { scroll: false })
    }
  }, [searchParams, clients, router])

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
  const processCount = client.process_numbers?.length ?? 0

  // Padrão card-com-link: usamos `relative` no <li> + um <Link>
  // posicionado `absolute inset-0` invisível ("stretched link") para
  // que o card inteiro seja clicável e leve ao perfil. Os controles
  // interativos (botão Editar, CTA) ficam por cima com `relative z-10`
  // para receber clique antes do link de fundo.
  //
  // Acessibilidade: o link tem texto descritivo via sr-only e o botão
  // "Editar" tem aria-label próprio — leitor de tela diferencia.
  return (
    <li className="group relative">
      <article className="glass-card flex h-full flex-col gap-3 rounded-2xl p-5 transition-colors group-hover:border-foreground/30">
        {/* Stretched link: cobre o card todo, mas controles em z-10
            ficam sobrepostos. */}
        <Link
          href={`/dashboard/donna/clientes/${client.id}`}
          aria-label={`Abrir perfil de ${client.name}`}
          className="absolute inset-0 z-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/40"
        >
          <span className="sr-only">Abrir perfil</span>
        </Link>

        <header className="relative z-10 flex items-start justify-between gap-3">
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

          <div className="flex shrink-0 flex-col items-end gap-1.5">
            {isSoon ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/60 px-2 py-1 text-[10px] uppercase tracking-[0.18em] text-foreground">
                <Cake className="h-3 w-3" />
                {birthdayInfo!.label}
              </span>
            ) : null}

            {/* Botão Editar — z-10 para vencer o stretched link.
                stopPropagation por garantia caso o tema futuro use
                bubbling para tracking de cliques. */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                e.preventDefault()
                onEdit()
              }}
              aria-label={`Editar dados de ${client.name}`}
              className="relative z-10 inline-flex h-7 items-center gap-1.5 rounded-md border border-border/80 bg-secondary/40 px-2 text-[10px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
            >
              <Pencil className="h-3 w-3" />
              Editar
            </button>
          </div>
        </header>

        <div className="relative z-10 flex flex-col gap-1.5 text-[11px] text-muted-foreground">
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

        {/* Linha de processos vinculados — chip com primeiro processo
            formatado + contagem dos demais. Some quando vazio. */}
        {processCount > 0 ? (
          <div className="relative z-10 inline-flex w-fit items-center gap-1.5 rounded-md border border-border/70 bg-card/50 px-2 py-1 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            <FileText className="h-3 w-3" />
            <span className="font-mono normal-case tracking-normal text-foreground/80">
              {formatProcessNumber(client.process_numbers[0])}
            </span>
            {processCount > 1 ? (
              <span>+{processCount - 1}</span>
            ) : null}
          </div>
        ) : null}

        {client.tags.length > 0 ? (
          <div className="relative z-10 flex flex-wrap gap-1.5">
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

        {/* CTA "Abrir perfil" — discreto, mas dá affordance clara que
            o card todo é clicável (sinaliza no hover). */}
        <p className="relative z-0 mt-auto inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.22em] text-muted-foreground transition-colors group-hover:text-foreground">
          Abrir perfil
          <ArrowUpRight className="h-3 w-3" />
        </p>
      </article>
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
  // Processos vinculados são gerenciados como array de chips: o usuário
  // digita no input e aperta Enter (ou vírgula) para adicionar; cada
  // chip pode ser removido com X. Evita o problema de "vírgulas dentro
  // do número" e dá feedback visual imediato.
  const [processNumbers, setProcessNumbers] = useState<string[]>(
    client?.process_numbers ?? [],
  )
  const [processInput, setProcessInput] = useState("")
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

    // Se o usuário digitou algo no campo de processo e esqueceu de
    // pressionar Enter, absorvemos o valor pendente no submit. Evita
    // a frustração clássica "salvei sem o número".
    const pendingProcess = processInput.trim()
    const finalProcessNumbers = pendingProcess
      ? Array.from(new Set([...processNumbers, pendingProcess]))
      : processNumbers

    const payload = {
      name: name.trim(),
      document: doc.trim() || null,
      email: email.trim() || null,
      phone: phone.trim() || null,
      birthday: birthday || null,
      notes: notes.trim(),
      status,
      tags,
      process_numbers: finalProcessNumbers,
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

  function commitProcessInput() {
    const v = processInput.trim()
    if (!v) return
    setProcessNumbers((prev) =>
      prev.includes(v) ? prev : [...prev, v],
    )
    setProcessInput("")
  }

  function removeProcess(p: string) {
    setProcessNumbers((prev) => prev.filter((x) => x !== p))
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
          <Field label="Processos vinculados">
            <div className="flex flex-col gap-2">
              {/* Input + chips. Enter, vírgula ou blur com texto não-vazio
                  movem o valor para a lista de chips. Cada chip vira
                  uma string em `process_numbers` no payload. */}
              <input
                value={processInput}
                onChange={(e) => setProcessInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault()
                    commitProcessInput()
                  } else if (
                    e.key === "Backspace" &&
                    processInput === "" &&
                    processNumbers.length > 0
                  ) {
                    // Backspace em input vazio remove o último chip —
                    // padrão dos editores de tags modernos.
                    e.preventDefault()
                    setProcessNumbers((prev) => prev.slice(0, -1))
                  }
                }}
                onBlur={commitProcessInput}
                placeholder="0001234-56.2024.8.26.0100 — Enter para adicionar"
                className="h-10 w-full rounded-md border border-border bg-card px-3 font-mono text-sm text-foreground placeholder:text-muted-foreground focus:border-foreground/40 focus:outline-none"
              />
              {processNumbers.length > 0 ? (
                <ul className="flex flex-wrap gap-1.5">
                  {processNumbers.map((p) => (
                    <li
                      key={p}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border/80 bg-secondary/40 px-2 py-1 text-[11px]"
                    >
                      <span className="font-mono text-foreground">
                        {formatProcessNumber(p)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeProcess(p)}
                        aria-label={`Remover processo ${p}`}
                        className="text-muted-foreground transition-colors hover:text-destructive"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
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
