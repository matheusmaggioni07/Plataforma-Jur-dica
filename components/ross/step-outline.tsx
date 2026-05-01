"use client"

import { useMemo, useState } from "react"
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Info,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react"

/**
 * Origem da jurisprudência. Aceita os códigos canônicos (`datajud`,
 * `jusbrasil`, `tribunal-oficial`) e também os formatos livres devolvidos
 * pelo backend (ex.: `serp:tjsp`, `serp:stj`) — o helper de UI mapeia
 * tudo para uma badge consistente.
 */
export type JurisHitSource = string

export interface JurisHit {
  court?: string | null
  title: string
  snippet?: string
  link: string
  date?: string | null
  source?: JurisHitSource
  /** Número CNJ do processo, quando aplicável (DataJud). */
  numeroProcesso?: string
}

export interface OutlineSubtopic {
  id: string
  number: string
  title: string
  strategy: string
  /** Texto forense pronto para edição (prévia de conteúdo). */
  content: string
  jurisprudence: JurisHit[]
}

export interface OutlineTopic {
  id: string
  number: string
  title: string
  strategy: string
  /** Texto forense pronto para edição (prévia de conteúdo). */
  content: string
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

/**
 * Snapshot de edição. Quando o advogado clica "Editar" guardamos os valores
 * originais para o "Cancelar" funcionar mesmo após várias keystrokes.
 */
type EditDraft = {
  title: string
  content: string
  strategy: string
}

export function StepOutline({
  pecaLabel,
  topics,
  onChange,
  searchJurisprudence,
  onBack,
  onGenerate,
}: Props) {
  // Por padrão, todos os tópicos abrem expandidos para o advogado já ver a
  // prévia formatada — igual ao JurídicoAI.
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  // Modo edição (por tópico ou subtópico). Quando ativo, mostra inputs;
  // quando inativo, mostra prévia formatada pronta para leitura.
  const [editingTopic, setEditingTopic] = useState<Record<string, EditDraft>>(
    {},
  )
  const [editingSub, setEditingSub] = useState<
    Record<string, EditDraft>
  >({})

  const [searching, setSearching] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [searchTarget, setSearchTarget] = useState<{
    topicId: string
    subId?: string
  } | null>(null)
  const [searchResults, setSearchResults] = useState<JurisHit[]>([])

  function toggle(id: string) {
    setCollapsed((p) => ({ ...p, [id]: !p[id] }))
  }

  function moveTopic(idx: number, dir: -1 | 1) {
    const next = [...topics]
    const target = idx + dir
    if (target < 0 || target >= next.length) return
    const [t] = next.splice(idx, 1)
    next.splice(target, 0, t)
    onChange(renumber(next))
  }

  function moveSub(topicId: string, subIdx: number, dir: -1 | 1) {
    const t = topics.find((x) => x.id === topicId)
    if (!t) return
    const next = [...t.subtopics]
    const target = subIdx + dir
    if (target < 0 || target >= next.length) return
    const [s] = next.splice(subIdx, 1)
    next.splice(target, 0, s)
    onChange(
      renumber(
        topics.map((x) => (x.id !== topicId ? x : { ...x, subtopics: next })),
      ),
    )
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
      content: "",
      jurisprudence: [],
      subtopics: [],
    }
    onChange(renumber([...topics, next]))
    // já abre em modo edição para o advogado preencher
    setEditingTopic((p) => ({
      ...p,
      [next.id]: {
        title: next.title,
        content: next.content,
        strategy: next.strategy,
      },
    }))
  }

  function addSubtopic(topicId: string) {
    const t = topics.find((x) => x.id === topicId)
    if (!t) return
    const sub: OutlineSubtopic = {
      id: uid(),
      number: `${t.number}.${t.subtopics.length + 1}`,
      title: "NOVO SUBTÓPICO",
      strategy: "",
      content: "",
      jurisprudence: [],
    }
    onChange(
      renumber(
        topics.map((x) =>
          x.id !== topicId ? x : { ...x, subtopics: [...x.subtopics, sub] },
        ),
      ),
    )
    setEditingSub((p) => ({
      ...p,
      [sub.id]: {
        title: sub.title,
        content: sub.content,
        strategy: sub.strategy,
      },
    }))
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
    setEditingSub((p) => {
      const { [subId]: _, ...rest } = p
      return rest
    })
  }

