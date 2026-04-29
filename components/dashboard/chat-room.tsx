"use client"

import { useEffect, useRef, useState } from "react"
import { useChat } from "@ai-sdk/react"
import { DefaultChatTransport, type UIMessage } from "ai"
import {
  ArrowUp,
  Loader2,
  MessagesSquare,
  Sparkles,
  Square,
  Trash2,
  User,
} from "lucide-react"

const SUGGESTIONS = [
  "Qual o prazo para Recurso Especial e seus requisitos de admissibilidade?",
  "Tese para revisão de juros abusivos em contrato bancário pessoa física.",
  "Diferença entre conexão e continência no novo CPC, com exemplo prático.",
  "Como articular pedido de tutela de urgência em ação possessória?",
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

  return (
    <div className="glass-card flex h-[calc(100svh-16rem)] min-h-[560px] flex-col overflow-hidden rounded-2xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border/60 px-5 py-3">
        <div className="flex items-center gap-2">
          <span
            aria-hidden
            className={
              "h-1.5 w-1.5 rounded-full " +
              (isStreaming
                ? "bg-foreground animate-pulse"
                : "bg-foreground/70")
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
          disabled={isEmpty || isStreaming}
          className="inline-flex items-center gap-1.5 rounded-md border border-border/80 bg-secondary/40 px-2.5 py-1.5 text-[10px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-40"
        >
          <Trash2 className="h-3 w-3" /> Nova conversa
        </button>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-5">
        {isEmpty ? (
          <EmptyState userName={userName} onSelect={submit} />
        ) : (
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
        )}
      </div>

      {/* Error — sempre mensagem genérica, NUNCA expõe detalhe técnico */}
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

function EmptyState({
  userName,
  onSelect,
}: {
  userName: string
  onSelect: (q: string) => void
}) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 text-center">
      <span
        aria-hidden
        className="flex h-14 w-14 items-center justify-center rounded-full border border-foreground/25 bg-foreground/[0.06] text-foreground"
      >
        <MessagesSquare className="h-6 w-6" />
      </span>
      <div className="max-w-md space-y-2">
        <p className="font-serif text-2xl tracking-tight text-foreground">
          Olá, Dr(a). <span className="font-serif italic text-foreground">{userName}</span>.
        </p>
        <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
          O Conselho IA está pronto para ajudar. Pergunte sobre prazos, teses,
          súmulas ou estratégias — ou comece com uma das sugestões abaixo.
        </p>
      </div>
      <div className="grid w-full max-w-2xl grid-cols-1 gap-2 sm:grid-cols-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onSelect(s)}
            className="group flex items-start gap-2 rounded-xl border border-border/60 bg-card/60 p-3 text-left text-xs leading-relaxed text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
          >
            <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-foreground/55 transition-colors group-hover:text-foreground" />
            <span>{s}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
