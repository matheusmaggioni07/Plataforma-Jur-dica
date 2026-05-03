"use client"

import { useEffect, useRef, useState } from "react"
import { useChat } from "@ai-sdk/react"
import { DefaultChatTransport, type UIMessage } from "ai"
import {
  ArrowUp,
  AtSign,
  ChevronDown,
  FileText,
  Library,
  Loader2,
  Mic,
  Paperclip,
  Plus,
  Sparkles,
  Square,
  Table2,
  User,
  Wand2,
} from "lucide-react"

/**
 * ChatRoom — Conselho IA
 * ---------------------------------------------------------------
 * Empty state inspirado em harvey.ai: canvas branco arejado,
 * wordmark serif centralizado ("Conselho"), pills de ações rápidas,
 * input grande com chips de integrações brasileiras e a faixa de
 * 5 passos do raciocínio (01 Planeja · 02 Pesquisa · 03 Executa
 * · 04 Entrega · 05 Revisa).
 *
 * Quando a conversa começa, transição para o layout "chat ativo"
 * tradicional (card com bolhas), mantendo a continuidade visual.
 */

// Pills de partida — equivalente brasileiro a "Draft document /
// Review table" do harvey. Cada uma dispara um prompt template.
const QUICK_ACTIONS: { label: string; icon: typeof FileText; prompt: string }[] = [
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

// Integrações brasileiras — equivalente direto aos chips do
// harvey (Vault, EDGAR, LexisNexis, iManage). Aqui usamos as
// fontes públicas e privadas que um advogado brasileiro precisa.
const INTEGRATIONS = [
  { label: "Caso", dot: "bg-foreground/70" },
  { label: "DataJud CNJ", dot: "bg-[#1F4FA8]" },
  { label: "Jusbrasil", dot: "bg-[#1AA265]" },
  { label: "Diários Oficiais", dot: "bg-[#9C5A1A]" },
  { label: "ReceitaWS", dot: "bg-[#0B7C3E]" },
  { label: "BrasilAPI", dot: "bg-foreground/70" },
]

// Passos do raciocínio do Conselho — espelha "01 Plan · 02
// Research · 03 Work · 04 Deliver · 05 Review" do harvey.ai.
const PIPELINE = [
  { n: "01", label: "Planeja" },
  { n: "02", label: "Pesquisa" },
  { n: "03", label: "Executa" },
  { n: "04", label: "Entrega" },
  { n: "05", label: "Revisa" },
] as const

// Itens "recentes" mockados — placeholder visual até existir
// histórico real. Mesmo papel da seção "Recent" do harvey.
const RECENT: { title: string; when: string }[] = [
  { title: "Análise de admissibilidade — REsp 1.987.654/SP", when: "Hoje" },
  { title: "Tese de revisão de juros abusivos — Cliente XYZ", when: "Hoje" },
  { title: "Resumo de audiência — Vara do Trabalho de Curitiba", when: "Ontem" },
  { title: "Súmulas STJ aplicáveis ao recurso especial", when: "Ontem" },
]

function getMessageText(message: UIMessage): string {
  if (!message.parts || !Array.isArray(message.parts)) return ""
  return message.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("")
}

export function ChatRoom({ userName }: { userName: string }) {
  const [input, setInput] = useState("")
  const scrollRef = useRef<HTMLDivElement | null>(null)

  const { messages, sendMessage, status, stop, setMessages, regenerate, error } =
    useChat({
      transport: new DefaultChatTransport({ api: "/api/chat" }),
    })

  const isStreaming = status === "submitted" || status === "streaming"
  const isEmpty = messages.length === 0

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, status])

  function submit(text: string) {
    const value = text.trim()
    if (!value || isStreaming) return
    sendMessage({ text: value })
    setInput("")
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    submit(input)
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      submit(input)
    }
  }

  // ============================================================
  // Empty state — Harvey-style canvas
  // ============================================================
  if (isEmpty) {
    return (
      <section className="flex min-h-[calc(100svh-9rem)] flex-col">
        {/* Bloco central: wordmark + ações + prompt + chips */}
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-10 px-4 py-12 sm:gap-12 sm:py-16">
          {/* Wordmark serif (≡ "Harvey" centralizado) */}
          <div className="flex flex-col items-center gap-4 text-center">
            <h1 className="font-serif text-[40px] leading-none tracking-[-0.02em] text-foreground sm:text-[52px]">
              Conselho
            </h1>
            <p className="max-w-md text-pretty text-sm leading-relaxed text-muted-foreground">
              Olá, Dr(a).{" "}
              <span className="font-serif italic text-foreground">{userName}</span>.
              Pergunte qualquer coisa — o Conselho{" "}
              <span className="text-foreground/70">planeja, pesquisa, executa, entrega e revisa.</span>
            </p>
          </div>

          {/* Pills rápidas (≡ "Draft document / Review table") */}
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

          {/* Prompt grande — réplica do "Ask Harvey anything" */}
          <form onSubmit={handleSubmit} className="w-full">
            <div className="rounded-2xl border border-border/80 bg-card/80 shadow-[0_1px_0_rgba(0,0,0,0.02),0_8px_28px_-12px_rgba(0,0,0,0.08)] backdrop-blur-sm">
              {/* Header do prompt: cliente / matter + prompts */}
              <div className="flex items-center justify-between border-b border-border/50 px-4 py-2.5">
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:text-foreground"
                >
                  Cliente / Caso
                  <ChevronDown className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:text-foreground"
                >
                  Prompts
                  <ChevronDown className="h-3 w-3" />
                </button>
              </div>

              {/* Textarea */}
              <div className="px-4 py-3.5">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  rows={3}
                  placeholder="Pergunte ao Conselho. Use @ para anexar fontes…"
                  className="min-h-[64px] w-full resize-none border-0 bg-transparent text-[15px] leading-relaxed text-foreground placeholder:text-muted-foreground/70 outline-none"
                />
              </div>

              {/* Footer: arquivos / fontes  +  send */}
              <div className="flex items-center justify-between border-t border-border/50 px-3 py-2.5">
                <div className="flex items-center gap-1">
                  <FooterTool icon={Paperclip} label="Arquivos" />
                  <FooterTool icon={Library} label="Fontes" />
                  <span className="mx-1 hidden h-4 w-px bg-border/80 sm:inline-block" />
                  <FooterTool icon={AtSign} label="Mencionar" hideOnMobile />
                  <FooterTool icon={Wand2} label="Aprimorar" hideOnMobile />
                  <FooterTool icon={Mic} label="Ditar" hideOnMobile />
                </div>
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="dark-button inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] disabled:opacity-50"
                >
                  Pedir ao Conselho
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Chips de integrações brasileiras */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              {INTEGRATIONS.map(({ label, dot }) => (
                <button
                  key={label}
                  type="button"
                  className="group inline-flex items-center gap-2 rounded-full border border-border/70 bg-background/60 px-3 py-1.5 text-[12px] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
                >
                  <span aria-hidden className={"h-1.5 w-1.5 rounded-full " + dot} />
                  {label}
                  <Plus className="h-3 w-3 text-foreground/50 transition-colors group-hover:text-foreground" />
                </button>
              ))}
            </div>
          </form>
        </div>

        {/* Recentes — equivalente à seção "Recent" do harvey */}
        <div className="mx-auto w-full max-w-3xl px-4 pb-10">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
              Recentes
            </p>
            <button
              type="button"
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

        {/* Pipeline horizontal — 5 passos do Conselho */}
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
  // Active state — chat tradicional (card glass)
  // ============================================================
  return (
    <div className="glass-card mx-auto flex h-[calc(100svh-12rem)] min-h-[560px] w-full max-w-4xl flex-col overflow-hidden rounded-2xl">
      {/* Header */}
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
        </div>
        <button
          type="button"
          onClick={() => setMessages([])}
          disabled={isStreaming}
          className="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-secondary/40 px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-40"
        >
          <Plus className="h-3 w-3" /> Nova conversa
        </button>
      </div>

      {/* Messages */}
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

      {/* Error genérico — nunca expõe stack/raw error */}
      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 border-t border-foreground/15 bg-foreground/[0.04] px-5 py-3 text-xs text-foreground"
        >
          <span className="text-pretty">
            Estamos com sobrecarga momentânea. Aguarde alguns segundos e tente novamente.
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

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="flex items-end gap-2 border-t border-border/60 bg-background/40 px-4 py-3"
      >
        <textarea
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

/**
 * Botão pequeno do footer do prompt — usado para
 * Arquivos / Fontes / Mencionar / Aprimorar / Ditar.
 * Não submete; é só uma ação visual (compatível com
 * o footer do harvey.ai). A integração real é futura.
 */
function FooterTool({
  icon: Icon,
  label,
  hideOnMobile = false,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  hideOnMobile?: boolean
}) {
  return (
    <button
      type="button"
      className={
        "inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[11.5px] text-muted-foreground transition-colors hover:bg-foreground/[0.04] hover:text-foreground " +
        (hideOnMobile ? "hidden sm:inline-flex" : "")
      }
    >
      <Icon className="h-3.5 w-3.5" />
      <span>{label}</span>
    </button>
  )
}
