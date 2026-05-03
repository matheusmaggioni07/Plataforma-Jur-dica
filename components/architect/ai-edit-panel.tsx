"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Loader2, Sparkles, Wand2 } from "lucide-react"

interface Props {
  /** HTML atual do site (controlado pelo pai). */
  html: string
  /** Disparado quando a IA devolve o novo HTML — o pai aplica e auto-salva. */
  onApply: (newHtml: string) => void
  /** Nome do escritório, enviado como contexto extra à IA. */
  firmName: string
  /** Quando true, todos os botões ficam disabled. */
  disabled?: boolean
  /**
   * ID do site no banco (`published_sites`). Quando presente, o endpoint
   * persiste o HTML editado de forma SÍNCRONA antes de responder, garantindo
   * que a edição não dependa do auto-save assíncrono do parent.
   */
  siteId?: string | null
  /**
   * Owner token alternativo para sites legados/anônimos (sem user_id).
   * Apenas relevante se siteId for fornecido.
   */
  ownerToken?: string | null
  /**
   * Callback opcional disparado quando o endpoint confirma persistência
   * síncrona. Recebe o NOVO HTML para o parent registrar como "última
   * versão salva" no ref de auto-save (evita PATCH duplicado).
   */
  onPersisted?: (savedHtml: string) => void
}

const QUICK_INSTRUCTIONS = [
  "Troque a paleta para tons de azul-marinho com detalhes em dourado.",
  "Reescreva o hero com tom mais combativo e direto.",
  "Adicione uma seção de FAQ com 5 perguntas frequentes pertinentes.",
  "Aumente o contraste do texto e melhore a legibilidade.",
] as const

export function AiEditPanel({
  html,
  onApply,
  firmName,
  disabled,
  siteId,
  ownerToken,
  onPersisted,
}: Props) {
  const [instruction, setInstruction] = useState("")
  const [applying, setApplying] = useState(false)

  const canSubmit =
    !applying && !disabled && html.length > 0 && instruction.trim().length >= 3

  async function applyEdit(text: string) {
    if (!canSubmit && !applying) {
      if (!html) {
        toast.error("Gere um site primeiro.")
        return
      }
    }
    setApplying(true)
    try {
      const res = await fetch("/api/architect/ai-edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          html,
          instruction: text,
          firmName,
          // Persistência síncrona: o endpoint salva no banco ANTES de
          // responder. Garante que a edição não some se o auto-save
          // assíncrono atrasar ou falhar por concorrência.
          siteId: siteId ?? undefined,
          ownerToken: ownerToken ?? undefined,
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.html) {
        throw new Error(data?.error || "Falha ao aplicar a edição com IA.")
      }

      // Aplica o novo HTML no estado do parent — o auto-save do parent
      // entra em ação se o endpoint NÃO persistiu sincronamente.
      onApply(data.html)
      setInstruction("")

      // Feedback inteligente: distingue rewrite total de patch parcial.
      const persistedNote = data.persisted ? " · Salvo" : ""
      const opsNote =
        data.strategy === "patch" && data.opsTotal > 0
          ? ` · ${data.opsApplied}/${data.opsTotal} ajustes`
          : ""
      const modelNote = data.usedModel ? `Modelo: ${data.usedModel}` : ""

      toast.success(`Edição aplicada${opsNote}${persistedNote}.`, {
        description: modelNote || undefined,
      })

      if (data.persisted && onPersisted) {
        // Passa o html novo para o parent atualizar lastSavedRef ao mesmo
        // tempo que o auto-save vê o novo html — evita PATCH redundante.
        onPersisted(data.html as string)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao editar.")
    } finally {
      setApplying(false)
    }
  }

  return (
    <section
      aria-label="Editar com IA"
      className="flex flex-col gap-3 rounded-2xl border border-foreground/15 bg-foreground/[0.03] p-4"
    >
      <header className="flex items-center gap-2.5">
        <span
          aria-hidden
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-foreground/20 bg-background/60 text-foreground"
        >
          <Wand2 className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0">
          <p className="text-[12.5px] font-medium text-foreground">
            Editar com IA
          </p>
          <p className="text-[10.5px] uppercase tracking-[0.18em] text-muted-foreground">
            Linguagem natural · alterações cirúrgicas
          </p>
        </div>
      </header>

      <textarea
        value={instruction}
        onChange={(e) => setInstruction(e.target.value)}
        rows={3}
        placeholder="Ex.: troque a cor primária para azul-marinho, aumente o tamanho da fonte do título e adicione meu telefone (11) 3000-0000 no rodapé."
        disabled={disabled || applying}
        className="w-full resize-none rounded-md border border-border/70 bg-background/60 px-3 py-2.5 text-[13px] leading-relaxed text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-foreground/40 disabled:opacity-60"
        maxLength={1500}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault()
            if (canSubmit) void applyEdit(instruction.trim())
          }
        }}
      />

      <div className="flex flex-wrap items-center gap-1.5">
        {QUICK_INSTRUCTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => setInstruction(q)}
            disabled={disabled || applying}
            className="rounded-full border border-border/70 bg-background/40 px-2.5 py-1 text-[10.5px] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-50"
          >
            {q.length > 48 ? q.slice(0, 45) + "…" : q}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="text-[10.5px] uppercase tracking-[0.18em] text-muted-foreground">
          {instruction.length}/1500
        </p>
        <button
          type="button"
          onClick={() => void applyEdit(instruction.trim())}
          disabled={!canSubmit}
          className="inline-flex h-9 items-center gap-2 rounded-full bg-foreground px-4 text-[11.5px] font-medium uppercase tracking-[0.14em] text-background transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {applying ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Aplicando…
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5" />
              Aplicar com IA
            </>
          )}
        </button>
      </div>
    </section>
  )
}
