"use client"

import {
  Check,
  ChevronDown,
  Copy,
  FileText,
  FileType,
  Loader2,
  Pencil,
  Printer,
  Save,
  Sparkles,
  Undo2,
} from "lucide-react"
import { useEffect, useRef, useState } from "react"

import { downloadLegalDocx } from "@/lib/legal-document/docx"
import { printLegalDocument } from "@/lib/legal-document/print"

interface ToolOutputProps {
  output: string
  isStreaming: boolean
  error: string | null
  emptyTitle: string
  emptyDescription: string
  /**
   * Base do nome de arquivo, sem extensão. Os exportadores acrescentam
   * a extensão correta (.pdf é gerado pelo diálogo do navegador, então
   * usamos esse nome só como sugestão de título da janela; o .docx
   * usa o nome direto). Mantemos compat com a prop antiga `filename`.
   */
  filename?: string
  /**
   * Título humano exibido no <title> da janela de impressão e nos
   * metadados do .docx (Word mostra no recente, e impressoras usam).
   */
  documentTitle?: string
}

export function ToolOutput({
  output,
  isStreaming,
  error,
  emptyTitle,
  emptyDescription,
  filename = "specter",
  documentTitle,
}: ToolOutputProps) {
  const [copied, setCopied] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [busy, setBusy] = useState<"docx" | "pdf" | "txt" | null>(null)
  const exportRef = useRef<HTMLDivElement | null>(null)

  /**
   * Edição manual da peça gerada — espelha o editor final do JurídicoAI:
   * quando o stream termina, o advogado pode clicar em "Editar" e ajustar
   * o texto inteiro. As exportações usam sempre o texto efetivo (editado
   * se houver, senão o original).
   */
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<string>("")
  /** Texto efetivo usado para copiar/exportar — edited se existir, senão output. */
  const [edited, setEdited] = useState<string | null>(null)

  // Quando o output muda durante streaming, descarta qualquer edição antiga
  // para o advogado sempre ver a versão mais recente do modelo até decidir editar.
  useEffect(() => {
    if (isStreaming) {
      setEditing(false)
      setEdited(null)
    }
  }, [isStreaming])

  const effectiveOutput = edited ?? output
  const hasOutput = effectiveOutput.trim().length > 0
  const exportDisabled = !hasOutput || isStreaming || busy !== null || editing
  const baseFilename = filename.replace(/\.(txt|pdf|docx)$/i, "")
  const docTitle = documentTitle?.trim() || baseFilename

  // Fecha o dropdown ao clicar fora ou pressionar Esc
  useEffect(() => {
    if (!exportOpen) return
    function onClick(e: MouseEvent) {
      if (!exportRef.current) return
      if (!exportRef.current.contains(e.target as Node)) setExportOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setExportOpen(false)
    }
    document.addEventListener("mousedown", onClick)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onClick)
      document.removeEventListener("keydown", onKey)
    }
  }, [exportOpen])

  function copy() {
    if (!effectiveOutput) return
    navigator.clipboard.writeText(effectiveOutput)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  function downloadTxt() {
    if (!effectiveOutput) return
    const blob = new Blob([effectiveOutput], { type: "text/plain;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${baseFilename}.txt`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  async function exportDocx() {
    if (!effectiveOutput) return
    setBusy("docx")
    setExportOpen(false)
    try {
      await downloadLegalDocx(
        { title: docTitle, content: effectiveOutput },
        baseFilename,
      )
    } catch (err) {
      console.log(
        "[v0] erro ao gerar .docx:",
        err instanceof Error ? err.message : String(err),
      )
    } finally {
      setBusy(null)
    }
  }

  function exportPdf() {
    if (!effectiveOutput) return
    setBusy("pdf")
    setExportOpen(false)
    try {
      const opened = printLegalDocument({
        title: docTitle,
        content: effectiveOutput,
      })
      if (!opened) {
        console.log(
          "[v0] popup bloqueado — peça pode ser baixada como Word ou Texto.",
        )
      }
    } finally {
      // Solta o estado depois de um curto delay — a janela de impressão
      // assume o foco em outro contexto e o botão volta a ficar disponível.
      setTimeout(() => setBusy(null), 600)
    }
  }

  function exportTxt() {
    if (!effectiveOutput) return
    setBusy("txt")
    setExportOpen(false)
    try {
      downloadTxt()
    } finally {
      setBusy(null)
    }
  }

  function startEditing() {
    setDraft(effectiveOutput)
    setEditing(true)
  }

  function saveEditing() {
    setEdited(draft)
    setEditing(false)
  }

  function cancelEditing() {
    setEditing(false)
    setDraft("")
  }

  function discardEdits() {
    setEdited(null)
  }

  return (
    <div className="glass-card relative flex h-full min-h-[480px] flex-col overflow-hidden rounded-2xl">
      {/* Toolbar */}
      <div className="flex items-center justify-between border-b border-border/60 px-5 py-3">
        <div className="flex items-center gap-2">
          <span
            aria-hidden
            className={
              "h-1.5 w-1.5 rounded-full " +
              (isStreaming
                ? "bg-foreground animate-pulse"
                : hasOutput
                  ? "bg-foreground"
                  : "bg-muted-foreground/40")
            }
          />
          <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            {isStreaming
              ? "Gerando…"
              : editing
                ? "Editando peça"
                : edited
                  ? "Editado"
                  : hasOutput
                    ? "Pronto para juntada"
                    : "Aguardando comando"}
          </span>
          {edited && !editing ? (
            <button
              type="button"
              onClick={discardEdits}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1 text-[10px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
              title="Descarta as edições e volta para o texto original gerado pelo Ross."
            >
              <Undo2 className="h-3 w-3" /> Reverter
            </button>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          {/* Editar — modo manuscrito do advogado, igual ao editor do JurídicoAI */}
          {editing ? (
            <>
              <button
                type="button"
                onClick={cancelEditing}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 text-[10px] uppercase tracking-[0.18em] text-foreground transition-colors hover:border-foreground/30 hover:bg-secondary"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={saveEditing}
                className="dark-button inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[10px] uppercase tracking-[0.18em]"
              >
                <Save className="h-3 w-3" /> Salvar edição
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={startEditing}
              disabled={!hasOutput || isStreaming}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 text-[10px] uppercase tracking-[0.18em] text-foreground transition-colors hover:border-foreground/30 hover:bg-secondary disabled:opacity-50"
            >
              <Pencil className="h-3 w-3" /> Editar
            </button>
          )}

          <button
            type="button"
            onClick={copy}
            disabled={!hasOutput || isStreaming || editing}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 text-[10px] uppercase tracking-[0.18em] text-foreground transition-colors hover:border-foreground/30 hover:bg-secondary disabled:opacity-50"
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            {copied ? "Copiado" : "Copiar"}
          </button>

          {/* Dropdown de exportação */}
          <div ref={exportRef} className="relative">
            <button
              type="button"
              onClick={() => setExportOpen((v) => !v)}
              disabled={exportDisabled}
              aria-haspopup="menu"
              aria-expanded={exportOpen}
              className="dark-button inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[10px] uppercase tracking-[0.18em] disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <FileText className="h-3 w-3" />
              )}
              {busy === "docx"
                ? "Gerando Word"
                : busy === "pdf"
                  ? "Imprimindo"
                  : busy === "txt"
                    ? "Salvando"
                    : "Exportar"}
              <ChevronDown
                className={
                  "h-3 w-3 transition-transform " +
                  (exportOpen ? "rotate-180" : "")
                }
              />
            </button>

            {exportOpen ? (
              <div
                role="menu"
                className="absolute right-0 top-full z-30 mt-2 w-64 overflow-hidden rounded-md border border-border bg-card shadow-lg"
              >
                <ExportItem
                  icon={<FileType className="h-3.5 w-3.5" />}
                  title="Microsoft Word (.docx)"
                  hint="Times New Roman 12pt · 1,5 entrelinhas · margens ABNT"
                  onClick={exportDocx}
                />
                <ExportItem
                  icon={<Printer className="h-3.5 w-3.5" />}
                  title="PDF / Imprimir"
                  hint="Diálogo do navegador · A4 com formatação forense"
                  onClick={exportPdf}
                />
                <ExportItem
                  icon={<FileText className="h-3.5 w-3.5" />}
                  title="Texto puro (.txt)"
                  hint="Sem formatação · cópia rápida"
                  onClick={exportTxt}
                />
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-6 font-mono text-[13px] leading-relaxed text-foreground">
        {error ? (
          <div
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive-foreground"
          >
            {error}
          </div>
        ) : editing ? (
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            spellCheck
            autoFocus
            className="block h-full min-h-[420px] w-full resize-none whitespace-pre-wrap rounded-md border border-foreground/15 bg-background/60 p-4 font-mono text-[13px] leading-relaxed text-foreground outline-none transition-colors focus:border-foreground/30"
            aria-label="Edição do texto da peça"
          />
        ) : hasOutput ? (
          <pre className="whitespace-pre-wrap font-mono">{effectiveOutput}</pre>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <span
              aria-hidden
              className="flex h-12 w-12 items-center justify-center rounded-full border border-foreground/15 bg-foreground/[0.04] text-foreground"
            >
              <Sparkles className="h-5 w-5" />
            </span>
            <p className="font-serif text-lg tracking-tight text-foreground">
              {emptyTitle}
            </p>
            <p className="max-w-xs text-pretty text-xs text-muted-foreground">
              {emptyDescription}
            </p>
          </div>
        )}
        {isStreaming && hasOutput && !editing ? (
          <span
            aria-hidden
            className="ml-0.5 inline-block h-4 w-2 -translate-y-0.5 animate-pulse bg-foreground align-middle"
          />
        ) : null}
      </div>

      {/* Streaming bar */}
      {isStreaming ? (
        <div className="flex items-center gap-2 border-t border-border bg-secondary/60 px-5 py-2.5 text-[10px] uppercase tracking-[0.22em] text-foreground">
          <Loader2 className="h-3 w-3 animate-spin text-foreground/70" />
          Inferência em andamento · Streaming token a token
        </div>
      ) : null}
    </div>
  )
}

/* ────────────────────────────────────────────────────────────────────── */
/* Item individual do menu de exportação                                  */
/* ────────────────────────────────────────────────────────────────────── */

function ExportItem({
  icon,
  title,
  hint,
  onClick,
}: {
  icon: React.ReactNode
  title: string
  hint: string
  onClick: () => void | Promise<void>
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="flex w-full items-start gap-3 px-3 py-2.5 text-left transition-colors hover:bg-secondary/70"
    >
      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-border bg-background text-foreground">
        {icon}
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="text-[12px] font-medium tracking-tight text-foreground">
          {title}
        </span>
        <span className="text-[11px] leading-snug text-muted-foreground">
          {hint}
        </span>
      </span>
    </button>
  )
}
