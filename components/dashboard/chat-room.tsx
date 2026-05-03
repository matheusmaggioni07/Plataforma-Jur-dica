"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
} from "react"
import { useChat } from "@ai-sdk/react"
import { DefaultChatTransport, type UIMessage } from "ai"
import { toast } from "sonner"
import {
  ArrowUp,
  AtSign,
  Check,
  ChevronDown,
  FileText,
  Library,
  Loader2,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  Sparkles,
  Square,
  Table2,
  User,
  Wand2,
  X,
} from "lucide-react"

/**
 * ChatRoom — Conselho IA
 * ---------------------------------------------------------------
 * Empty state inspirado em harvey.ai: canvas branco arejado,
 * wordmark serif "Conselho", pills de ações rápidas, prompt grande
 * com chips de integrações brasileiras e a faixa dos 5 passos
 * (01 Planeja · 02 Pesquisa · 03 Executa · 04 Entrega · 05 Revisa).
 *
 * TUDO funcional:
 *   - Dropdown "Cliente / Caso"  → seleção de caso ativo (mock list).
 *   - Dropdown "Prompts"         → templates jurídicos brasileiros.
 *   - Pills "Redigir peça" / "Tabela de revisão" → submetem prompt.
 *   - Botão "Arquivos"           → upload via /api/extract-text.
 *   - Botão "Fontes"             → toggles sincronizados aos chips.
 *   - Botão "Mencionar"          → insere "@" no input.
 *   - Botão "Aprimorar"          → /api/refine reescreve o input.
 *   - Botão "Ditar"              → Web Speech API (pt-BR).
 *   - Chips de integração        → toggle on/off, viram contexto.
 *   - Recentes                   → click submete o tema como prompt.
 *   - Stream                     → /api/chat com fallback de modelos
 *                                  free do OpenRouter (lib/ai).
 *   - Stop / Nova conversa       → controles do useChat.
 */

// ============================================================
// Configuração
// ============================================================

interface QuickAction {
  label: string
  icon: ComponentType<{ className?: string }>
  prompt: string
}

const QUICK_ACTIONS: QuickAction[] = [
  {
    label: "Redigir peça",
    icon: FileText,
    prompt:
      "Preciso redigir uma peça processual. Pergunte os detalhes do caso (parte, comarca, tese central, fundamento legal) e em seguida elabore a minuta em padrão pericial.",
  },
  {
    label: "Tabela de revisão",
    icon: Table2,
    prompt:
      "Monte uma tabela de revisão com os pontos críticos a verificar antes do protocolo. Considere prazos, requisitos de admissibilidade, súmulas aplicáveis e riscos processuais.",
  },
]

interface CaseEntry {
  id: string
  title: string
  meta: string
}

const CASES: CaseEntry[] = [
  {
    id: "resp-1987654",
    title: "REsp 1.987.654/SP — Revisão de juros",
    meta: "Cível · STJ · Pessoa física",
  },
  {
    id: "trab-0034521",
    title: "RTOrd 0034521-22 — Vínculo empregatício",
    meta: "Trabalhista · 4ª VT Curitiba",
  },
  {
    id: "tut-0098712",
    title: "Tutela 0098712-09 — Possessória",
    meta: "Cível · Comarca de Niterói",
  },
  {
    id: "exec-0123456",
    title: "Execução 0123456-78 — Fraude",
    meta: "Cível · TJSP · Em fase de bens",
  },
]

interface PromptTemplate {
  label: string
  description: string
  text: string
}