  function updateTopic(id: string, patch: Partial<OutlineTopic>) {
    onChange(topics.map((t) => (t.id !== id ? t : { ...t, ...patch })))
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

  // ============================== EDIÇÃO =================================
  function startEditTopic(t: OutlineTopic) {
    setEditingTopic((p) => ({
      ...p,
      [t.id]: { title: t.title, content: t.content, strategy: t.strategy },
    }))
  }

  function cancelEditTopic(id: string) {
    setEditingTopic((p) => {
      const { [id]: _, ...rest } = p
      return rest
    })
  }

  function saveEditTopic(id: string) {
    const draft = editingTopic[id]
    if (!draft) return
    updateTopic(id, {
      title: draft.title.toUpperCase().trim() || "TÓPICO",
      content: draft.content,
      strategy: draft.strategy,
    })
    cancelEditTopic(id)
  }

  function patchTopicDraft(id: string, patch: Partial<EditDraft>) {
    setEditingTopic((p) => ({
      ...p,
      [id]: { ...(p[id] ?? { title: "", content: "", strategy: "" }), ...patch },
    }))
  }

  function startEditSub(s: OutlineSubtopic) {
    setEditingSub((p) => ({
      ...p,
      [s.id]: { title: s.title, content: s.content, strategy: s.strategy },
    }))
  }

  function cancelEditSub(subId: string) {
    setEditingSub((p) => {
      const { [subId]: _, ...rest } = p
      return rest
    })
  }

  function saveEditSub(topicId: string, subId: string) {
    const draft = editingSub[subId]
    if (!draft) return
    updateSubtopic(topicId, subId, {
      title: draft.title.toUpperCase().trim() || "SUBTÓPICO",
      content: draft.content,
      strategy: draft.strategy,
    })
    cancelEditSub(subId)
  }

  function patchSubDraft(subId: string, patch: Partial<EditDraft>) {
    setEditingSub((p) => ({
      ...p,
      [subId]: {
        ...(p[subId] ?? { title: "", content: "", strategy: "" }),
        ...patch,
      },
    }))
  }

  // ============================ JURISPRUDÊNCIA ===========================
  function removeJurisprudence(
    topicId: string,
    subId: string | undefined,
    link: string,
  ) {
    if (!subId) {
      updateTopic(topicId, {
        jurisprudence: (
          topics.find((t) => t.id === topicId)?.jurisprudence ?? []
        ).filter((j) => j.link !== link),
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

  function openSearch(topicId: string, subId?: string) {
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
    // Hits "portal-oficial" são atalhos para a busca pública do tribunal
    // (não ementas indexadas). Em vez de anexá-los ao tópico, abrimos o
    // link em nova aba para o advogado pesquisar manualmente em fonte
    // oficial e depois colar a ementa encontrada.
    if (hit.source === "portal-oficial") {
      if (typeof window !== "undefined") {
        window.open(hit.link, "_blank", "noopener,noreferrer")
      }
      return
    }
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

  // ============================ RENDER ===================================
  return (
    <div className="space-y-8 pb-24">
      {/* CABEÇALHO CENTRALIZADO no estilo da prévia do JurídicoAI */}
      <header className="space-y-3 text-center">
        <p className="text-[10px] uppercase tracking-[0.3em] text-foreground/40">
          / 04 — estrutura editável
        </p>
        <h2 className="font-serif text-4xl text-foreground">
          Prévia de conteúdo
        </h2>
        <p className="text-sm uppercase tracking-[0.25em] text-foreground/55">
          {pecaLabel}
        </p>
      </header>

      {/* Banner informativo */}
      <div className="mx-auto flex max-w-3xl items-start gap-3 rounded-md border border-accent/30 bg-accent/[0.06] px-5 py-3.5">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
        <p className="text-[13px] leading-relaxed text-foreground/75">
          Sugiro a seguinte organização de tópicos para a construção do
          documento final. Revise a ordem, edite caso considere necessário e
          gerencie a jurisprudência.{" "}
          <span className="font-semibold text-foreground">
            Suas alterações serão levadas verbatim para a peça final.
          </span>
        </p>
      </div>

      {/* TÓPICOS */}
      <div className="mx-auto max-w-3xl space-y-4">
        {topics.map((t, idx) => {
          const isCollapsed = collapsed[t.id] ?? false
          const draft = editingTopic[t.id]
          const isEditing = !!draft
          return (
            <article
              key={t.id}
              className="overflow-hidden rounded-md border border-foreground/15 bg-background/60 shadow-sm transition hover:border-foreground/25"
            >
              {/* HEADER do card: número circular + título em CAPS + ações */}
              <header className="flex items-start gap-3 px-5 py-4">
                <button
                  type="button"
                  onClick={() => toggle(t.id)}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-foreground/20 bg-foreground/[0.04] font-mono text-[12px] tabular-nums text-foreground/70 transition hover:bg-foreground/[0.08]"
                  aria-label={isCollapsed ? "Expandir" : "Recolher"}
                  title={isCollapsed ? "Expandir" : "Recolher"}
                >
                  {idx + 1}
                </button>

                <div className="min-w-0 flex-1 pt-0.5">
                  {isEditing ? (
                    <input
                      autoFocus
                      value={draft.title}
                      onChange={(e) =>
                        patchTopicDraft(t.id, {
                          title: e.target.value.toUpperCase(),
                        })
                      }
                      placeholder="TÍTULO DO TÓPICO"
                      className="w-full rounded-sm border border-foreground/25 bg-background px-2.5 py-1.5 font-serif text-[15px] uppercase tracking-wide text-foreground outline-none transition focus:border-accent"
                    />
                  ) : (
                    <h3 className="font-serif text-[15px] font-semibold uppercase tracking-wide text-foreground">
                      {t.title}
                    </h3>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {!isEditing && (
                    <span className="rounded-sm border border-accent/30 bg-accent/10 px-2 py-1 text-[9px] uppercase tracking-[0.22em] text-accent">
                      Prévia de conteúdo
                    </span>
                  )}
                  {!isEditing && (
                    <button
                      type="button"
                      onClick={() => startEditTopic(t)}
                      className="rounded-sm border border-foreground/15 bg-foreground/[0.03] p-1.5 text-foreground/65 transition hover:border-foreground/30 hover:bg-foreground/[0.08] hover:text-foreground"
                      aria-label="Editar tópico"
                      title="Editar"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => toggle(t.id)}
                    className="rounded-sm p-1.5 text-foreground/50 transition hover:bg-foreground/[0.06] hover:text-foreground"
                    aria-label={isCollapsed ? "Expandir" : "Recolher"}
                  >
                    {isCollapsed ? (
                      <ChevronRight className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </header>

              {!isCollapsed && (
                <div className="space-y-5 border-t border-foreground/10 px-5 pb-5 pt-5">
                  {isEditing ? (
                    /* MODO EDIÇÃO ----------------------------------------- */
                    <div className="space-y-4">
                      <div>
                        <label className="text-[10px] uppercase tracking-[0.25em] text-foreground/55">
                          Conteúdo do tópico
                        </label>
                        <textarea
                          value={draft.content}
                          onChange={(e) =>
                            patchTopicDraft(t.id, { content: e.target.value })
                          }
                          rows={Math.min(
                            22,
                            Math.max(8, draft.content.split("\n").length + 1),
                          )}
                          className="mt-1.5 w-full resize-y rounded-sm border border-foreground/20 bg-background p-3.5 font-serif text-[14px] leading-7 text-foreground outline-none transition focus:border-accent"
                          placeholder="Texto forense desta seção..."
                        />
                        <p className="mt-1.5 text-[10px] uppercase tracking-[0.2em] text-foreground/40">
                          {draft.content.length.toLocaleString("pt-BR")}{" "}
                          caracteres — entrarão verbatim na peça final
                        </p>
                      </div>

                      <div>
                        <label className="text-[10px] uppercase tracking-[0.25em] text-foreground/55">
                          Estratégia para a IA{" "}
                          <span className="text-foreground/35">(opcional)</span>
                        </label>
                        <textarea
                          value={draft.strategy}
                          onChange={(e) =>
                            patchTopicDraft(t.id, { strategy: e.target.value })
                          }
                          rows={3}
                          className="mt-1.5 w-full resize-none rounded-sm border border-foreground/15 bg-foreground/[0.02] px-3 py-2 font-mono text-[11px] leading-relaxed text-foreground/85 outline-none transition placeholder:text-foreground/30 focus:border-foreground/35"
                          placeholder="Direcione a IA: o que provar/argumentar nesta seção..."
                        />
                        <p className="mt-1 text-[10px] tracking-wide text-foreground/40">
                          Lembrete: escreva a estratégia do tópico para
                          direcionar a IA.
                        </p>
                      </div>

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => cancelEditTopic(t.id)}
                          className="rounded-sm border border-foreground/15 bg-foreground/[0.02] px-4 py-1.5 text-[11px] uppercase tracking-[0.25em] text-foreground/65 transition hover:bg-foreground/[0.06] hover:text-foreground"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => saveEditTopic(t.id)}
                          className="inline-flex items-center gap-1.5 rounded-sm bg-accent px-4 py-1.5 text-[11px] uppercase tracking-[0.25em] text-accent-foreground transition hover:bg-accent/90"
                        >
                          <Check className="h-3 w-3" /> Salvar
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* MODO PRÉVIA ----------------------------------------- */
                    <ForensicPreview text={t.content} />
                  )}

                  {/* Jurisprudência do tópico (sempre visível) */}
                  <JurisBlock
                    label="Jurisprudência de apoio ao tópico"
                    items={t.jurisprudence}
                    onAdd={() => openSearch(t.id)}
                    onRemove={(link) =>
                      removeJurisprudence(t.id, undefined, link)
                    }
                  />

                  {/* SUBTÓPICOS ------------------------------------------- */}
                  {t.subtopics.length > 0 && (
                    <div className="space-y-3">
                      {t.subtopics.map((s, sIdx) => {
                        const sDraft = editingSub[s.id]
                        const sEditing = !!sDraft
                        return (
                          <div
                            key={s.id}
                            className="rounded-md border border-foreground/12 bg-foreground/[0.015]"
                          >
                            <header className="flex items-start gap-3 px-4 py-3">
                              <span className="mt-0.5 inline-flex shrink-0 items-center rounded-sm border border-foreground/15 bg-background px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-foreground/70">
                                {s.number}
                              </span>
                              <div className="min-w-0 flex-1 pt-0.5">
                                {sEditing ? (
                                  <input
                                    autoFocus
                                    value={sDraft.title}
                                    onChange={(e) =>
                                      patchSubDraft(s.id, {
                                        title: e.target.value.toUpperCase(),
                                      })
                                    }
                                    className="w-full rounded-sm border border-foreground/25 bg-background px-2 py-1 font-serif text-[13px] uppercase tracking-wide text-foreground outline-none focus:border-accent"
                                  />
                                ) : (
                                  <h4 className="font-serif text-[13px] font-semibold uppercase tracking-wide text-foreground">
                                    {s.title}
                                  </h4>
                                )}
                              </div>
                              <div className="flex shrink-0 items-center gap-1">
                                {!sEditing && (
                                  <button
                                    type="button"
                                    onClick={() => startEditSub(s)}
                                    className="rounded-sm border border-foreground/15 bg-foreground/[0.03] p-1 text-foreground/60 transition hover:border-foreground/30 hover:text-foreground"
                                    aria-label="Editar subtópico"
                                    title="Editar"
                                  >
                                    <Pencil className="h-3 w-3" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => moveSub(t.id, sIdx, -1)}
                                  disabled={sIdx === 0}
                                  className="rounded-sm p-1 text-foreground/45 transition hover:bg-foreground/[0.06] hover:text-foreground disabled:opacity-30"
                                  aria-label="Subir"
                                >
                                  <ArrowUp className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveSub(t.id, sIdx, 1)}
                                  disabled={sIdx === t.subtopics.length - 1}
                                  className="rounded-sm p-1 text-foreground/45 transition hover:bg-foreground/[0.06] hover:text-foreground disabled:opacity-30"
                                  aria-label="Descer"
                                >
                                  <ArrowDown className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeSubtopic(t.id, s.id)}
                                  className="rounded-sm p-1 text-foreground/45 transition hover:bg-destructive/10 hover:text-destructive"
                                  aria-label="Excluir subtópico"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </header>

                            <div className="space-y-3 border-t border-foreground/10 px-4 pb-4 pt-3">
                              {sEditing ? (
                                <div className="space-y-3">
                                  <textarea
                                    value={sDraft.content}
                                    onChange={(e) =>
                                      patchSubDraft(s.id, {
                                        content: e.target.value,
                                      })
                                    }
                                    rows={Math.min(
                                      14,
                                      Math.max(
                                        5,
                                        sDraft.content.split("\n").length + 1,
                                      ),
                                    )}
                                    className="w-full resize-y rounded-sm border border-foreground/20 bg-background p-3 font-serif text-[13px] leading-7 text-foreground outline-none transition focus:border-accent"
                                    placeholder="Texto forense deste subtópico..."
                                  />
                                  <textarea
                                    value={sDraft.strategy}
                                    onChange={(e) =>
                                      patchSubDraft(s.id, {
                                        strategy: e.target.value,
                                      })
                                    }
                                    rows={2}
                                    className="w-full resize-none rounded-sm border border-foreground/15 bg-foreground/[0.02] px-3 py-2 font-mono text-[11px] leading-relaxed text-foreground/85 outline-none focus:border-foreground/35"
                                    placeholder="Estratégia da IA (opcional)..."
                                  />
                                  <div className="flex items-center justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => cancelEditSub(s.id)}
                                      className="rounded-sm border border-foreground/15 bg-foreground/[0.02] px-3 py-1 text-[10px] uppercase tracking-[0.25em] text-foreground/65 transition hover:bg-foreground/[0.06] hover:text-foreground"
                                    >
                                      Cancelar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => saveEditSub(t.id, s.id)}
                                      className="inline-flex items-center gap-1.5 rounded-sm bg-accent px-3 py-1 text-[10px] uppercase tracking-[0.25em] text-accent-foreground transition hover:bg-accent/90"
                                    >
                                      <Check className="h-3 w-3" /> Salvar
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <ForensicPreview compact text={s.content} />
                              )}

                              <JurisBlock
                                compact
                                label="Jurisprudência de apoio ao tópico"
                                items={s.jurisprudence}
                                onAdd={() => openSearch(t.id, s.id)}
                                onRemove={(link) =>
                                  removeJurisprudence(t.id, s.id, link)
                                }
                              />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {/* Adicionar subtópico (dashed) */}
                  <button
                    type="button"
                    onClick={() => addSubtopic(t.id)}
                    className="inline-flex items-center gap-2 rounded-sm border border-dashed border-foreground/20 bg-transparent px-3 py-1.5 text-[10px] uppercase tracking-[0.25em] text-foreground/60 transition hover:border-accent/50 hover:text-foreground"
                  >
                    <Plus className="h-3 w-3" /> Adicionar subtópico
                  </button>

                  {/* Footer do card: setas + lixeira */}
                  <div className="flex items-center justify-end gap-1 border-t border-foreground/10 pt-3">
                    <button
                      type="button"
                      onClick={() => removeTopic(t.id)}
                      className="rounded-sm p-1.5 text-destructive/80 transition hover:bg-destructive/10 hover:text-destructive"
                      aria-label="Excluir tópico"
                      title="Excluir tópico"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <span className="mx-1 h-4 w-px bg-foreground/10" />
                    <button
                      type="button"
                      onClick={() => moveTopic(idx, -1)}
                      disabled={idx === 0}
                      className="rounded-sm p-1.5 text-foreground/55 transition hover:bg-foreground/[0.06] hover:text-foreground disabled:opacity-30"
                      aria-label="Mover para cima"
                      title="Mover para cima"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveTopic(idx, 1)}
                      disabled={idx === topics.length - 1}
                      className="rounded-sm p-1.5 text-foreground/55 transition hover:bg-foreground/[0.06] hover:text-foreground disabled:opacity-30"
                      aria-label="Mover para baixo"
                      title="Mover para baixo"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </article>
          )
        })}

        {/* Adicionar tópico (dashed grande) */}
        <button
          type="button"
          onClick={addTopic}
          className="flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-foreground/20 bg-transparent px-4 py-6 text-[11px] uppercase tracking-[0.3em] text-foreground/55 transition hover:border-accent/50 hover:bg-foreground/[0.02] hover:text-foreground"
        >
          <Plus className="h-4 w-4" /> Adicionar tópico
        </button>
      </div>

      {/* AÇÕES — voltar à esquerda + Gerar peça flutuante */}
      <div className="mx-auto flex max-w-3xl items-center justify-between border-t border-foreground/10 pt-6">
        <button
          type="button"
          onClick={onBack}
          className="text-[11px] uppercase tracking-[0.3em] text-foreground/50 transition hover:text-foreground"
        >
          ← Voltar
        </button>
      </div>

      {/* GERAR PEÇA — botão flutuante igual JurídicoAI */}
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-30 flex justify-center px-4">
        <button
          type="button"
          onClick={onGenerate}
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 font-mono text-[11px] uppercase tracking-[0.3em] text-accent-foreground shadow-xl shadow-accent/20 transition hover:bg-accent/90"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Gerar peça
        </button>
      </div>

      {/* DIALOG de busca de jurisprudência */}
      {searchTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/85 p-4 backdrop-blur-sm"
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
                  Apenas fontes oficiais · DataJud · JusBrasil · Tribunais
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
                {searching ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Sparkles className="h-3 w-3" />
                )}
                Buscar
              </button>
            </div>

            <div className="mt-4 max-h-[50vh] space-y-2 overflow-y-auto pr-2">
              {searchResults.length === 0 && !searching && (
                <p className="py-8 text-center text-xs text-foreground/40">
                  Digite uma tese e clique em buscar. Resultados vêm dos
                  repositórios oficiais.
                </p>
              )}
              {searchResults.map((h, i) => {
                const meta = describeJurisSource(h.source)
                return (
                  <div
                    key={`${h.link}-${i}`}
                    className="rounded-sm border border-foreground/10 bg-foreground/[0.02] p-3"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] uppercase tracking-[0.2em] text-foreground/50">
                      {h.court && (
                        <span className="rounded-sm bg-accent/10 px-2 py-0.5 text-accent">
                          {h.court}
                        </span>
                      )}
                      <span
                        title={meta.tooltip}
                        className={`rounded-sm border px-1.5 py-0.5 text-[9px] tracking-[0.22em] ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                      {h.date && <span>{h.date}</span>}
                      {h.numeroProcesso && (
                        <span className="font-mono text-[9px] normal-case tracking-normal text-foreground/55">
                          {h.numeroProcesso}
                        </span>
                      )}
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
                      <p className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-foreground/60">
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
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Renderiza o `content` formatado como peça jurídica — parágrafos serif
 * justificados, com detecção heurística de blocos centralizados (linhas
 * curtas em CAPS são interpretadas como títulos da ação) e citações em
 * bloco (linhas começando com `>` viram blockquote indentado).
 *
 * Mantém o texto pronto para leitura sem campos de input. Para editar,
 * o advogado clica no botão "lápis" no header do tópico.
 */
function ForensicPreview({
  text,
  compact,
}: {
  text: string
  compact?: boolean
}) {
  const blocks = useMemo(() => parseForensicBlocks(text), [text])

  if (!text.trim()) {
    return (
      <p className="rounded-sm border border-dashed border-foreground/15 bg-foreground/[0.02] px-4 py-6 text-center text-[12px] uppercase tracking-[0.25em] text-foreground/40">
        Sem conteúdo. Clique no lápis para escrever.
      </p>
    )
  }

  const baseSize = compact ? "text-[13px] leading-7" : "text-[14px] leading-8"

  return (
    <div className={`space-y-3 font-serif text-foreground ${baseSize}`}>
      {blocks.map((b, i) => {
        if (b.kind === "title") {
          return (
            <p
              key={i}
              className="text-center text-[15px] font-bold uppercase tracking-wide text-foreground"
            >
              {b.text}
            </p>
          )
        }
        if (b.kind === "quote") {
          return (
            <blockquote
              key={i}
              className="border-l-2 border-accent/50 bg-accent/[0.04] py-2 pl-4 pr-2 italic text-foreground/85"
            >
              {b.text}
            </blockquote>
          )
        }
        return (
          <p key={i} className="text-justify hyphens-auto">
            {b.text}
          </p>
        )
      })}
    </div>
  )
}

type ForensicBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "title"; text: string }
  | { kind: "quote"; text: string }

/**
 * Heurística leve: separa o conteúdo por parágrafos (linhas em branco),
 * marca como `title` qualquer linha curta totalmente em CAPS (provável
 * título da ação ou capítulo) e como `quote` qualquer parágrafo iniciado
 * por `>`. O resto vira parágrafo justificado normal.
 */
function parseForensicBlocks(raw: string): ForensicBlock[] {
  const out: ForensicBlock[] = []
  const paragraphs = raw
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)

  for (const p of paragraphs) {
    const noStar = p.replace(/^\*\*([^]*?)\*\*$/, "$1").trim()
    if (/^>\s+/.test(p)) {
      out.push({ kind: "quote", text: p.replace(/^>\s+/, "").trim() })
      continue
    }
    // título: linha única, curta, totalmente em maiúsculas
    if (
      !p.includes("\n") &&
      noStar.length <= 200 &&
      noStar === noStar.toUpperCase() &&
      /[A-ZÁÂÃÀÉÊÍÓÔÕÚÇ]/.test(noStar)
    ) {
      out.push({ kind: "title", text: noStar })
      continue
    }
    out.push({ kind: "paragraph", text: p })
  }
  return out
}

/**
 * Mapeia o `source` do JurisHit para metadados visuais:
 *  - DataJud → badge verde "CNJ · OFICIAL"
 *  - JusBrasil → badge accent "JUSBRASIL"
 *  - Tribunal oficial → badge neutro "TRIBUNAL · OFICIAL"
 */
function describeJurisSource(source: JurisHit["source"]): {
  label: string
  className: string
  tooltip: string
} {
  const s = (source ?? "").toLowerCase()

  if (s === "datajud") {
    return {
      label: "CNJ · OFICIAL",
      className:
        "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
      tooltip:
        "Fonte: API pública DataJud do Conselho Nacional de Justiça. Processo verificável no portal de consulta processual unificada.",
    }
  }
  if (s === "stf-oficial") {
    return {
      label: "STF · OFICIAL",
      className:
        "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
      tooltip:
        "Acórdão indexado pelo portal oficial de jurisprudência do Supremo Tribunal Federal.",
    }
  }
  if (s === "stj-oficial") {
    return {
      label: "STJ · OFICIAL",
      className:
        "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
      tooltip:
        "Acórdão recuperado do Sistema Consultivo (SCON) — base oficial do Superior Tribunal de Justiça.",
    }
  }
  if (s === "tst-oficial") {
    return {
      label: "TST · OFICIAL",
      className:
        "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
      tooltip:
        "Acórdão indexado no portal oficial de jurisprudência do Tribunal Superior do Trabalho.",
    }
  }
  if (s === "lexml-oficial") {
    return {
      label: "LEXML · SENADO",
      className:
        "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
      tooltip:
        "Acórdão indexado no portal LexML do Senado Federal — meta-portal oficial que agrega jurisprudência de todos os tribunais brasileiros.",
    }
  }
  if (s === "portal-oficial") {
    return {
      label: "PORTAL OFICIAL",
      className:
        "border-foreground/30 bg-foreground/[0.06] text-foreground/75",
      tooltip:
        "Atalho para a página de busca pública oficial do tribunal já preenchida com os termos. Use para verificar manualmente.",
    }
  }
  if (s === "jusbrasil") {
    return {
      label: "JUSBRASIL",
      className: "border-accent/40 bg-accent/10 text-accent",
      tooltip:
        "Ementa indexada no JusBrasil com link para o acórdão original publicado pelo tribunal.",
    }
  }
  if (s.startsWith("serp:") || s === "tribunal-oficial") {
    const tribunal = s.startsWith("serp:") ? s.slice(5).toUpperCase() : null
    // Os sub-sources "serp:ddg"/"serp:bing" são buscas globais sem
    // filtro de tribunal — não confundimos com OFICIAL.
    if (tribunal === "DDG" || tribunal === "BING" || tribunal === "FREE") {
      return {
        label: "WEB · INDEXADO",
        className:
          "border-foreground/20 bg-foreground/[0.04] text-foreground/70",
        tooltip:
          "Trecho de ementa indexado em portal jurídico (Conjur, Migalhas, JusBrasil, .jus.br) via busca aberta.",
      }
    }
    return {
      label: tribunal ? `${tribunal} · OFICIAL` : "PORTAL OFICIAL",
      className:
        "border-foreground/30 bg-foreground/[0.06] text-foreground/75",
      tooltip:
        "Resultado proveniente do portal oficial do tribunal selecionado (busca site:dominio.jus.br).",
    }
  }
  return {
    label: "FONTE",
    className: "border-foreground/20 bg-foreground/[0.04] text-foreground/70",
    tooltip: "Origem da jurisprudência.",
  }
}

/**
 * Bloco de jurisprudências do tópico ou subtópico. Apresenta cada hit
 * como card com fundo verde claro (igual JurídicoAI), badge da fonte
 * oficial, número CNJ quando disponível e link clicável para o acórdão.
 */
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
  const hasItems = items.length > 0

  return (
    <div className="space-y-2">
      {/* Separador horizontal com label centralizado */}
      <div className="flex items-center gap-3">
        <div className="h-px flex-1 bg-foreground/10" />
        <p className="text-[10px] uppercase tracking-[0.28em] text-foreground/50">
          {label}
        </p>
        <div className="h-px flex-1 bg-foreground/10" />
      </div>

      {hasItems ? (
        <div className="space-y-2">
          {items.map((j) => {
            const meta = describeJurisSource(j.source)
            return (
              <div
                key={j.link}
                className="group relative rounded-md border border-emerald-600/20 bg-emerald-500/[0.06] p-3.5 dark:border-emerald-400/25 dark:bg-emerald-400/[0.05]"
              >
                {/* Cabeçalho com badges */}
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] uppercase tracking-[0.22em]">
                  <Check className="h-3.5 w-3.5 rounded-sm bg-emerald-600/20 p-0.5 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300" />
                  {j.court && (
                    <span className="rounded-sm border border-accent/35 bg-accent/15 px-1.5 py-0.5 text-accent">
                      {j.court}
                    </span>
                  )}
                  <span
                    title={meta.tooltip}
                    className={`rounded-sm border px-1.5 py-0.5 text-[9px] tracking-[0.22em] ${meta.className}`}
                  >
                    {meta.label}
                  </span>
                  {j.date && (
                    <span className="text-foreground/55">{j.date}</span>
                  )}
                  {j.numeroProcesso && (
                    <span
                      className="font-mono text-[9px] normal-case tracking-normal text-foreground/60"
                      title="Número CNJ do processo"
                    >
                      {j.numeroProcesso}
                    </span>
                  )}
                  <a
                    href={j.link}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-auto inline-flex items-center gap-1 rounded-sm border border-foreground/15 bg-background/70 px-1.5 py-0.5 text-foreground/70 transition hover:border-foreground/30 hover:text-foreground"
                    title="Abrir fonte oficial em nova aba"
                  >
                    <ExternalLink className="h-3 w-3" />
                    <span className="text-[9px] tracking-[0.22em]">
                      Abrir fonte
                    </span>
                  </a>
                </div>

                {/* Ementa */}
                <p
                  className={`mt-2 ${
                    compact ? "text-[11px]" : "text-[12px]"
                  } font-medium leading-relaxed text-foreground/90`}
                >
                  {j.title}
                </p>
                {j.snippet && (
                  <p className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-foreground/65">
                    {j.snippet}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => onRemove(j.link)}
                  className="absolute right-1.5 top-1.5 rounded-sm p-1 text-foreground/30 opacity-0 transition group-hover:opacity-100 hover:bg-destructive/10 hover:text-destructive"
                  aria-label="Remover jurisprudência"
                  title="Remover"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )
          })}

          {/* Adicionar mais */}
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex w-full items-center justify-center gap-2 rounded-sm border border-dashed border-emerald-600/30 bg-emerald-500/[0.03] px-3 py-2 text-[10px] uppercase tracking-[0.25em] text-emerald-700/85 transition hover:border-emerald-600/50 hover:bg-emerald-500/[0.06] dark:border-emerald-400/30 dark:text-emerald-300/85 dark:hover:border-emerald-400/50"
          >
            <Plus className="h-3 w-3" /> Buscar mais jurisprudência
          </button>
        </div>
      ) : (
        /* Estado vazio: input-like clicável */
        <button
          type="button"
          onClick={onAdd}
          className="flex w-full items-center gap-2 rounded-md border border-dashed border-foreground/15 bg-foreground/[0.02] px-4 py-3 text-left text-[11px] tracking-wide text-foreground/55 transition hover:border-accent/40 hover:bg-foreground/[0.04] hover:text-foreground"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>
            <span className="opacity-65">(Opcional)</span> Clique aqui para
            buscar jurisprudência para este tópico
          </span>
        </button>
      )}
    </div>
  )
}
