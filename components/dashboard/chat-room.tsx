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
  Check,
  ChevronDown,
  FileText,
  Loader2,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  Sparkles,
  Square,
  Table2,
  Trash2,
  User,
  Wand2,
  X,
} from "lucide-react"

/**
 * ChatRoom — Conselho IA (canvas único, harvey.ai-style)
 * ---------------------------------------------------------------
 * O canvas é UM só: branco, arejado, com o prompt card sempre na
 * mesma posição. Quando vazio, exibimos wordmark "Conselho" +
 * pills + chips + recentes + pipeline. Quando há mensagens,
 * essas seções somem e a thread aparece acima do mesmo card.
 * Isso garante que a resposta NÃO mude de tela.
 *
 * Recentes são reais: salvas em localStorage assim que a primeira
 * resposta do Conselho completa. Clicar restaura a conversa.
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
  /** ISO timestamp da criação — usado para ordenar (mais recentes no topo). */
  createdAt: number
}

/**
 * Persistência local dos casos cadastrados pelo advogado.
 * Não há mocks — o usuário só vê o que ele mesmo cadastrou.
 * Limite generoso de 50 casos para não estourar o quota do localStorage.
 */
const CASES_STORAGE_KEY = "specter:conselho:cases"
const CASES_MAX = 50

function loadCases(): CaseEntry[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(CASES_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (c): c is CaseEntry =>
        c &&
        typeof c.id === "string" &&
        typeof c.title === "string" &&
        typeof c.meta === "string" &&
        typeof c.createdAt === "number",
    )
  } catch {
    return []
  }
}

function saveCases(cases: CaseEntry[]) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(CASES_STORAGE_KEY, JSON.stringify(cases))
  } catch {
    /* quota — silencioso */
  }
}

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

// ============================================================
// Persistência das conversas (localStorage)
// ============================================================

interface SavedChat {
  id: string
  title: string
  when: string // ISO
  messages: UIMessage[]
}

const STORAGE_KEY = "specter:conselho:recents"
const MAX_RECENTS = 12

function readRecents(): SavedChat[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as SavedChat[]
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (c): c is SavedChat =>
        typeof c?.id === "string" &&
        typeof c?.title === "string" &&
        typeof c?.when === "string" &&
        Array.isArray(c?.messages),
    )
  } catch {
    return []
  }
}

function writeRecents(list: SavedChat[]): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  } catch {
    // Quota exceeded — silenciosamente truncamos
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 5)))
    } catch {}
  }
}

/** Extrai um título legível da primeira mensagem do usuário, removendo
 *  prefixos de contexto e blocos de documentos anexados. */
function extractTitle(messages: UIMessage[]): string {
  const firstUser = messages.find((m) => m.role === "user")
  if (!firstUser) return "Conversa"
  let text = getMessageText(firstUser)
  // Remove prefixo de contexto da sessão (uma ou múltiplas linhas)
  text = text.replace(/^\[Contexto da sessão\][^\n]*\n+/g, "")
  // Remove blocos de documentos anexados
  text = text.replace(
    /--- Documento anexado:[\s\S]*?--- Fim do documento ---\n*/g,
    "",
  )
  text = text.trim().split("\n").find((l) => l.trim().length > 0) ?? ""
  if (text.length > 80) text = text.slice(0, 77).trimEnd() + "…"
  return text || "Conversa"
}

function formatRecentWhen(iso: string): string {
  const then = new Date(iso)
  if (Number.isNaN(then.getTime())) return ""
  const now = new Date()
  if (then.toDateString() === now.toDateString()) return "HOJE"
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  if (then.toDateString() === yesterday.toDateString()) return "ONTEM"
  const diffDays = Math.floor(
    (now.getTime() - then.getTime()) / (24 * 60 * 60 * 1000),
  )
  if (diffDays < 7) {
    return then
      .toLocaleDateString("pt-BR", { weekday: "short" })
      .replace(".", "")
      .toUpperCase()
      .slice(0, 3)
  }
  return then.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
  })
}

/** Hook de recentes com hidratação cliente-only para evitar mismatch SSR. */
function useRecentChats() {
  const [recents, setRecents] = useState<SavedChat[]>([])
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    setRecents(readRecents())
    setHydrated(true)
  }, [])

  const saveOrUpdate = useCallback(
    (id: string, messages: UIMessage[]) => {
      if (messages.length === 0) return
      // só persiste se houver pelo menos uma resposta do assistant
      if (!messages.some((m) => m.role === "assistant")) return
      const entry: SavedChat = {
        id,
        title: extractTitle(messages),
        when: new Date().toISOString(),
        messages,
      }
      setRecents((prev) => {
        const without = prev.filter((c) => c.id !== id)
        const next = [entry, ...without].slice(0, MAX_RECENTS)
        writeRecents(next)
        return next
      })
    },
    [],
  )

  const remove = useCallback((id: string) => {
    setRecents((prev) => {
      const next = prev.filter((c) => c.id !== id)
      writeRecents(next)
      return next
    })
  }, [])

  const clear = useCallback(() => {
    setRecents([])
    writeRecents([])
  }, [])

  return { recents, hydrated, saveOrUpdate, remove, clear }
}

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

