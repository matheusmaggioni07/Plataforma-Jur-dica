"use client"

import { useState } from "react"
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react"

export interface JurisHit {
  court?: string | null
  title: string
  snippet?: string
  link: string
  date?: string | null
}

export interface OutlineSubtopic {
  id: string
  number: string
  title: string
  strategy: string
  jurisprudence: JurisHit[]
}

export interface OutlineTopic {
  id: string
  number: string
  title: string
  strategy: string
  jurisprudence: JurisHit[]
  subtopics: OutlineSubtopic[]
}

interface Props {
  pecaLabel: string
  topics: OutlineTopic[]
  onChange: (next: OutlineTopic[]) => void
  /** Para buscar jurisprudência sob demanda quando o advogado adicionar tópico. */
  searchJurisprudence: (query: string) => Promise<JurisHit[]>
  onBack: () => void
  onGenerate: () => void
}

function uid() {
  return Math.random().toString(36).slice(2, 10)
}

function renumber(topics: OutlineTopic[]): OutlineTopic[] {
  return topics.map((t, i) => ({
    ...t,
    number: String(i + 1),
    subtopics: t.subtopics.map((s, j) => ({
      ...s,
      number: `${i + 1}.${j + 1}`,
    })),
  }))
}

export function StepOutline({
  pecaLabel,
  topics,
  onChange,
  searchJurisprudence,
  onBack,
  onGenerate,
}: Props) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(topics.map((t) => [t.id, true])),
  )
  const [editing, setEditing] = useState<string | null>(null)
  const [searching, setSearching] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [searchTarget, setSearchTarget] = useState<{
    topicId: string
    subId?: string
  } | null>(null)
  const [searchResults, setSearchResults] = useState<JurisHit[]>([])

  function toggle(id: string) {
    setExpanded((p) => ({ ...p, [id]: !p[id] }))
  }

  function moveTopic(idx: number, dir: -1 | 1) {
    const next = [...topics]
    const target = idx + dir
    if (target < 0 || target >= next.length) return
    const [t] = next.splice(idx, 1)
    next.splice(target, 0, t)
    onChange(renumber(next))
  }

  function removeTopic(id: string) {
    onChange(renumber(topics.filter((t) => t.id !== id)))
  }

  function addTopic() {
    const next: OutlineTopic = {
      id: uid(),
      number: String(topics.length + 1),
      title: "NOVO TÓPICO",
      strategy: "",
      jurisprudence: [],
      subtopics: [],
    }
    onChange(renumber([...topics, next]))
    setExpanded((p) => ({ ...p, [next.id]: true }))
    setEditing(next.id)
  }

  function addSubtopic(topicId: string) {
    onChange(
      renumber(
        topics.map((t) =>
          t.id !== topicId
            ? t
            : {
                ...t,
                subtopics: [
                  ...t.subtopics,
                  {
                    id: uid(),
                    number: `${t.number}.${t.subtopics.length + 1}`,
                    title: "Novo subtópico",
                    strategy: "",
                    jurisprudence: [],
                  },
                ],
              },
        ),
      ),
    )
  }

  function removeSubtopic(topicId: string, subId: string) {
    onChange(
      renumber(
        topics.map((t) =>
          t.id !== topicId
            ? t
            : { ...t, subtopics: t.subtopics.filter((s) => s.id !== subId) },
        ),
      ),
    )
  }

  function updateTopic(id: string, patch: Partial<OutlineTopic>) {
    onChange(
      topics.map((t) => (t.id !== id ? t : { ...t, ...patch })),
    )
  }

  function updateSubtopic(
    topicId: string,
    subId: string,
    patch: Partial<OutlineSubtopic>,
  ) {
    onChange(
      topics.map((t) =>
        t.id !== topicId
          ? t
          : {
              ...t,
              subtopics: t.subtopics.map((s) =>
                s.id !== subId ? s : { ...s, ...patch },
              ),
            },
      ),
    )
  }

  function removeJurisprudence(
    topicId: string,
    subId: string | undefined,
    link: string,
  ) {
    if (!subId) {
      updateTopic(topicId, {
        jurisprudence: (topics.find((t) => t.id === topicId)?.jurisprudence ??
          []).filter((j) => j.link !== link),
      })
      return
    }
    const t = topics.find((x) => x.id === topicId)
    const s = t?.subtopics.find((x) => x.id === subId)
    if (!s) return
    updateSubtopic(topicId, subId, {
      jurisprudence: s.jurisprudence.filter((j) => j.link !== link),
    })
  }

  async function openSearch(topicId: string, subId?: string) {
    setSearchTarget({ topicId, subId })
    const t = topics.find((x) => x.id === topicId)
    const s = subId ? t?.subtopics.find((x) => x.id === subId) : undefined
    setSearchTerm((s?.title ?? t?.title ?? "").slice(0, 120))
    setSearchResults([])
  }

  async function runSearch() {
    if (!searchTerm.trim() || !searchTarget) return
    setSearching(searchTarget.subId ?? searchTarget.topicId)
    try {
      const hits = await searchJurisprudence(searchTerm.trim())
      setSearchResults(hits)
    } finally {
      setSearching(null)
    }
  }

  function attachHit(hit: JurisHit) {
    if (!searchTarget) return
    const { topicId, subId } = searchTarget
    if (!subId) {
      const cur = topics.find((t) => t.id === topicId)
      if (!cur) return
      if (cur.jurisprudence.some((j) => j.link === hit.link)) return
      updateTopic(topicId, { jurisprudence: [...cur.jurisprudence, hit] })
    } else {
      const t = topics.find((x) => x.id === topicId)
      const s = t?.subtopics.find((x) => x.id === subId)
      if (!s) return
      if (s.jurisprudence.some((j) => j.link === hit.link)) return
      updateSubtopic(topicId, subId, {
        jurisprudence: [...s.jurisprudence, hit],
      })
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[10px] uppercase tracking-[0.3em] text-foreground/40">
          / 04 — estrutura
        </p>
        <h2 className="mt-2 font-serif text-3xl text-foreground">
          Prévia da peça
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-foreground/60">
          Sugiro a seguinte organização de tópicos para a construção do
          documento final. Revise a ordem, edite o que considerar necessário e
          gerencie a jurisprudência. Suas alterações serão levadas para a peça
          final — <span className="font-semibold text-foreground">{pecaLabel}</span>.
        </p>
      </div>

      <div className="space-y-4">
        {topics.map((t, idx) => {
          const open = expanded[t.id] ?? false
          const isEditing = editing === t.id
          return (
            <article
              key={t.id}
              className="rounded-md border border-foreground/10 bg-background/40 transition hover:border-foreground/20"
            >
              {/* HEADER */}
              <header className="flex items-start gap-3 px-5 py-4">
                <button
                  type="button"
                  onClick={() => toggle(t.id)}
                  className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-foreground/[0.04] font-mono text-[11px] text-foreground/70 transition hover:bg-foreground/[0.08]"
                  aria-label={open ? "Recolher" : "Expandir"}
                >
                  {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                </button>

                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[11px] tabular-nums text-foreground/40">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    {isEditing ? (
                      <input
                        autoFocus
                        value={t.title}
                        onChange={(e) => updateTopic(t.id, { title: e.target.value.toUpperCase() })}
                        onBlur={() => setEditing(null)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") setEditing(null)
                        }}
                        className="flex-1 rounded-sm border border-foreground/20 bg-transparent px-2 py-1 font-serif text-base uppercase tracking-wide text-foreground outline-none focus:border-foreground/40"
                      />
                    ) : (
                      <h3
                        onDoubleClick={() => setEditing(t.id)}
                        className="font-serif text-base uppercase tracking-wide text-foreground"
                      >
                        {t.title}
                      </h3>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 text-foreground/40">
                  <button
                    type="button"
                    onClick={() => setEditing(isEditing ? null : t.id)}
                    className="rounded-sm px-2 py-1 text-[10px] uppercase tracking-[0.2em] transition hover:bg-foreground/[0.06] hover:text-foreground"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => moveTopic(idx, -1)}
                    disabled={idx === 0}
                    className="rounded-sm p-1.5 transition hover:bg-foreground/[0.06] hover:text-foreground disabled:opacity-30"
                    aria-label="Mover para cima"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveTopic(idx, 1)}
                    disabled={idx === topics.length - 1}
                    className="rounded-sm p-1.5 transition hover:bg-foreground/[0.06] hover:text-foreground disabled:opacity-30"
                    aria-label="Mover para baixo"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeTopic(t.id)}
                    className="rounded-sm p-1.5 transition hover:bg-destructive/10 hover:text-destructive"
                    aria-label="Excluir"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </header>

              {open && (
                <div className="space-y-4 border-t border-foreground/[0.06] px-5 pb-5 pt-4">
                  {/* Estratégia */}
                  <div>
                    <label className="mb-1.5 block text-[10px] uppercase tracking-[0.25em] text-foreground/40">
                      Estratégia da IA neste tópico
                    </label>
                    <textarea
                      value={t.strategy}
                      onChange={(e) => updateTopic(t.id, { strategy: e.target.value })}
                      rows={4}
                      className="w-full resize-none rounded-sm border border-foreground/10 bg-background/60 px-3 py-2 font-mono text-[12px] leading-relaxed text-foreground/85 outline-none transition placeholder:text-foreground/30 focus:border-foreground/30"
                      placeholder="Descreva o que esta seção deve provar / argumentar..."
                    />
                  </div>

                  {/* Jurisprudência do tópico */}
                  <JurisBlock
                    label="Jurisprudência de apoio ao tópico"
                    items={t.jurisprudence}
                    onAdd={() => openSearch(t.id)}
                    onRemove={(link) => removeJurisprudence(t.id, undefined, link)}
                  />

                  {/* Subtópicos */}
                  {t.subtopics.length > 0 && (
                    <div className="space-y-3 border-l-2 border-accent/40 pl-4">
                      {t.subtopics.map((s) => (
                        <div key={s.id} className="space-y-2 rounded-sm bg-foreground/[0.02] p-3">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] tabular-nums text-foreground/40">
                              {s.number}
                            </span>
                            <input
                              value={s.title}
                              onChange={(e) => updateSubtopic(t.id, s.id, { title: e.target.value })}
                              className="flex-1 rounded-sm border border-transparent bg-transparent px-2 py-1 text-sm text-foreground outline-none transition focus:border-foreground/20 focus:bg-background/50"
                            />
                            <button
                              type="button"
                              onClick={() => removeSubtopic(t.id, s.id)}
                              className="rounded-sm p-1 text-foreground/40 transition hover:bg-destructive/10 hover:text-destructive"
                              aria-label="Excluir subtópico"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                          <textarea
                            value={s.strategy}
                            onChange={(e) => updateSubtopic(t.id, s.id, { strategy: e.target.value })}
                            rows={2}
                            className="w-full resize-none rounded-sm border border-foreground/10 bg-background/60 px-3 py-2 font-mono text-[11px] leading-relaxed text-foreground/80 outline-none focus:border-foreground/30"
                            placeholder="Tese / fundamento específico deste subtópico..."
                          />
                          <JurisBlock
                            compact
                            label="Jurisprudência"
                            items={s.jurisprudence}
                            onAdd={() => openSearch(t.id, s.id)}
                            onRemove={(link) => removeJurisprudence(t.id, s.id, link)}
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => addSubtopic(t.id)}
                    className="inline-flex items-center gap-2 rounded-sm border border-dashed border-foreground/15 bg-transparent px-3 py-1.5 text-[11px] uppercase tracking-[0.25em] text-foreground/60 transition hover:border-accent/40 hover:text-foreground"
                  >
                    <Plus className="h-3 w-3" /> Adicionar subtópico
                  </button>
                </div>
              )}
            </article>
          )
        })}

        <button
          type="button"
          onClick={addTopic}
          className="flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-foreground/15 bg-transparent px-4 py-6 text-[11px] uppercase tracking-[0.3em] text-foreground/50 transition hover:border-accent/40 hover:bg-foreground/[0.02] hover:text-foreground"
        >
          <Plus className="h-4 w-4" /> Adicionar tópico
        </button>
      </div>

      {/* BUSCA DE JURISPRUDÊNCIA — modal sutil */}
      {searchTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/85 backdrop-blur-sm p-4"
          onClick={() => setSearchTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-2xl rounded-md border border-foreground/15 bg-background p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] uppercase tracking-[0.3em] text-foreground/40">
                  / Buscar jurisprudência
                </p>
                <p className="mt-1 font-serif text-lg text-foreground">
                  Apenas fontes oficiais
                </p>
              </div>
              <button
                onClick={() => setSearchTarget(null)}
                className="rounded-sm p-1 text-foreground/50 transition hover:bg-foreground/[0.06] hover:text-foreground"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex gap-2">
              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && runSearch()}
                placeholder="Termo da pesquisa (ex.: dano moral nexo causal contratual)"
                className="flex-1 rounded-sm border border-foreground/15 bg-foreground/[0.02] px-3 py-2 text-sm text-foreground outline-none focus:border-foreground/30"
              />
              <button
                onClick={runSearch}
                disabled={!!searching}
                className="inline-flex items-center gap-2 rounded-sm bg-foreground px-4 py-2 text-[11px] uppercase tracking-[0.3em] text-background transition hover:bg-foreground/90 disabled:opacity-50"
              >
                {searching ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                Buscar
              </button>
            </div>

            <div className="mt-4 max-h-[50vh] space-y-2 overflow-y-auto pr-2">
              {searchResults.length === 0 && !searching && (
                <p className="py-8 text-center text-xs text-foreground/40">
                  Digite uma tese e clique em buscar. Resultados vêm dos repositórios oficiais.
                </p>
              )}
              {searchResults.map((h, i) => (
                <div
                  key={`${h.link}-${i}`}
                  className="rounded-sm border border-foreground/10 bg-foreground/[0.02] p-3"
                >
                  <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-foreground/50">
                    {h.court && <span className="rounded-sm bg-accent/10 px-2 py-0.5 text-accent">{h.court}</span>}
                    {h.date && <span>{h.date}</span>}
                    <a
                      href={h.link}
                      target="_blank"
                      rel="noreferrer"
                      className="ml-auto inline-flex items-center gap-1 text-foreground/50 hover:text-foreground"
                    >
                      <ExternalLink className="h-3 w-3" /> abrir
                    </a>
                  </div>
                  <p className="mt-1.5 text-[12px] font-medium leading-relaxed text-foreground">
                    {h.title}
                  </p>
                  {h.snippet && (
                    <p className="mt-1 text-[11px] leading-relaxed text-foreground/60 line-clamp-3">
                      {h.snippet}
                    </p>
                  )}
                  <button
                    onClick={() => {
                      attachHit(h)
                      setSearchTarget(null)
                    }}
                    className="mt-2 rounded-sm bg-foreground px-3 py-1 text-[10px] uppercase tracking-[0.2em] text-background transition hover:bg-foreground/90"
                  >
                    Anexar a este tópico
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between border-t border-foreground/10 pt-6">
        <button
          type="button"
          onClick={onBack}
          className="text-[11px] uppercase tracking-[0.3em] text-foreground/50 transition hover:text-foreground"
        >
          ← Voltar
        </button>
        <button
          type="button"
          onClick={onGenerate}
          className="inline-flex items-center gap-2 rounded-sm bg-accent px-6 py-3 font-mono text-[11px] uppercase tracking-[0.3em] text-accent-foreground transition hover:bg-accent/90"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Gerar peça
        </button>
      </div>
    </div>
  )
}

function JurisBlock({
  label,
  items,
  onAdd,
  onRemove,
  compact,
}: {
  label: string
  items: JurisHit[]
  onAdd: () => void
  onRemove: (link: string) => void
  compact?: boolean
}) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <p className="text-[10px] uppercase tracking-[0.25em] text-foreground/40">
          {label} {items.length > 0 && <span className="text-foreground/60">({items.length})</span>}
        </p>
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex items-center gap-1 rounded-sm px-2 py-1 text-[10px] uppercase tracking-[0.2em] text-foreground/60 transition hover:bg-foreground/[0.05] hover:text-foreground"
        >
          <Plus className="h-3 w-3" /> Buscar
        </button>
      </div>
      {items.length > 0 && (
        <div className={`mt-2 space-y-2 ${compact ? "" : ""}`}>
          {items.map((j) => (
            <div
              key={j.link}
              className="group relative rounded-sm border-l-2 border-accent/60 bg-accent/[0.04] py-2 pl-3 pr-8"
            >
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-foreground/50">
                {j.court && <span className="rounded-sm bg-accent/15 px-1.5 py-0.5 text-accent">{j.court}</span>}
                {j.date && <span>{j.date}</span>}
                <a
                  href={j.link}
                  target="_blank"
                  rel="noreferrer"
                  className="ml-auto inline-flex items-center gap-1 hover:text-foreground"
                >
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <p className={`mt-1 ${compact ? "text-[11px]" : "text-[12px]"} font-medium leading-relaxed text-foreground`}>
                {j.title}
              </p>
              {j.snippet && (
                <p className="mt-0.5 text-[11px] leading-relaxed text-foreground/60 line-clamp-2">
                  {j.snippet}
                </p>
              )}
              <button
                type="button"
                onClick={() => onRemove(j.link)}
                className="absolute right-1 top-1 rounded-sm p-1 text-foreground/30 opacity-0 transition group-hover:opacity-100 hover:bg-destructive/10 hover:text-destructive"
                aria-label="Remover"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
