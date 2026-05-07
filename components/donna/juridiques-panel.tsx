"use client"

import { useState } from "react"
import { Copy, Loader2, Sparkles, X } from "lucide-react"

/**
 * JuridiquesPanel — bloco de "tradução jurídica" no perfil do cliente.
 *
 * Caso de uso típico: o advogado recebe uma decisão judicial cheia de
 * jargão e precisa explicar para o cliente em linguagem simples antes
 * de mandar o resumo. Em vez de digitar do zero, ele cola o trecho
 * aqui e a Donna devolve a explicação leiga.
 *
 * Não é stateful entre sessões — toda execução é uma chamada nova ao
 * `/api/donna/explain`. O resultado fica no estado local até o usuário
 * limpar ou trocar de cliente.
 *
 * Props minimalistas porque o painel é stateless e independente de
 * cliente/processo (o conteúdo a explicar é o que o usuário cola).
 */
export function JuridiquesPanel({
  /**
   * Nome do cliente, opcional. Quando presente, é injetado como
   * "audiência" da explicação para personalizar o tom.
   */
  clientName,
}: {
  clientName?: string
}) {
  const [text, setText] = useState("")
  const [explanation, setExplanation] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const charCount = text.length
  const overLimit = charCount > 8000

  async function handleExplain() {
    if (!text.trim() || overLimit || busy) return
    setBusy(true)
    setError(null)
    setExplanation(null)
    try {
      const res = await fetch("/api/donna/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: text.trim(),
          // Injeta o nome do cliente para a IA calibrar o tom
          // (ex: "Sr. Matheus Maggioni"). Cai no default quando ausente.
          audience: clientName
            ? `o cliente ${clientName}, leigo (sem formação jurídica)`
            : undefined,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        setError(json.message ?? "Não foi possível gerar a explicação.")
      } else {
        setExplanation(json.explanation ?? "")
      }
    } catch {
      setError("Falha de conexão ao chamar a Donna.")
    } finally {
      setBusy(false)
    }
  }

  async function handleCopy() {
    if (!explanation) return
    try {
      await navigator.clipboard.writeText(explanation)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      /* clipboard pode falhar em iframe sem permissão; ignora */
    }
  }

  function handleClear() {
    setText("")
    setExplanation(null)
    setError(null)
  }

  return (
    <section
      aria-labelledby="juridiques-heading"
      className="glass-card flex flex-col gap-3 rounded-2xl p-4"
    >
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-secondary/40 text-foreground">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <h3
              id="juridiques-heading"
              className="font-serif text-sm tracking-tight text-foreground"
            >
              Explicar juridiquês
            </h3>
            <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Traduz para o cliente
            </p>
          </div>
        </div>
        {(text || explanation) && !busy ? (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Limpar"
            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : null}
      </header>

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={5}
        placeholder="Cole aqui o trecho de uma decisão, contrato ou parecer..."
        className="w-full resize-none rounded-md border border-border bg-card px-3 py-2 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:border-foreground/40 focus:outline-none"
      />

      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-[10px] uppercase tracking-[0.22em] ${
            overLimit ? "text-destructive" : "text-muted-foreground"
          }`}
        >
          {charCount.toLocaleString("pt-BR")} / 8.000
        </span>
        <button
          type="button"
          onClick={handleExplain}
          disabled={!text.trim() || overLimit || busy}
          className="dark-button inline-flex h-9 items-center gap-2 rounded-md px-3 text-xs uppercase tracking-[0.18em] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" /> Traduzindo
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5" /> Pedir tradução
            </>
          )}
        </button>
      </div>

      {error ? (
        <p className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-[11px] text-destructive">
          {error}
        </p>
      ) : null}

      {explanation ? (
        <div className="flex flex-col gap-2 rounded-md border border-border/70 bg-card/60 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Versão para o cliente
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:text-foreground"
            >
              <Copy className="h-3 w-3" />
              {copied ? "Copiado" : "Copiar"}
            </button>
          </div>
          <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-foreground">
            {explanation}
          </p>
        </div>
      ) : null}
    </section>
  )
}