function makeId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID()
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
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
  // Casos cadastrados pelo advogado — começa vazio, persiste no localStorage.
  // Hidrata do storage no mount para evitar mismatch SSR.
  const [cases, setCases] = useState<CaseEntry[]>([])
  const [casesHydrated, setCasesHydrated] = useState(false)
  // ID do caso ativo (não o objeto) — sobrevive a recarregamento e
  // automaticamente "desselect" quando o caso é deletado.
  const [activeCaseId, setActiveCaseId] = useState<string | null>(null)

  const [activeIntegrations, setActiveIntegrations] = useState<Set<string>>(
    () => new Set(),
  )
  const [refining, setRefining] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [dictating, setDictating] = useState(false)

  // Hidrata casos do localStorage uma vez.
  useEffect(() => {
    setCases(loadCases())
    setCasesHydrated(true)
  }, [])

  // Persiste sempre que a lista muda (após hidratação).
  useEffect(() => {
    if (casesHydrated) saveCases(cases)
  }, [cases, casesHydrated])

  const activeCase = useMemo<CaseEntry | null>(
    () => cases.find((c) => c.id === activeCaseId) ?? null,
    [cases, activeCaseId],
  )

  const addCase = (title: string, meta: string): CaseEntry => {
    const trimmedTitle = title.trim()
    const trimmedMeta = meta.trim()
    const newCase: CaseEntry = {
      id: `case-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      title: trimmedTitle,
      meta: trimmedMeta,
      createdAt: Date.now(),
    }
    setCases((prev) => [newCase, ...prev].slice(0, CASES_MAX))
    return newCase
  }

  const removeCase = (id: string) => {
    setCases((prev) => prev.filter((c) => c.id !== id))
    if (activeCaseId === id) setActiveCaseId(null)
  }

  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const currentChatId = useRef<string | null>(null)
  const prevStatusRef = useRef<string>("ready")

  const { messages, sendMessage, status, stop, setMessages, regenerate, error } =
    useChat({
      transport: new DefaultChatTransport({ api: "/api/chat" }),
    })

  const { recents, hydrated, saveOrUpdate, remove, clear } = useRecentChats()

  const isStreaming = status === "submitted" || status === "streaming"
  const hasMessages = messages.length > 0
  const speechAvailable = useMemo(() => getSpeechRecognitionCtor() !== null, [])

  // Auto-scroll na thread quando ativa
  useEffect(() => {
    if (!hasMessages) return
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, status, hasMessages])

  // Cleanup do recognition
  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop()
      } catch {}
    }
  }, [])

  // Persistência: salva sempre que o status volta para 'ready' com
  // pelo menos uma resposta do assistant — isso captura tanto o
  // primeiro reply quanto follow-ups dentro da mesma sessão.
  useEffect(() => {
    const transitionedToReady =
      prevStatusRef.current !== "ready" && status === "ready"
    prevStatusRef.current = status
    if (!transitionedToReady) return
    if (!currentChatId.current) return
    saveOrUpdate(currentChatId.current, messages)
  }, [status, messages, saveOrUpdate])

  // ============================================================
  // Ações
  // ============================================================

  const submit = useCallback(
    (text: string) => {
      const value = text.trim()
      if (!value || isStreaming) return
      // Marca o id da conversa atual no primeiro envio
      if (!currentChatId.current) {
        currentChatId.current = makeId()
      }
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

  const startNewChat = useCallback(() => {
    setMessages([])
    setInput("")
    currentChatId.current = null
    toast.success("Nova conversa iniciada.")
    requestAnimationFrame(() => textareaRef.current?.focus())
  }, [setMessages])

  const loadRecent = useCallback(
    (saved: SavedChat) => {
      try {
        stop()
      } catch {}
      currentChatId.current = saved.id
      setMessages(saved.messages)
      setInput("")
      toast.success("Conversa restaurada.")
    },
    [setMessages, stop],
  )

  const toggleIntegration = (id: string) => {
    setActiveIntegrations((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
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
    e.target.value = ""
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
  // Prompt card — JSX compartilhado entre estados
  // ============================================================

  const promptCard = (
    <form onSubmit={handleSubmit} className="w-full">
      <div className="rounded-2xl border border-border/80 bg-card/80 shadow-[0_1px_0_rgba(0,0,0,0.02),0_8px_28px_-12px_rgba(0,0,0,0.08)] backdrop-blur-sm">
        {/* Header: cliente + prompts */}
        <div className="flex items-center justify-between border-b border-border/50 px-4 py-2.5">
              <CasePicker
                cases={cases}
                value={activeCase}
                onChange={(c) => setActiveCaseId(c?.id ?? null)}
                onCreate={(title, meta) => {
                  const created = addCase(title, meta)
                  setActiveCaseId(created.id)
                  toast.success(`Caso ativo: ${created.title}`)
                }}
                onDelete={(id) => {
                  const removed = cases.find((c) => c.id === id)
                  removeCase(id)
                  if (removed) {
                    toast.success(`Caso "${removed.title}" excluído.`)
                  }
                }}
              />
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
            rows={hasMessages ? 2 : 3}
            placeholder={
              hasMessages
                ? "Continue a conversa…"
                : "Pergunte ao Conselho. Use @ para anexar fontes…"
            }
            className="min-h-[56px] w-full resize-none border-0 bg-transparent text-[15px] leading-relaxed text-foreground placeholder:text-muted-foreground/70 outline-none"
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

          {isStreaming ? (
            <button
              type="button"
              onClick={() => stop()}
              className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-background px-3.5 py-1.5 text-[12px] text-foreground transition-colors hover:border-foreground/40"
            >
              <Square className="h-3 w-3" /> Parar
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              className="dark-button inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] disabled:opacity-50"
            >
              Pedir ao Conselho
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
          )}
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

      {/* Chips de integração — sempre visíveis */}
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
  )

  // ============================================================
  // Render — canvas único
  // ============================================================

  return (
    <section className="flex min-h-[calc(100svh-9rem)] flex-col">
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-10 sm:py-12">
        {hasMessages ? (
          // ── Estado ativo: thread acima, prompt embaixo ─────────
          <>
            <ActiveHeader
              isStreaming={isStreaming}
              count={messages.length}
              activeCase={activeCase}
              onNewChat={startNewChat}
            />

            <div
              ref={scrollRef}
              className="mb-5 flex-1 overflow-y-auto pr-1"
              aria-live="polite"
            >
              <ul className="flex flex-col gap-5">
                {messages.map((message) => (
                  <MessageBubble key={message.id} message={message} />
                ))}
                {status === "submitted" ? <ThinkingBubble /> : null}
              </ul>
            </div>

            {error ? (
              <div
                role="alert"
                className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-foreground/15 bg-foreground/[0.04] px-4 py-3 text-xs text-foreground"
              >
                <span className="text-pretty">
                  Estamos com sobrecarga momentânea. Aguarde alguns segundos e
                  tente novamente.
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

            {promptCard}
          </>
        ) : (
          // ── Estado vazio: hero centralizado ────────────────────
          <div className="flex flex-1 flex-col items-center justify-center gap-10 sm:gap-12">
            <div className="flex flex-col items-center gap-4 text-center">
              <h1 className="font-serif text-[40px] leading-none tracking-[-0.02em] text-foreground sm:text-[52px]">
                Conselho
              </h1>
              <p className="max-w-md text-pretty text-sm leading-relaxed text-muted-foreground">
                Olá, Dr(a).{" "}
                <span className="font-serif italic text-foreground">
                  {userName}
                </span>
                . Pergunte qualquer coisa — o Conselho{" "}
                <span className="text-foreground/70">
                  planeja, pesquisa, executa, entrega e revisa.
                </span>
              </p>
            </div>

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

            {promptCard}
          </div>
        )}

        {/* Recentes — somente no estado vazio E quando há histórico real */}
        {!hasMessages && hydrated && recents.length > 0 ? (
          <div className="mt-12">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
                Recentes
              </p>
              <button
                type="button"
                onClick={() => {
                  if (recents.length === 0) return
                  if (
                    typeof window !== "undefined" &&
                    !window.confirm(
                      "Limpar todo o histórico de conversas? Esta ação não pode ser desfeita.",
                    )
                  ) {
                    return
                  }
                  clear()
                  toast.success("Histórico limpo.")
                }}
                className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:text-foreground"
              >
                <Trash2 className="h-3 w-3" />
                Limpar
              </button>
            </div>
            <ul className="overflow-hidden rounded-xl border border-border/70 divide-y divide-border/60">
              {recents.map((item) => (
                <li key={item.id} className="group/recent relative">
                  <button
                    type="button"
                    onClick={() => loadRecent(item)}
                    className="flex w-full items-center justify-between gap-4 bg-background/40 px-4 py-3 text-left transition-colors hover:bg-foreground/[0.03]"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      <span className="truncate text-[13.5px] text-foreground">
                        {item.title}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <span className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                        {formatRecentWhen(item.when)}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label="Remover conversa"
                    onClick={() => {
                      remove(item.id)
                      toast.success("Conversa removida.")
                    }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-foreground/[0.06] hover:text-foreground focus-visible:opacity-100 group-hover/recent:opacity-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {/* Pipeline — somente no estado vazio */}
        {!hasMessages ? (
          <div className="mt-12">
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
        ) : null}
      </div>
    </section>
  )
}

// ============================================================
// Sub-componentes
// ============================================================

function ActiveHeader({
  isStreaming,
  count,
  activeCase,
  onNewChat,
}: {
  isStreaming: boolean
  count: number
  activeCase: CaseEntry | null
  onNewChat: () => void
}) {
  return (
    <div className="mb-6 flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2">
        <span
          aria-hidden
          className={
            "h-1.5 w-1.5 rounded-full " +
            (isStreaming ? "animate-pulse bg-foreground" : "bg-foreground/70")
          }
        />
        <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          {isStreaming ? "Conselho pensando…" : `Sessão ativa · ${count} mensagens`}
        </span>
        {activeCase ? (
          <span className="ml-2 hidden max-w-[260px] truncate rounded-full border border-border/70 bg-background/60 px-2 py-0.5 text-[10px] uppercase tracking-[0.16em] text-muted-foreground sm:inline-block">
            {activeCase.title}
          </span>
        ) : null}
      </div>
      <button
        type="button"
        onClick={onNewChat}
        disabled={isStreaming}
        className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-background/60 px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-40"
      >
        <Plus className="h-3 w-3" /> Nova conversa
      </button>
    </div>
  )
}

function MessageBubble({ message }: { message: UIMessage }) {
  const text = getMessageText(message)
  const isUser = message.role === "user"
  return (
    <li
      className={"flex gap-3 " + (isUser ? "flex-row-reverse" : "flex-row")}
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
            : "border-border/60 bg-background/70 text-foreground")
        }
      >
        <p className="whitespace-pre-wrap">{text}</p>
      </div>
    </li>
  )
}

function ThinkingBubble() {
  return (
    <li className="flex gap-3">
      <span
        aria-hidden
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-foreground/25 bg-foreground/[0.06] text-foreground"
      >
        <Sparkles className="h-3.5 w-3.5" />
      </span>
      <div className="rounded-2xl border border-border/60 bg-background/70 px-4 py-3 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <Loader2 className="h-3 w-3 animate-spin" />
          Articulando resposta…
        </span>
      </div>
    </li>
  )
}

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
  cases,
  value,
  onChange,
  onCreate,
  onDelete,
}: {
  cases: CaseEntry[]
  value: CaseEntry | null
  onChange: (v: CaseEntry | null) => void
  onCreate: (title: string, meta: string) => void
  onDelete: (id: string) => void
}) {
  return (
    <Pop
      align="left"
      panelClassName="w-[340px]"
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
        <CasePickerContent
          cases={cases}
          value={value}
          onChange={onChange}
          onCreate={onCreate}
          onDelete={onDelete}
          close={close}
        />
      )}
    </Pop>
  )
}

function CasePickerContent({
  cases,
  value,
  onChange,
  onCreate,
  onDelete,
  close,
}: {
  cases: CaseEntry[]
  value: CaseEntry | null
  onChange: (v: CaseEntry | null) => void
  onCreate: (title: string, meta: string) => void
  onDelete: (id: string) => void
  close: () => void
}) {
  // Modo "criar caso novo" aberto inline dentro do popover.
  const [creating, setCreating] = useState(false)
  const [titleInput, setTitleInput] = useState("")
  const [metaInput, setMetaInput] = useState("")
  const titleRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (creating) {
      // dá tempo do input montar
      requestAnimationFrame(() => titleRef.current?.focus())
    }
  }, [creating])

  const handleSubmit = () => {
    const trimmed = titleInput.trim()
    if (trimmed.length < 3) {
      toast.error("Informe um identificador para o caso (ex.: 0012345-67/SP).")
      return
    }
    onCreate(trimmed, metaInput.trim())
    setTitleInput("")
    setMetaInput("")
    setCreating(false)
    close()
  }

  if (creating) {
    return (
      <div className="p-3">
        <div className="flex items-center justify-between px-1 pb-2.5">
          <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            Novo caso
          </p>
          <button
            type="button"
            onClick={() => setCreating(false)}
            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-foreground/[0.04] hover:text-foreground"
            aria-label="Voltar"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="flex flex-col gap-2.5">
          <label className="flex flex-col gap-1">
            <span className="text-[10.5px] uppercase tracking-[0.18em] text-muted-foreground">
              Identificação <span className="text-foreground">*</span>
            </span>
            <input
              ref={titleRef}
              type="text"
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  handleSubmit()
                }
              }}
              placeholder="ex.: 0012345-67.2024.8.26.0100 — Cliente XYZ"
              className="w-full rounded-md border border-border/70 bg-background px-2.5 py-1.5 text-[13px] text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-foreground/50"
              maxLength={120}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[10.5px] uppercase tracking-[0.18em] text-muted-foreground">
              Observação
            </span>
            <input
              type="text"
              value={metaInput}
              onChange={(e) => setMetaInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  handleSubmit()
                }
              }}
              placeholder="ex.: Cível · TJSP · Pessoa física"
              className="w-full rounded-md border border-border/70 bg-background px-2.5 py-1.5 text-[13px] text-foreground outline-none transition-colors placeholder:text-muted-foreground/70 focus:border-foreground/50"
              maxLength={120}
            />
          </label>
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="rounded-md px-2.5 py-1.5 text-[12px] text-muted-foreground transition-colors hover:bg-foreground/[0.04] hover:text-foreground"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className="inline-flex items-center gap-1 rounded-md bg-foreground px-3 py-1.5 text-[12px] font-medium text-background transition-opacity hover:opacity-90"
            >
              Criar caso
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="p-1.5">
      <p className="px-3 py-2 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
        Selecionar caso
      </p>
      {cases.length === 0 ? (
        <div className="px-3 pb-1 pt-1">
          <p className="text-[12.5px] leading-relaxed text-muted-foreground">
            Você ainda não cadastrou nenhum caso. Crie o primeiro abaixo.
          </p>
        </div>
      ) : (
        <ul className="flex flex-col">
          {cases.map((c) => {
            const selected = value?.id === c.id
            return (
              <li key={c.id} className="group/case relative">
                <button
                  type="button"
                  onClick={() => {
                    onChange(c)
                    close()
                    toast.success(`Caso ativo: ${c.title}`)
                  }}
                  className="flex w-full items-start justify-between gap-3 rounded-lg px-3 py-2.5 pr-9 text-left transition-colors hover:bg-foreground/[0.04]"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] text-foreground">
                      {c.title}
                    </span>
                    {c.meta ? (
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {c.meta}
                      </span>
                    ) : null}
                  </span>
                  {selected ? (
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground" />
                  ) : null}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onDelete(c.id)
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground/0 transition-colors hover:bg-foreground/[0.06] hover:text-foreground group-hover/case:text-muted-foreground/70 focus-visible:text-muted-foreground/70"
                  aria-label={`Excluir caso ${c.title}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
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
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[11.5px] text-foreground transition-colors hover:bg-foreground/[0.04]"
        >
          <Plus className="h-3 w-3" /> Novo caso
        </button>
      </div>
    </div>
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
          <span aria-hidden className="inline-flex h-3.5 w-3.5 items-center justify-center">
            {/* ícone "biblioteca" minimalista */}
            <svg
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              className="h-3.5 w-3.5"
              aria-hidden
            >
              <rect x="2.5" y="2.5" width="2.4" height="11" rx="0.6" />
              <rect x="6.4" y="2.5" width="2.4" height="11" rx="0.6" />
              <path d="M10.6 3.2l2.7 0.7-2.6 9.7-2.7-0.7z" />
            </svg>
          </span>
          <span>Fontes{count > 0 ? ` (${count})` : ""}</span>
        </span>
      )}
    >
      {() => (
        <div className="p-1.5">
          <p className="px-3 py-2 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            Fontes habilitadas
          </p>
          <ul className="flex flex-col">
            {INTEGRATIONS.map((it) => {
              const on = activeIds.has(it.id)
              return (
                <li key={it.id}>
                  <button
                    type="button"
                    onClick={() => onToggle(it.id)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-foreground/[0.04]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <span
                        aria-hidden
                        className={"h-1.5 w-1.5 rounded-full " + it.dot}
                      />
                      <span className="text-[13px] text-foreground">
                        {it.label}
                      </span>
                    </span>
                    {on ? (
                      <Check className="h-3.5 w-3.5 text-foreground" />
                    ) : (
                      <Plus className="h-3.5 w-3.5 text-foreground/40" />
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