const PROMPT_TEMPLATES: PromptTemplate[] = [
  {
    label: "Análise de admissibilidade — Recurso Especial",
    description: "Verifica requisitos do art. 105, III da CF/88 e Súmulas STJ.",
    text:
      "Faça uma análise de admissibilidade de Recurso Especial considerando o art. 105, III da CF/88. Verifique: prequestionamento, dissídio jurisprudencial, ofensa a lei federal, repercussão geral, súmulas aplicáveis (STJ 7, 211, 282, 356) e riscos de não conhecimento. Use formato estruturado com tópicos.",
  },
  {
    label: "Tese de revisão de juros abusivos — pessoa física",
    description: "Construção argumentativa CDC + Súmulas STJ aplicáveis.",
    text:
      "Construa uma tese de revisão de juros abusivos em contrato bancário com pessoa física. Aborde: aplicabilidade do CDC (Súmula 297 STJ), taxa média do Bacen, Súmulas 379, 472 e 539 STJ, capitalização, pacto comissório, e estrutura de pedido. Cite a fundamentação completa.",
  },
  {
    label: "Conexão e continência no novo CPC",
    description: "Distinção prática com exemplo aplicado.",
    text:
      "Explique a diferença entre conexão e continência no CPC/2015 (arts. 55 e 56), com um exemplo prático aplicado a litisconsórcio passivo facultativo. Indique quando cabe reunião dos processos (art. 55, §1º) e o tribunal competente.",
  },
  {
    label: "Pedido de tutela de urgência em ação possessória",
    description: "Articulação de probabilidade + perigo + reversibilidade.",
    text:
      "Como articular pedido de tutela de urgência em ação possessória, demonstrando probabilidade do direito (art. 300 CPC), perigo de dano e reversibilidade da medida? Inclua estrutura do pedido e fundamentos para concessão liminar.",
  },
  {
    label: "Resumo de audiência com mapa de contradições",
    description: "Análise tática a partir de transcrição de oitiva.",
    text:
      "Analise a transcrição da audiência abaixo e elabore: (1) resumo cronológico dos depoimentos; (2) mapa de contradições entre testemunhas; (3) pontos para acareação; (4) trechos aproveitáveis em alegações finais. [Cole aqui a transcrição]",
  },
]

interface IntegrationChip {
  id: string
  label: string
  dot: string
  context: string
}

const INTEGRATIONS: IntegrationChip[] = [
  {
    id: "caso",
    label: "Caso",
    dot: "bg-foreground/70",
    context: "Caso ativo selecionado",
  },
  {
    id: "datajud",
    label: "DataJud CNJ",
    dot: "bg-[#1F4FA8]",
    context: "DataJud CNJ (movimentações processuais públicas)",
  },
  {
    id: "jusbrasil",
    label: "Jusbrasil",
    dot: "bg-[#1AA265]",
    context: "Jusbrasil (jurisprudência e doutrina)",
  },
  {
    id: "diarios",
    label: "Diários Oficiais",
    dot: "bg-[#9C5A1A]",
    context: "Diários Oficiais (DJE estadual e federal)",
  },
  {
    id: "receita",
    label: "ReceitaWS",
    dot: "bg-[#0B7C3E]",
    context: "ReceitaWS (cadastro CNPJ)",
  },
  {
    id: "brasilapi",
    label: "BrasilAPI",
    dot: "bg-foreground/70",
    context: "BrasilAPI (CEP, bancos, feriados, IBGE)",
  },
]

const PIPELINE = [
  { n: "01", label: "Planeja" },
  { n: "02", label: "Pesquisa" },
  { n: "03", label: "Executa" },
  { n: "04", label: "Entrega" },
  { n: "05", label: "Revisa" },
] as const

const RECENT: { title: string; when: string }[] = [
  { title: "Análise de admissibilidade — REsp 1.987.654/SP", when: "Hoje" },
  { title: "Tese de revisão de juros abusivos — Cliente XYZ", when: "Hoje" },
  { title: "Resumo de audiência — Vara do Trabalho de Curitiba", when: "Ontem" },
  { title: "Súmulas STJ aplicáveis ao recurso especial", when: "Ontem" },
]

// ============================================================
// Helpers
// ============================================================

function getMessageText(message: UIMessage): string {
  if (!message.parts || !Array.isArray(message.parts)) return ""
  return message.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("")
}

/** Concatena os IDs ativos em um bloco de contexto que vira parte
 *  da mensagem do usuário — assim o servidor recebe sem precisar
 *  alterar a /api/chat existente. Transparente para o advogado. */
function buildContextPrefix(args: {
  activeCase: CaseEntry | null
  activeIntegrationIds: string[]
}): string {
  const parts: string[] = []
  if (args.activeCase) {
    parts.push(`Caso ativo: ${args.activeCase.title} (${args.activeCase.meta})`)
  }
  if (args.activeIntegrationIds.length > 0) {
    const labels = INTEGRATIONS.filter((i) =>
      args.activeIntegrationIds.includes(i.id),
    )
      .map((i) => i.context)
      .join("; ")
    parts.push(`Fontes habilitadas: ${labels}`)
  }
  if (parts.length === 0) return ""
  return `[Contexto da sessão] ${parts.join(" · ")}\n\n`
}

// ============================================================
// Web Speech API — tipagem mínima
// ============================================================

interface SpeechRecognitionEventLike {
  resultIndex: number
  results: ArrayLike<{
    isFinal: boolean
    0: { transcript: string }
  }>
}
interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((e: SpeechRecognitionEventLike) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

// ============================================================
// ChatRoom
// ============================================================

export function ChatRoom({ userName }: { userName: string }) {
  const [input, setInput] = useState("")
  const [activeCase, setActiveCase] = useState<CaseEntry | null>(null)
  const [activeIntegrations, setActiveIntegrations] = useState<Set<string>>(
    () => new Set(),
  )
  const [refining, setRefining] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [dictating, setDictating] = useState(false)

  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)

  const { messages, sendMessage, status, stop, setMessages, regenerate, error } =
    useChat({
      transport: new DefaultChatTransport({ api: "/api/chat" }),
    })

  const isStreaming = status === "submitted" || status === "streaming"
  const isEmpty = messages.length === 0
  const speechAvailable = useMemo(() => getSpeechRecognitionCtor() !== null, [])

  // Auto-scroll
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, status])

  // Cleanup do recognition se o componente desmontar
  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop()
      } catch {}
    }
  }, [])

  // ============================================================
  // Ações
  // ============================================================

  const submit = useCallback(
    (text: string) => {
      const value = text.trim()
      if (!value || isStreaming) return
      const prefix = buildContextPrefix({
        activeCase,
        activeIntegrationIds: Array.from(activeIntegrations),
      })
      sendMessage({ text: prefix + value })
      setInput("")
    },
    [activeCase, activeIntegrations, isStreaming, sendMessage],
  )

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    submit(input)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      submit(input)
    }
  }

  const toggleIntegration = (id: string) => {
    setActiveIntegrations((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const insertAtCursor = (snippet: string) => {
    const ta = textareaRef.current
    if (!ta) {
      setInput((v) => v + snippet)
      return
    }
    const start = ta.selectionStart ?? input.length
    const end = ta.selectionEnd ?? input.length
    const next = input.slice(0, start) + snippet + input.slice(end)
    setInput(next)
    requestAnimationFrame(() => {
      ta.focus()
      const pos = start + snippet.length
      ta.setSelectionRange(pos, pos)
    })
  }

  // ── Aprimorar ──────────────────────────────────────────────
  const handleRefine = async () => {
    const value = input.trim()
    if (!value) {
      toast.info("Escreva algo primeiro para o Conselho aprimorar.")
      return
    }
    if (refining) return
    setRefining(true)
    try {
      const res = await fetch("/api/refine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: value }),
      })
      const data = (await res.json()) as { refined?: string; error?: string }
      if (!res.ok || !data.refined) {
        toast.error(data.error ?? "Não foi possível aprimorar agora.")
        return
      }
      setInput(data.refined)
      toast.success("Prompt aprimorado.")
      requestAnimationFrame(() => textareaRef.current?.focus())
    } catch {
      toast.error("Falha de rede. Tente novamente.")
    } finally {
      setRefining(false)
    }
  }

  // ── Arquivos ───────────────────────────────────────────────
  const handleFilePick = () => fileInputRef.current?.click()

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = "" // permite re-upload do mesmo arquivo
    if (!file) return
    if (uploading) return
    setUploading(true)
    const t = toast.loading(`Lendo ${file.name}…`)
    try {
      const fd = new FormData()
      fd.append("file", file)
      const res = await fetch("/api/extract-text", { method: "POST", body: fd })
      const data = (await res.json()) as {
        name?: string
        text?: string
        error?: string
      }
      if (!res.ok || !data.text) {
        toast.error(data.error ?? "Não foi possível ler o arquivo.", { id: t })
        return
      }
      const block =
        `--- Documento anexado: ${data.name ?? file.name} ---\n` +
        data.text +
        `\n--- Fim do documento ---\n\n`
      setInput((v) => block + v)
      toast.success(`${data.name ?? file.name} anexado.`, { id: t })
      requestAnimationFrame(() => {
        const ta = textareaRef.current
        if (ta) {
          ta.focus()
          ta.setSelectionRange(0, 0)
          ta.scrollTop = 0
        }
      })
    } catch {
      toast.error("Falha de rede ao enviar o arquivo.", { id: t })
    } finally {
      setUploading(false)
    }
  }

  // ── Ditar ──────────────────────────────────────────────────
  const toggleDictation = () => {
    const Ctor = getSpeechRecognitionCtor()
    if (!Ctor) {
      toast.error(
        "Reconhecimento de voz não disponível neste navegador. Use Chrome ou Edge.",
      )
      return
    }
    if (dictating) {
      try {
        recognitionRef.current?.stop()
      } catch {}
      return
    }
    try {
      const rec = new Ctor()
      rec.lang = "pt-BR"
      rec.continuous = true
      rec.interimResults = true
      let baseline = input
      let finalAddition = ""
      rec.onresult = (e) => {
        let interim = ""
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const result = e.results[i]
          const transcript = result[0].transcript
          if (result.isFinal) finalAddition += transcript
          else interim += transcript
        }
        const sep =
          baseline && !baseline.endsWith(" ") && !baseline.endsWith("\n")
            ? " "
            : ""
        setInput(baseline + sep + finalAddition + interim)
      }
      rec.onerror = (ev) => {
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
          toast.error("Permissão de microfone negada.")
        } else if (ev.error !== "aborted" && ev.error !== "no-speech") {
          toast.error("Erro no reconhecimento de voz.")
        }
      }
      rec.onend = () => {
        // Consolida o que foi falado: a baseline avança para o que ficou.
        baseline = baseline + (finalAddition ? finalAddition : "")
        finalAddition = ""
        setDictating(false)
      }
      recognitionRef.current = rec
      rec.start()
      setDictating(true)
      toast.info("Ditando em pt-BR. Clique de novo para parar.")
    } catch {
      toast.error("Não foi possível iniciar o ditado.")
    }
  }

  // ============================================================
  // Empty state — Harvey-style canvas
  // ============================================================
  if (isEmpty) {
    return (
      <section className="flex min-h-[calc(100svh-9rem)] flex-col">
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-10 px-4 py-12 sm:gap-12 sm:py-16">
          {/* Wordmark */}
          <div className="flex flex-col items-center gap-4 text-center">
            <h1 className="font-serif text-[40px] leading-none tracking-[-0.02em] text-foreground sm:text-[52px]">
              Conselho
            </h1>
            <p className="max-w-md text-pretty text-sm leading-relaxed text-muted-foreground">
              Olá, Dr(a).{" "}
              <span className="font-serif italic text-foreground">{userName}</span>.
              Pergunte qualquer coisa — o Conselho{" "}
              <span className="text-foreground/70">
                planeja, pesquisa, executa, entrega e revisa.
              </span>
            </p>
          </div>

          {/* Pills rápidas */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {QUICK_ACTIONS.map(({ label, icon: Icon, prompt }) => (
              <button
                key={label}
                type="button"
                onClick={() => submit(prompt)}
                className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-background/70 px-4 py-2 text-[13px] text-foreground transition-colors hover:border-foreground/35 hover:bg-foreground/[0.04]"
              >
                <Icon className="h-3.5 w-3.5 text-foreground/70" />
                {label}
              </button>
            ))}
          </div>

          {/* Prompt */}
          <form onSubmit={handleSubmit} className="w-full">
            <div className="rounded-2xl border border-border/80 bg-card/80 shadow-[0_1px_0_rgba(0,0,0,0.02),0_8px_28px_-12px_rgba(0,0,0,0.08)] backdrop-blur-sm">
              {/* Header: cliente + prompts */}
              <div className="flex items-center justify-between border-b border-border/50 px-4 py-2.5">
                <CasePicker value={activeCase} onChange={setActiveCase} />
                <PromptPicker
                  onPick={(t) => {
                    setInput(t)
                    requestAnimationFrame(() => textareaRef.current?.focus())
                  }}
                />
              </div>

              {/* Textarea */}
              <div className="px-4 py-3.5">
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  rows={3}
                  placeholder="Pergunte ao Conselho. Use @ para anexar fontes…"
                  className="min-h-[64px] w-full resize-none border-0 bg-transparent text-[15px] leading-relaxed text-foreground placeholder:text-muted-foreground/70 outline-none"
                />
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between border-t border-border/50 px-3 py-2.5">
                <div className="flex items-center gap-1">
                  <FooterTool
                    icon={uploading ? Loader2 : Paperclip}
                    label="Arquivos"
                    onClick={handleFilePick}
                    disabled={uploading}
                    spinning={uploading}
                  />
                  <SourcesTool
                    activeIds={activeIntegrations}
                    onToggle={toggleIntegration}
                  />
                  <span className="mx-1 hidden h-4 w-px bg-border/80 sm:inline-block" />
                  <FooterTool
                    icon={AtSign}
                    label="Mencionar"
                    onClick={() => insertAtCursor("@")}
                    hideOnMobile
                  />
                  <FooterTool
                    icon={refining ? Loader2 : Wand2}
                    label="Aprimorar"
                    onClick={handleRefine}
                    disabled={refining}
                    spinning={refining}
                    hideOnMobile
                  />
                  {speechAvailable ? (
                    <FooterTool
                      icon={dictating ? MicOff : Mic}
                      label={dictating ? "Parar" : "Ditar"}
                      onClick={toggleDictation}
                      active={dictating}
                      hideOnMobile
                    />
                  ) : null}
                </div>
                <button
                  type="submit"
                  disabled={!input.trim() || isStreaming}
                  className="dark-button inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] disabled:opacity-50"
                >
                  Pedir ao Conselho
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Input file invisível */}
              <input
                ref={fileInputRef}
                type="file"
                accept=".docx,.txt,.md"
                className="sr-only"
                onChange={handleFileChange}
              />
            </div>

            {/* Chips de integração */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              {INTEGRATIONS.map((it) => {
                const active = activeIntegrations.has(it.id)
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => toggleIntegration(it.id)}
                    aria-pressed={active}
                    className={
                      "group inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] transition-colors " +
                      (active
                        ? "border-foreground/40 bg-foreground/[0.06] text-foreground"
                        : "border-border/70 bg-background/60 text-muted-foreground hover:border-foreground/30 hover:text-foreground")
                    }
                  >
                    <span aria-hidden className={"h-1.5 w-1.5 rounded-full " + it.dot} />
                    {it.label}
                    {active ? (
                      <Check className="h-3 w-3 text-foreground" />
                    ) : (
                      <Plus className="h-3 w-3 text-foreground/50 transition-colors group-hover:text-foreground" />
                    )}
                  </button>
                )
              })}
            </div>
          </form>
        </div>

        {/* Recentes */}
        <div className="mx-auto w-full max-w-3xl px-4 pb-10">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
              Recentes
            </p>
            <button
              type="button"
              onClick={() =>
                toast.info("Histórico completo em breve.", {
                  description:
                    "Estamos preparando a biblioteca de conversas anteriores.",
                })
              }
              className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:text-foreground"
            >
              Ver todos
            </button>
          </div>
          <ul className="overflow-hidden rounded-xl border border-border/70 divide-y divide-border/60">
            {RECENT.map((item) => (
              <li key={item.title}>
                <button
                  type="button"
                  onClick={() => submit(item.title)}
                  className="flex w-full items-center justify-between gap-4 bg-background/40 px-4 py-3 text-left transition-colors hover:bg-foreground/[0.03]"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate text-[13.5px] text-foreground">
                      {item.title}
                    </span>
                  </span>
                  <span className="shrink-0 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                    {item.when}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Pipeline */}
        <div className="mx-auto w-full max-w-3xl px-4 pb-12">
          <ol className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3 sm:gap-x-12">
            {PIPELINE.map(({ n, label }) => (
              <li key={n} className="flex items-baseline gap-2">
                <span className="font-mono text-[12px] tabular-nums text-muted-foreground/80">
                  {n}
                </span>
                <span className="text-[13px] font-medium text-foreground">
                  {label}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>
    )
  }

  // ============================================================
  // Active state — chat tradicional
  // ============================================================
  return (
    <div className="glass-card mx-auto flex h-[calc(100svh-12rem)] min-h-[560px] w-full max-w-4xl flex-col overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between border-b border-border/60 px-5 py-3">
        <div className="flex items-center gap-2">
          <span
            aria-hidden
            className={
              "h-1.5 w-1.5 rounded-full " +
              (isStreaming ? "animate-pulse bg-foreground" : "bg-foreground/70")
            }
          />
          <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            {isStreaming
              ? "Conselho IA pensando…"
              : `Sessão ativa · ${messages.length} mensagens`}
          </span>
          {activeCase ? (
            <span className="ml-2 hidden truncate rounded-full border border-border/70 bg-background/60 px-2 py-0.5 text-[10px] uppercase tracking-[0.16em] text-muted-foreground sm:inline-block">
              {activeCase.title}
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => {
            setMessages([])
            setInput("")
            toast.success("Nova conversa iniciada.")
          }}
          disabled={isStreaming}
          className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-secondary/40 px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-40"
        >
          <Plus className="h-3 w-3" /> Nova conversa
        </button>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-5">
        <ul className="flex flex-col gap-5">
          {messages.map((message) => {
            const text = getMessageText(message)
            const isUser = message.role === "user"
            return (
              <li
                key={message.id}
                className={
                  "flex gap-3 " + (isUser ? "flex-row-reverse" : "flex-row")
                }
              >
                <span
                  aria-hidden
                  className={
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border " +
                    (isUser
                      ? "border-border/80 bg-secondary/60 text-foreground"
                      : "border-foreground/25 bg-foreground/[0.06] text-foreground")
                  }
                >
                  {isUser ? (
                    <User className="h-3.5 w-3.5" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                </span>
                <div
                  className={
                    "max-w-[80%] rounded-2xl border px-4 py-3 text-sm leading-relaxed " +
                    (isUser
                      ? "border-border/80 bg-secondary/40 text-foreground"
                      : "border-border/60 bg-background/60 text-foreground")
                  }
                >
                  <p className="whitespace-pre-wrap">{text}</p>
                </div>
              </li>
            )
          })}
          {status === "submitted" ? (
            <li className="flex gap-3">
              <span
                aria-hidden
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-foreground/25 bg-foreground/[0.06] text-foreground"
              >
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <div className="rounded-2xl border border-border/60 bg-background/60 px-4 py-3 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Articulando resposta…
                </span>
              </div>
            </li>
          ) : null}
        </ul>
      </div>

      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 border-t border-foreground/15 bg-foreground/[0.04] px-5 py-3 text-xs text-foreground"
        >
          <span className="text-pretty">
            Estamos com sobrecarga momentânea. Aguarde alguns segundos e tente
            novamente.
          </span>
          <button
            type="button"
            onClick={() => regenerate()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-foreground/25 bg-foreground/[0.04] px-3 py-1 text-[11px] uppercase tracking-[0.18em] text-foreground transition-colors hover:bg-foreground/[0.08]"
          >
            Tentar novamente
          </button>
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        className="flex items-end gap-2 border-t border-border/60 bg-background/40 px-4 py-3"
      >
        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
          placeholder="Pergunte ao Conselho — tese, prazo, súmula, estratégia…"
          className="max-h-32 min-h-[40px] flex-1 resize-none rounded-md border border-border/80 bg-card/60 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-foreground/40"
        />
        {isStreaming ? (
          <button
            type="button"
            onClick={() => stop()}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-destructive/40 bg-destructive/10 text-destructive-foreground transition-colors hover:border-destructive/60"
            aria-label="Parar geração"
          >
            <Square className="h-3.5 w-3.5" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim()}
            aria-label="Enviar"
            className="dark-button inline-flex h-10 w-10 items-center justify-center rounded-md disabled:opacity-50"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
        )}
      </form>
    </div>
  )
}

// ============================================================
// Sub-componentes
// ============================================================

function FooterTool({
  icon: Icon,
  label,
  onClick,
  disabled = false,
  hideOnMobile = false,
  spinning = false,
  active = false,
}: {
  icon: ComponentType<{ className?: string }>
  label: string
  onClick?: () => void
  disabled?: boolean
  hideOnMobile?: boolean
  spinning?: boolean
  active?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={
        "inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[11.5px] transition-colors disabled:opacity-50 " +
        (hideOnMobile ? "hidden sm:inline-flex " : "") +
        (active
          ? "bg-foreground/[0.08] text-foreground"
          : "text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground")
      }
    >
      <Icon className={"h-3.5 w-3.5 " + (spinning ? "animate-spin" : "")} />
      <span>{label}</span>
    </button>
  )
}

/** Pop genérico — botão que abre um painel ancorado abaixo. */
function Pop({
  trigger,
  children,
  align = "left",
  panelClassName = "",
}: {
  trigger: (open: boolean) => React.ReactNode
  children: (close: () => void) => React.ReactNode
  align?: "left" | "right"
  panelClassName?: string
}) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const onDocClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("mousedown", onDocClick)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onDocClick)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  return (
    <div ref={wrapRef} className="relative">
      <div onClick={() => setOpen((v) => !v)}>{trigger(open)}</div>
      {open ? (
        <div
          className={
            "absolute z-30 mt-2 min-w-[260px] rounded-xl border border-border/80 bg-popover text-popover-foreground shadow-[0_10px_36px_-12px_rgba(0,0,0,0.18)] " +
            (align === "right" ? "right-0" : "left-0") +
            " " +
            panelClassName
          }
          role="dialog"
        >
          {children(() => setOpen(false))}
        </div>
      ) : null}
    </div>
  )
}

function CasePicker({
  value,
  onChange,
}: {
  value: CaseEntry | null
  onChange: (v: CaseEntry | null) => void
}) {
  return (
    <Pop
      align="left"
      panelClassName="w-[320px]"
      trigger={(open) => (
        <button
          type="button"
          className={
            "inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] transition-colors " +
            (value || open
              ? "text-foreground"
              : "text-muted-foreground hover:text-foreground")
          }
        >
          {value ? (
            <span className="max-w-[200px] truncate normal-case tracking-normal text-[12px] text-foreground">
              {value.title}
            </span>
          ) : (
            "Cliente / Caso"
          )}
          <ChevronDown className="h-3 w-3" />
        </button>
      )}
    >
      {(close) => (
        <div className="p-1.5">
          <p className="px-3 py-2 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            Selecionar caso
          </p>
          <ul className="flex flex-col">
            {CASES.map((c) => {
              const selected = value?.id === c.id
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(c)
                      close()
                      toast.success(`Caso ativo: ${c.title}`)
                    }}
                    className="flex w-full items-start justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-foreground/[0.04]"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[13px] text-foreground">
                        {c.title}
                      </span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {c.meta}
                      </span>
                    </span>
                    {selected ? (
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground" />
                    ) : null}
                  </button>
                </li>
              )
            })}
          </ul>
          <div className="mt-1 flex items-center justify-between border-t border-border/60 px-1 pt-2">
            {value ? (
              <button
                type="button"
                onClick={() => {
                  onChange(null)
                  close()
                }}
                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[11.5px] text-muted-foreground transition-colors hover:bg-foreground/[0.04] hover:text-foreground"
              >
                <X className="h-3 w-3" /> Remover seleção
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() => {
                close()
                toast.info("Novo caso em breve.", {
                  description:
                    "Cadastro de casos novos chega na próxima sprint.",
                })
              }}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[11.5px] text-foreground transition-colors hover:bg-foreground/[0.04]"
            >
              <Plus className="h-3 w-3" /> Novo caso
            </button>
          </div>
        </div>
      )}
    </Pop>
  )
}

function PromptPicker({ onPick }: { onPick: (text: string) => void }) {
  return (
    <Pop
      align="right"
      panelClassName="w-[360px]"
      trigger={(open) => (
        <button
          type="button"
          className={
            "inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] transition-colors " +
            (open ? "text-foreground" : "text-muted-foreground hover:text-foreground")
          }
        >
          Prompts
          <ChevronDown className="h-3 w-3" />
        </button>
      )}
    >
      {(close) => (
        <div className="p-1.5">
          <p className="px-3 py-2 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            Templates jurídicos
          </p>
          <ul className="flex max-h-[60vh] flex-col overflow-y-auto">
            {PROMPT_TEMPLATES.map((t) => (
              <li key={t.label}>
                <button
                  type="button"
                  onClick={() => {
                    onPick(t.text)
                    close()
                  }}
                  className="flex w-full flex-col gap-0.5 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-foreground/[0.04]"
                >
                  <span className="text-[13px] text-foreground">{t.label}</span>
                  <span className="text-[11px] text-muted-foreground">
                    {t.description}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Pop>
  )
}

function SourcesTool({
  activeIds,
  onToggle,
}: {
  activeIds: Set<string>
  onToggle: (id: string) => void
}) {
  const count = activeIds.size
  return (
    <Pop
      align="left"
      panelClassName="w-[280px]"
      trigger={() => (
        <span
          className={
            "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1.5 text-[11.5px] transition-colors " +
            (count > 0
              ? "bg-foreground/[0.08] text-foreground"
              : "text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground")
          }
        >
          <Library className="h-3.5 w-3.5" />
          <span>Fontes{count > 0 ? ` (${count})` : ""}</span>
        </span>
      )}
    >
      {() => (
        <div className="p-1.5">
          <p className="px-3 py-2 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            Habilitar fontes
          </p>
          <ul className="flex flex-col">
            {INTEGRATIONS.map((it) => {
              const active = activeIds.has(it.id)
              return (
                <li key={it.id}>
                  <button
                    type="button"
                    onClick={() => onToggle(it.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-foreground/[0.04]"
                  >
                    <span className="flex items-center gap-2">
                      <span aria-hidden className={"h-1.5 w-1.5 rounded-full " + it.dot} />
                      <span className="text-[13px] text-foreground">{it.label}</span>
                    </span>
                    {active ? (
                      <Check className="h-3.5 w-3.5 text-foreground" />
                    ) : (
                      <Plus className="h-3.5 w-3.5 text-foreground/45" />
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </Pop>
  )
}
