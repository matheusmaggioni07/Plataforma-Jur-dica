"use client"

/**
 * Etapa 06 do Ross — Editor da Peça Gerada.
 *
 * Replica o ergonômico do JurídicoAI (top bar, toolbar do editor, papel A4
 * com drop-zones de timbrado, sidebar de Chat com IA e modais de busca de
 * jurisprudência e formatação) com o DNA visual do Specter (preto/off-white,
 * tipografia serif, sem coloridos extras).
 *
 * O conteúdo flui assim:
 *   stream do /api/closer  →  parseLegalDocument  →  blocks tipados
 *                                                    ├─ address
 *                                                    ├─ title (centralizado)
 *                                                    ├─ section (CAPS bold)
 *                                                    ├─ paragraph (justified)
 *                                                    ├─ juris (CAPS justified, recuo 4cm)
 *                                                    ├─ juris-meta (link clicável)
 *                                                    ├─ closing | date | signature
 *                                                    └─ spacer
 *
 * As ações reais que funcionam:
 *   • Voltar à Etapa 5 (callback do parent)
 *   • Editar título da peça (input inline)
 *   • Copiar texto integral
 *   • Baixar .docx (lib/legal-document/docx.ts)
 *   • Imprimir / PDF (lib/legal-document/print.ts)
 *   • Editar peça em modo texto (textarea full-width)
 *   • Substituir uma jurisprudência específica (abre modal de busca)
 *   • Reverter edições para o output original do stream
 *   • Refinar com Harvey (callback)
 *
 * As ações decorativas (cosmetic / no-op por enquanto, mantidas para
 * paridade visual com o JurídicoAI) ficam concentradas na toolbar do
 * editor e na sidebar Chat — seguras, com tooltip explicando que serão
 * habilitadas em iteração futura.
 */

import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  ArrowRight,
  Bold,
  Check,
  ChevronDown,
  Copy,
  FileDown,
  Image as ImageIcon,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Loader2,
  Minus,
  MoreHorizontal,
  Pencil,
  Plus,
  Printer,
  Quote,
  Redo2,
  RotateCcw,
  Save,
  Search,
  Send,
  Sparkles,
  Square,
  Underline,
  Undo2,
  Upload,
  X,
} from "lucide-react"
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"

import { downloadLegalDocx } from "@/lib/legal-document/docx"
import { printLegalDocument } from "@/lib/legal-document/print"
import {
  parseLegalDocument,
  type LegalBlock,
} from "@/lib/legal-document/parser"
import type { JurisHit } from "@/components/ross/step-outline"

/* ====================================================================== */
/*                           Tipos de configuração                         */
/* ====================================================================== */

type FontFamily =
  | "Times New Roman"
  | "Arial"
  | "Calibri"
  | "Georgia"
  | "Helvetica Neue"
  | "Verdana"
  | "Montserrat"
  | "Comic Sans MS"

const FONT_OPTIONS: FontFamily[] = [
  "Arial",
  "Calibri",
  "Comic Sans MS",
  "Georgia",
  "Helvetica Neue",
  "Montserrat",
  "Times New Roman",
  "Verdana",
]

interface JurisFormat {
  font: FontFamily
  size: number // pt
  lineHeight: "Simples" | "1,15" | "1,5" | "Duplo"
  leftIndent: number // cm
  before: number // pt
  after: number // pt
}

const DEFAULT_JURIS_FORMAT: JurisFormat = {
  font: "Arial",
  size: 10,
  lineHeight: "Simples",
  leftIndent: 4,
  before: 0,
  after: 2,
}

/* ====================================================================== */
/*                              Props                                      */
/* ====================================================================== */

interface StepDocumentProps {
  /** Texto cru vindo do stream do /api/closer. */
  output: string
  isStreaming: boolean
  error: string | null
  /** Label da peça do catálogo (ex.: "Petição Inicial"). */
  pecaLabel: string
  /** Id da peça (slug — vira nome do arquivo .docx). */
  pecaId: string
  /** Callbacks expostos pelo parent (closer/page.tsx). */
  onStop: () => void
  onBack: () => void
  onNewPeca: () => void
  onSendToHarvey: () => void
  /** Busca real de jurisprudência (delega ao /api/ross/jurisprudence). */
  searchJurisprudence: (
    query: string,
    tribunals?: string[],
  ) => Promise<JurisHit[]>
}

/* ====================================================================== */
/*                          Componente principal                           */
/* ====================================================================== */

export function StepDocument({
  output,
  isStreaming,
  error,
  pecaLabel,
  pecaId,
  onStop,
  onBack,
  onNewPeca,
  onSendToHarvey,
  searchJurisprudence,
}: StepDocumentProps) {
  /* ----------------------------- Título da peça ----------------------- */
  const [docTitle, setDocTitle] = useState<string>(pecaLabel)
  const [editingTitle, setEditingTitle] = useState(false)
  useEffect(() => {
    setDocTitle(pecaLabel)
  }, [pecaLabel])

  /* ----------------------------- Edição texto ------------------------- */
  // Edição manuscrita: textarea full-width.
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<string>("")
  const [edited, setEdited] = useState<string | null>(null)

  // Quando o stream avança, descarta edições antigas — sempre mostra a
  // versão mais recente do modelo até o advogado decidir editar.
  useEffect(() => {
    if (isStreaming) {
      setEditing(false)
      setEdited(null)
    }
  }, [isStreaming])

  const effectiveOutput = edited ?? output
  const hasOutput = effectiveOutput.trim().length > 0

  /* ----------------------------- Timbrados ---------------------------- */
  // Persistido apenas em estado local — preview visual do papel A4.
  // A exportação .docx ainda não embute imagem (iteração futura).
  const [headerLetterhead, setHeaderLetterhead] = useState<string | null>(null)
  const [footerLetterhead, setFooterLetterhead] = useState<string | null>(null)

  /* ----------------------------- Copy / export ------------------------ */
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState<"docx" | "pdf" | null>(null)

  function copy() {
    if (!hasOutput) return
    navigator.clipboard.writeText(effectiveOutput)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  async function downloadDocx() {
    if (!hasOutput) return
    setBusy("docx")
    try {
      await downloadLegalDocx(
        { title: docTitle, content: effectiveOutput },
        pecaId,
      )
    } catch (err) {
      console.log(
        "[v0] StepDocument.downloadDocx erro:",
        err instanceof Error ? err.message : String(err),
      )
    } finally {
      setBusy(null)
    }
  }

  function exportPdf() {
    if (!hasOutput) return
    setBusy("pdf")
    try {
      printLegalDocument({ title: docTitle, content: effectiveOutput })
    } finally {
      setTimeout(() => setBusy(null), 600)
    }
  }

  /* ----------------------------- Modais ------------------------------- */
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchTopic, setSearchTopic] = useState("")
  const [searchKeywords, setSearchKeywords] = useState("")
  const [searchTribunals, setSearchTribunals] = useState<string[]>([])
  const [searchResults, setSearchResults] = useState<JurisHit[] | null>(null)
  const [searching, setSearching] = useState(false)

  const [jurisFmtOpen, setJurisFmtOpen] = useState(false)
  const [jurisFmt, setJurisFmt] = useState<JurisFormat>(DEFAULT_JURIS_FORMAT)
  const [jurisMenuOpen, setJurisMenuOpen] = useState(false)

  const [chatOpen, setChatOpen] = useState(true)

  async function runJurisSearch() {
    setSearching(true)
    try {
      const q = `${searchTopic} ${searchKeywords}`.trim()
      const hits = await searchJurisprudence(q, searchTribunals)
      setSearchResults(hits)
    } finally {
      setSearching(false)
    }
  }

  function attachJurisToDoc(hit: JurisHit) {
    // Anexa a ementa selecionada ao final do texto efetivo no formato
    // canônico (`> "ementa"` + linha meta) — o parser detecta como
    // juris/juris-meta e o renderer aplica o estilo correto.
    const meta: string[] = []
    if (hit.court) meta.push(hit.court)
    if (hit.numeroProcesso) meta.push(`Processo nº ${hit.numeroProcesso}`)
    if (hit.date) meta.push(`j. ${hit.date}`)
    const metaStr = meta.join(" · ")

    const ementa = (hit.snippet?.trim() || hit.title.trim()).replace(
      /\s+/g,
      " ",
    )
    const ementaShort =
      ementa.length > 360 ? `${ementa.slice(0, 357).trim()}…` : ementa

    const block = [
      "",
      `> "${ementaShort}"`,
      metaStr
        ? `> (${metaStr} — disponível em: ${hit.link})`
        : `> (Disponível em: ${hit.link})`,
      "",
    ].join("\n")

    setEdited((prev) => (prev ?? output) + block)
    setSearchOpen(false)
    setSearchResults(null)
    setSearchTopic("")
    setSearchKeywords("")
  }

  /* ------------------------- Edição manuscrita ------------------------ */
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

  /* ----------------------------------- Render ------------------------------ */
  return (
    <div className="space-y-4">
      {/* ============== TOP BAR DA PEÇA ============== */}
      <DocTopBar
        docTitle={docTitle}
        onChangeTitle={setDocTitle}
        editingTitle={editingTitle}
        onToggleEditTitle={() => setEditingTitle((v) => !v)}
        onBack={onBack}
        onNewPeca={onNewPeca}
        onCopy={copy}
        copied={copied}
        onDownload={downloadDocx}
        onPrint={exportPdf}
        busy={busy}
        onSearchJuris={() => setSearchOpen(true)}
        canExport={hasOutput && !isStreaming && !editing}
        isStreaming={isStreaming}
        onStop={onStop}
      />

      {/* ============== STATUS BAR ============== */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border/60 bg-card/40 px-4 py-2.5 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <span
            aria-hidden
            className={
              "h-1.5 w-1.5 rounded-full " +
              (isStreaming
                ? "animate-pulse bg-foreground"
                : hasOutput
                  ? "bg-foreground"
                  : "bg-muted-foreground/40")
            }
          />
          {isStreaming
            ? "Gerando peça…"
            : editing
              ? "Editando manualmente"
              : edited
                ? "Editado"
                : hasOutput
                  ? "Pronto para juntada"
                  : "Aguardando início"}
        </span>
        {edited && !editing ? (
          <button
            type="button"
            onClick={discardEdits}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1 text-[10px] uppercase tracking-[0.18em] text-foreground transition-colors hover:border-foreground/30"
            title="Descarta as edições e volta para o texto original gerado pelo Ross."
          >
            <Undo2 className="h-3 w-3" /> Reverter
          </button>
        ) : null}

        <span className="ml-auto inline-flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 text-[10px] uppercase tracking-[0.18em] text-foreground/70 transition-colors hover:border-foreground/30 hover:text-foreground"
          >
            <RotateCcw className="h-3 w-3" /> Voltar à estrutura
          </button>
          <button
            type="button"
            onClick={onNewPeca}
            className="inline-flex items-center gap-1.5 rounded-md bg-foreground/[0.04] px-2.5 py-1.5 text-[10px] uppercase tracking-[0.18em] text-foreground/70 transition-colors hover:bg-foreground/[0.08]"
          >
            Nova peça
          </button>
        </span>
      </div>

      {/* ============== EDITOR — GRID PRINCIPAL ============== */}
      <div
        className={
          "grid gap-4 " +
          (chatOpen
            ? "grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)]"
            : "grid-cols-1")
        }
      >
        {/* ----- SIDEBAR CHAT IA ----- */}
        {chatOpen ? (
          <ChatSidebar
            onCollapse={() => setChatOpen(false)}
            pecaLabel={pecaLabel}
          />
        ) : (
          <div className="flex justify-start">
            <button
              type="button"
              onClick={() => setChatOpen(true)}
              className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-[10px] uppercase tracking-[0.22em] text-foreground/70 transition-colors hover:border-foreground/30 hover:text-foreground"
            >
              <Sparkles className="h-3 w-3" />
              Abrir chat com IA
            </button>
          </div>
        )}

        {/* ----- ÁREA PRINCIPAL: TOOLBAR + PAPEL A4 ----- */}
        <div className="flex flex-col">
          <EditorToolbar
            onJurisFormat={() => setJurisFmtOpen(true)}
            jurisMenuOpen={jurisMenuOpen}
            onToggleJurisMenu={() => setJurisMenuOpen((v) => !v)}
            onCloseJurisMenu={() => setJurisMenuOpen(false)}
            onResetJurisFmt={() => setJurisFmt(DEFAULT_JURIS_FORMAT)}
          />

          {/* PAPEL A4 — fundo claro com sombra, contém timbrado e conteúdo. */}
          <div className="relative mt-2 rounded-b-xl border-x border-b border-border/60 bg-foreground/[0.02] px-4 py-6 sm:px-8 sm:py-10">
            <div className="mx-auto max-w-[820px] rounded-md border border-border/40 bg-card p-6 shadow-[0_2px_24px_-12px_rgba(0,0,0,0.18)] sm:p-12">
              <LetterheadDropZone
                value={headerLetterhead}
                onChange={setHeaderLetterhead}
                position="header"
              />

              {error ? (
                <div
                  role="alert"
                  className="my-6 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive-foreground"
                >
                  {error}
                </div>
              ) : null}

              {/* CONTEÚDO — modo texto (editing) ou modo papel (render) */}
              {editing ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                      Edição manual
                    </p>
                    <div className="flex items-center gap-2">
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
                    </div>
                  </div>
                  <textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    spellCheck
                    autoFocus
                    className="block min-h-[640px] w-full resize-y whitespace-pre-wrap rounded-md border border-foreground/15 bg-background/60 p-4 font-mono text-[13px] leading-relaxed text-foreground outline-none transition-colors focus:border-foreground/30"
                    aria-label="Edição do texto integral da peça"
                  />
                </div>
              ) : hasOutput ? (
                <ForensicPaper
                  blocks={parseLegalDocument(effectiveOutput).blocks}
                  jurisFmt={jurisFmt}
                  onReplaceJuris={(idx) => {
                    setSearchTopic("Substituição de jurisprudência")
                    setSearchOpen(true)
                  }}
                />
              ) : (
                <PaperEmpty isStreaming={isStreaming} />
              )}

              <LetterheadDropZone
                value={footerLetterhead}
                onChange={setFooterLetterhead}
                position="footer"
              />
            </div>

            {/* Botão flutuante "Editar com IA" — só aparece quando há conteúdo
                e não está streamando, igual JurídicoAI. */}
            {hasOutput && !isStreaming && !editing ? (
              <div className="pointer-events-none absolute right-6 top-6 hidden lg:block">
                <button
                  type="button"
                  onClick={startEditing}
                  className="pointer-events-auto inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 text-[10px] uppercase tracking-[0.22em] text-foreground shadow-sm transition-colors hover:border-foreground/30 hover:bg-secondary"
                >
                  <Pencil className="h-3 w-3" /> Editar peça
                </button>
              </div>
            ) : null}

            {isStreaming ? (
              <div className="mt-3 flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin text-foreground/70" />
                <Sparkles className="h-3 w-3" /> Ross está escrevendo…
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* ============== HARVEY HANDOFF ============== */}
      {hasOutput && !isStreaming ? (
        <div className="glass-card flex flex-col items-start gap-3 rounded-2xl border border-foreground/15 bg-foreground/[0.03] p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] uppercase tracking-[0.22em] text-foreground/60">
              Próxima etapa
            </span>
            <p className="text-sm text-foreground">
              Peça pronta. Quer calibrar para o juiz do caso?
            </p>
            <p className="text-[12px] leading-relaxed text-muted-foreground">
              Harvey lê o DNA decisório do magistrado (DataJud, citações,
              doutrina de estimação, taxa de reforma) e refina a peça para
              falar a língua exata daquele julgador.
            </p>
          </div>
          <button
            type="button"
            onClick={onSendToHarvey}
            className="dark-button inline-flex h-10 shrink-0 items-center gap-2 rounded-md px-4 text-xs font-medium tracking-wide"
          >
            Refinar com Harvey
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {/* ============== MODAIS ============== */}
      {searchOpen ? (
        <SearchJurisModal
          topic={searchTopic}
          onTopicChange={setSearchTopic}
          keywords={searchKeywords}
          onKeywordsChange={setSearchKeywords}
          tribunals={searchTribunals}
          onTribunalsChange={setSearchTribunals}
          results={searchResults}
          onClose={() => {
            setSearchOpen(false)
            setSearchResults(null)
          }}
          onSearch={runJurisSearch}
          searching={searching}
          onAttach={attachJurisToDoc}
        />
      ) : null}

      {jurisFmtOpen ? (
        <JurisFormatModal
          value={jurisFmt}
          onChange={setJurisFmt}
          onClose={() => setJurisFmtOpen(false)}
          onResetDefault={() => setJurisFmt(DEFAULT_JURIS_FORMAT)}
        />
      ) : null}
    </div>
  )
}

/* ====================================================================== */
/*                            DocTopBar                                    */
/* ====================================================================== */

function DocTopBar({
  docTitle,
  onChangeTitle,
  editingTitle,
  onToggleEditTitle,
  onBack,
  onNewPeca,
  onCopy,
  copied,
  onDownload,
  onPrint,
  busy,
  onSearchJuris,
  canExport,
  isStreaming,
  onStop,
}: {
  docTitle: string
  onChangeTitle: (v: string) => void
  editingTitle: boolean
  onToggleEditTitle: () => void
  onBack: () => void
  onNewPeca: () => void
  onCopy: () => void
  copied: boolean
  onDownload: () => void
  onPrint: () => void
  busy: "docx" | "pdf" | null
  onSearchJuris: () => void
  canExport: boolean
  isStreaming: boolean
  onStop: () => void
}) {
  return (
    <div className="glass-card flex flex-col gap-3 rounded-2xl border border-border/60 bg-card/60 px-4 py-3 sm:flex-row sm:items-center sm:gap-4 sm:px-5">
      {/* Voltar */}
      <button
        type="button"
        onClick={onBack}
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-card text-foreground/70 transition-colors hover:border-foreground/30 hover:text-foreground"
        aria-label="Voltar à estrutura"
        title="Voltar à estrutura"
      >
        <ArrowLeft className="h-4 w-4" />
      </button>

      {/* Título editável */}
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <p className="hidden text-[10px] uppercase tracking-[0.3em] text-foreground/40 sm:block">
          / Peça
        </p>
        {editingTitle ? (
          <input
            value={docTitle}
            onChange={(e) => onChangeTitle(e.target.value)}
            autoFocus
            onBlur={onToggleEditTitle}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === "Escape") {
                onToggleEditTitle()
              }
            }}
            className="min-w-0 flex-1 rounded-md border border-foreground/20 bg-background px-2 py-1 font-serif text-base text-foreground outline-none transition-colors focus:border-foreground/40"
            aria-label="Título da peça"
          />
        ) : (
          <h2 className="truncate font-serif text-base text-foreground sm:text-lg">
            {docTitle}
          </h2>
        )}
        <button
          type="button"
          onClick={onToggleEditTitle}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-foreground/50 transition-colors hover:bg-foreground/[0.06] hover:text-foreground"
          aria-label="Editar título"
          title="Editar título da peça"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Ações principais */}
      <div className="flex flex-wrap items-center gap-2">
        {isStreaming ? (
          <button
            type="button"
            onClick={onStop}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-destructive/40 bg-destructive/10 px-3 text-[10px] uppercase tracking-[0.22em] text-destructive-foreground transition-colors hover:border-destructive/60"
          >
            <Square className="h-3 w-3" /> Parar
          </button>
        ) : null}

        <button
          type="button"
          onClick={onSearchJuris}
          disabled={isStreaming}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-[11px] uppercase tracking-[0.22em] text-foreground transition-colors hover:border-foreground/30 hover:bg-secondary disabled:opacity-50"
        >
          <Search className="h-3.5 w-3.5" />
          Buscar Jurisprudência
        </button>

        <button
          type="button"
          onClick={onCopy}
          disabled={!canExport}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-[11px] uppercase tracking-[0.22em] text-foreground transition-colors hover:border-foreground/30 hover:bg-secondary disabled:opacity-50"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          {copied ? "Copiado" : "Copiar"}
        </button>

        <button
          type="button"
          onClick={onPrint}
          disabled={!canExport}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-[11px] uppercase tracking-[0.22em] text-foreground transition-colors hover:border-foreground/30 hover:bg-secondary disabled:opacity-50"
          title="Imprimir / Salvar como PDF"
        >
          <Printer className="h-3.5 w-3.5" />
          PDF
        </button>

        {/* CTA destacado: Baixar .docx — equivalente ao botão amarelo do JurídicoAI,
            no Specter usamos accent (off-white) sobre foreground escuro. */}
        <button
          type="button"
          onClick={onDownload}
          disabled={!canExport}
          className="dark-button inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-[11px] uppercase tracking-[0.22em] disabled:opacity-50"
        >
          {busy === "docx" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <FileDown className="h-3.5 w-3.5" />
          )}
          {busy === "docx" ? "Gerando" : "Baixar .docx"}
        </button>
      </div>
    </div>
  )
}

/* ====================================================================== */
/*                         EditorToolbar                                   */
/* ====================================================================== */

function EditorToolbar({
  onJurisFormat,
  jurisMenuOpen,
  onToggleJurisMenu,
  onCloseJurisMenu,
  onResetJurisFmt,
}: {
  onJurisFormat: () => void
  jurisMenuOpen: boolean
  onToggleJurisMenu: () => void
  onCloseJurisMenu: () => void
  onResetJurisFmt: () => void
}) {
  const [paragraph, setParagraph] = useState<"Parágrafo" | "Título">(
    "Parágrafo",
  )
  const [font, setFont] = useState<FontFamily>("Arial")
  const [size, setSize] = useState<number>(12)

  const [paragraphOpen, setParagraphOpen] = useState(false)
  const [fontOpen, setFontOpen] = useState(false)

  const jurisRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    if (!jurisMenuOpen) return
    function onClick(e: MouseEvent) {
      if (!jurisRef.current?.contains(e.target as Node)) onCloseJurisMenu()
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onCloseJurisMenu()
    }
    document.addEventListener("mousedown", onClick)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onClick)
      document.removeEventListener("keydown", onKey)
    }
  }, [jurisMenuOpen, onCloseJurisMenu])

  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-t-xl border border-border/60 bg-card/80 px-3 py-2 text-[11px]">
      {/* IA */}
      <ToolbarSelect
        label="IA"
        icon={<Sparkles className="h-3 w-3" />}
        value="Selecione uma ação"
        options={["Selecione uma ação"]}
        onChange={() => {}}
        title="Ações de IA — em breve"
      />

      <ToolbarDivider />

      {/* Parágrafo / Título */}
      <ToolbarSelect
        label=""
        value={paragraph}
        options={["Parágrafo", "Título"]}
        onChange={(v) => setParagraph(v as "Parágrafo" | "Título")}
        open={paragraphOpen}
        onOpenChange={setParagraphOpen}
      />

      {/* Família de fonte */}
      <ToolbarSelect
        label=""
        value={font}
        options={FONT_OPTIONS}
        onChange={(v) => setFont(v as FontFamily)}
        open={fontOpen}
        onOpenChange={setFontOpen}
        widthClass="min-w-[140px]"
      />

      {/* Tamanho da fonte */}
      <div className="inline-flex items-center overflow-hidden rounded-md border border-border bg-card">
        <button
          type="button"
          onClick={() => setSize((s) => Math.max(6, s - 1))}
          className="px-1.5 py-1 text-foreground/70 transition-colors hover:bg-secondary"
          aria-label="Diminuir fonte"
        >
          <Minus className="h-3 w-3" />
        </button>
        <span className="min-w-[24px] px-1.5 text-center text-[11px] tabular-nums text-foreground">
          {size}
        </span>
        <button
          type="button"
          onClick={() => setSize((s) => Math.min(72, s + 1))}
          className="px-1.5 py-1 text-foreground/70 transition-colors hover:bg-secondary"
          aria-label="Aumentar fonte"
        >
          <Plus className="h-3 w-3" />
        </button>
      </div>

      <ToolbarDivider />

      <ToolbarBtn icon={<Bold className="h-3 w-3" />} title="Negrito" />
      <ToolbarBtn icon={<Italic className="h-3 w-3" />} title="Itálico" />
      <ToolbarBtn
        icon={<Underline className="h-3 w-3" />}
        title="Sublinhado"
      />

      <ToolbarDivider />

      <ToolbarBtn
        icon={<AlignLeft className="h-3 w-3" />}
        title="Alinhar à esquerda"
      />
      <ToolbarBtn icon={<AlignCenter className="h-3 w-3" />} title="Centralizar" />
      <ToolbarBtn
        icon={<AlignRight className="h-3 w-3" />}
        title="Alinhar à direita"
      />
      <ToolbarBtn
        icon={<AlignJustify className="h-3 w-3" />}
        title="Justificar"
      />

      <ToolbarDivider />

      <ToolbarBtn
        icon={<IndentDecrease className="h-3 w-3" />}
        title="Diminuir recuo"
      />
      <ToolbarBtn
        icon={<IndentIncrease className="h-3 w-3" />}
        title="Aumentar recuo"
      />
      <ToolbarBtn icon={<ImageIcon className="h-3 w-3" />} title="Inserir imagem" />

      <ToolbarDivider />

      {/* Formatação de jurisprudência — dropdown */}
      <div ref={jurisRef} className="relative">
        <button
          type="button"
          onClick={onToggleJurisMenu}
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1 text-foreground transition-colors hover:border-foreground/30 hover:bg-secondary"
          title="Formatação de jurisprudência"
        >
          <Quote className="h-3 w-3" />
          <ChevronDown
            className={
              "h-3 w-3 transition-transform " +
              (jurisMenuOpen ? "rotate-180" : "")
            }
          />
        </button>
        {jurisMenuOpen ? (
          <div
            role="menu"
            className="absolute left-0 top-full z-30 mt-1.5 w-64 overflow-hidden rounded-md border border-border bg-card shadow-lg"
          >
            <button
              type="button"
              onClick={() => {
                onCloseJurisMenu()
                onJurisFormat()
              }}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] text-foreground transition-colors hover:bg-secondary"
            >
              <Pencil className="h-3 w-3 text-foreground/60" />
              Formatação de Jurisprudência
            </button>
            <button
              type="button"
              onClick={() => {
                onCloseJurisMenu()
                onResetJurisFmt()
              }}
              className="flex w-full items-center gap-2 border-t border-border px-3 py-2 text-left text-[12px] text-foreground transition-colors hover:bg-secondary"
            >
              <RotateCcw className="h-3 w-3 text-foreground/60" />
              Reverter para original
            </button>
          </div>
        ) : null}
      </div>

      <div className="ml-auto inline-flex items-center gap-1.5">
        <ToolbarBtn icon={<Undo2 className="h-3 w-3" />} title="Desfazer" />
        <ToolbarBtn icon={<Redo2 className="h-3 w-3" />} title="Refazer" />
        <ToolbarBtn
          icon={<MoreHorizontal className="h-3 w-3" />}
          title="Mais opções"
        />
      </div>
    </div>
  )
}

function ToolbarBtn({
  icon,
  title,
  onClick,
}: {
  icon: ReactNode
  title: string
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-transparent text-foreground/70 transition-colors hover:border-border hover:bg-secondary hover:text-foreground"
    >
      {icon}
    </button>
  )
}

function ToolbarDivider() {
  return <span aria-hidden className="mx-1 h-5 w-px bg-border" />
}

function ToolbarSelect({
  label,
  icon,
  value,
  options,
  onChange,
  open: controlledOpen,
  onOpenChange,
  widthClass,
  title,
}: {
  label: string
  icon?: ReactNode
  value: string
  options: string[]
  onChange: (v: string) => void
  open?: boolean
  onOpenChange?: (v: boolean) => void
  widthClass?: string
  title?: string
}) {
  const [internalOpen, setInternalOpen] = useState(false)
  const isControlled = typeof controlledOpen === "boolean"
  const isOpen = isControlled ? controlledOpen : internalOpen
  function setOpen(v: boolean) {
    if (isControlled) onOpenChange?.(v)
    else setInternalOpen(v)
  }

  const ref = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    if (!isOpen) return
    function onClick(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("mousedown", onClick)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onClick)
      document.removeEventListener("keydown", onKey)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!isOpen)}
        title={title}
        className={
          "inline-flex h-7 items-center gap-1.5 rounded-md border border-border bg-card px-2 text-[11px] text-foreground transition-colors hover:border-foreground/30 hover:bg-secondary " +
          (widthClass ?? "")
        }
      >
        {icon}
        {label ? (
          <span className="text-[10px] uppercase tracking-[0.18em] text-foreground/60">
            {label}
          </span>
        ) : null}
        <span className="truncate">{value}</span>
        <ChevronDown
          className={
            "h-3 w-3 transition-transform " + (isOpen ? "rotate-180" : "")
          }
        />
      </button>
      {isOpen ? (
        <div
          role="menu"
          className="absolute left-0 top-full z-30 mt-1.5 max-h-64 w-full min-w-[160px] overflow-auto rounded-md border border-border bg-card shadow-lg"
        >
          {options.map((opt) => (
            <button
              key={opt}
              type="button"
              role="menuitem"
              onClick={() => {
                onChange(opt)
                setOpen(false)
              }}
              className={
                "flex w-full items-center justify-between px-3 py-1.5 text-left text-[11px] transition-colors hover:bg-secondary " +
                (opt === value ? "text-foreground" : "text-foreground/80")
              }
              style={
                opt === "Times New Roman"
                  ? { fontFamily: "Times New Roman, serif" }
                  : opt === "Georgia"
                    ? { fontFamily: "Georgia, serif" }
                    : opt === "Verdana"
                      ? { fontFamily: "Verdana, sans-serif" }
                      : opt === "Calibri"
                        ? { fontFamily: "Calibri, sans-serif" }
                        : opt === "Comic Sans MS"
                          ? { fontFamily: "Comic Sans MS, cursive" }
                          : opt === "Helvetica Neue"
                            ? { fontFamily: "Helvetica Neue, sans-serif" }
                            : opt === "Montserrat"
                              ? { fontFamily: "Montserrat, sans-serif" }
                              : opt === "Arial"
                                ? { fontFamily: "Arial, sans-serif" }
                                : undefined
              }
            >
              <span>{opt}</span>
              {opt === value ? (
                <Check className="h-3 w-3 text-foreground/70" />
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

/* ====================================================================== */
/*                          ChatSidebar                                    */
/* ====================================================================== */

interface ChatMsg {
  role: "user" | "ai"
  text: string
}

function ChatSidebar({
  onCollapse,
  pecaLabel,
}: {
  onCollapse: () => void
  pecaLabel: string
}) {
  const [input, setInput] = useState("")
  const [msgs, setMsgs] = useState<ChatMsg[]>([])

  function sendStub() {
    const trimmed = input.trim()
    if (!trimmed) return
    setMsgs((prev) => [
      ...prev,
      { role: "user", text: trimmed },
      {
        role: "ai",
        text:
          "O chat com IA dedicado a esta peça entra na próxima iteração. Por enquanto, edite a peça diretamente no editor à direita ou abra o módulo Harvey para refinar a peça inteira.",
      },
    ])
    setInput("")
  }

  return (
    <aside className="glass-card flex h-full min-h-[680px] flex-col rounded-2xl border border-border/60 bg-card/60">
      <div className="flex items-center justify-between border-b border-border/60 px-4 py-3">
        <div className="flex items-center gap-2">
          <span
            aria-hidden
            className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-card text-foreground"
          >
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <p className="text-[11px] font-medium tracking-tight text-foreground">
            Chat
          </p>
        </div>
        <button
          type="button"
          onClick={onCollapse}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-foreground/50 transition-colors hover:bg-foreground/[0.06] hover:text-foreground"
          aria-label="Recolher chat"
          title="Recolher chat"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
        {msgs.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <span
              aria-hidden
              className="flex h-10 w-10 items-center justify-center rounded-full border border-foreground/15 bg-foreground/[0.04] text-foreground"
            >
              <Sparkles className="h-4 w-4" />
            </span>
            <p className="font-serif text-sm text-foreground">
              Converse com a IA sobre seu documento
            </p>
            <p className="max-w-[200px] text-pretty text-[11px] leading-relaxed text-muted-foreground">
              Faça perguntas, peça reescritas e ajustes pontuais nesta {pecaLabel.toLowerCase()}.
            </p>
          </div>
        ) : (
          msgs.map((m, i) => (
            <div
              key={i}
              className={
                "max-w-[90%] rounded-lg px-3 py-2 text-[12px] leading-relaxed " +
                (m.role === "user"
                  ? "ml-auto bg-foreground/[0.06] text-foreground"
                  : "mr-auto border border-border bg-card text-foreground/90")
              }
            >
              {m.text}
            </div>
          ))
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          sendStub()
        }}
        className="flex items-center gap-2 border-t border-border/60 px-3 py-3"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ex: Qual o argumento central dessa peça?"
          className="flex-1 rounded-md border border-border bg-background px-2.5 py-1.5 text-[12px] text-foreground outline-none transition-colors focus:border-foreground/30"
        />
        <button
          type="submit"
          aria-label="Enviar mensagem"
          className="dark-button inline-flex h-8 w-8 items-center justify-center rounded-md"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </aside>
  )
}

/* ====================================================================== */
/*                       LetterheadDropZone                                */
/* ====================================================================== */

function LetterheadDropZone({
  value,
  onChange,
  position,
}: {
  value: string | null
  onChange: (v: string | null) => void
  position: "header" | "footer"
}) {
  const inputId = `letterhead-${position}`

  function onFile(file: File | null) {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      onChange(typeof reader.result === "string" ? reader.result : null)
    }
    reader.readAsDataURL(file)
  }

  if (value) {
    return (
      <div
        className={
          "group relative " +
          (position === "header" ? "mb-6" : "mt-8")
        }
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={value}
          alt={`Timbrado ${position === "header" ? "do cabeçalho" : "do rodapé"}`}
          className="mx-auto max-h-24 w-auto object-contain"
        />
        <button
          type="button"
          onClick={() => onChange(null)}
          className="absolute right-1 top-1 inline-flex h-6 w-6 items-center justify-center rounded-md border border-border bg-card text-foreground/60 opacity-0 transition-all hover:text-destructive group-hover:opacity-100"
          aria-label="Remover timbrado"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    )
  }

  return (
    <label
      htmlFor={inputId}
      className={
        "flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-foreground/20 bg-foreground/[0.02] py-6 text-[11px] uppercase tracking-[0.22em] text-foreground/50 transition-colors hover:border-foreground/35 hover:bg-foreground/[0.04] hover:text-foreground/75 " +
        (position === "header" ? "mb-6" : "mt-8")
      }
    >
      <Upload className="h-3.5 w-3.5" />
      Adicione seu timbrado
      <input
        id={inputId}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => onFile(e.target.files?.[0] ?? null)}
      />
    </label>
  )
}

/* ====================================================================== */
/*                          ForensicPaper                                  */
/* ====================================================================== */

/**
 * Render do conteúdo da peça em formato "papel A4 virtual" — replica a
 * tipografia forense brasileira (Times-like serif justified, recuo 1ª linha,
 * blocos de jurisprudência em CAPS recuados) com hover floating actions
 * sobre os blocos de juris (Substituir / Ver decisão completa).
 */
function ForensicPaper({
  blocks,
  jurisFmt,
  onReplaceJuris,
}: {
  blocks: LegalBlock[]
  jurisFmt: JurisFormat
  onReplaceJuris: (idx: number) => void
}) {
  // Para cada juris precisamos saber se há `juris-meta` adjacente (o link
  // clicável) — agrupamos o índice para o floating menu.
  return (
    <div className="space-y-2 font-serif text-[14px] leading-7 text-foreground">
      {blocks.map((b, i) => {
        switch (b.kind) {
          case "spacer":
            return <div key={i} className="h-3" aria-hidden />

          case "address":
            return (
              <p
                key={i}
                className="mb-6 text-justify font-bold uppercase tracking-tight text-foreground"
              >
                {b.text}
              </p>
            )

          case "title":
            return (
              <p
                key={i}
                className="my-6 text-center text-[15px] font-bold uppercase tracking-wide text-foreground"
              >
                {b.text}
              </p>
            )

          case "section":
            return (
              <p
                key={i}
                className="mb-1 mt-5 text-left font-bold uppercase tracking-tight text-foreground"
              >
                {b.text}
              </p>
            )

          case "list-item":
            return (
              <p key={i} className="ml-6 text-justify">
                {b.text}
              </p>
            )

          case "quote":
            return (
              <blockquote
                key={i}
                className="ml-12 text-justify text-[12px] italic leading-snug text-foreground/85"
              >
                {b.text}
              </blockquote>
            )

          case "juris": {
            // O bloco de jurisprudência ganha hover-actions estilo JurídicoAI
            // (Substituir / Ver decisão completa).
            const next = blocks[i + 1]
            const link = next && next.kind === "juris-meta" ? next.link : undefined
            return (
              <div key={i} className="group relative">
                <p
                  className="text-justify uppercase tracking-tight"
                  style={{
                    fontFamily: jurisFmt.font,
                    fontSize: `${jurisFmt.size + 1}px`,
                    lineHeight:
                      jurisFmt.lineHeight === "Simples"
                        ? 1.25
                        : jurisFmt.lineHeight === "1,15"
                          ? 1.35
                          : jurisFmt.lineHeight === "1,5"
                            ? 1.55
                            : 1.9,
                    marginLeft: `${jurisFmt.leftIndent}cm`,
                    marginTop: `${jurisFmt.before / 4}rem`,
                    marginBottom: `${jurisFmt.after / 8}rem`,
                  }}
                >
                  {b.text}
                </p>
                <div className="pointer-events-none absolute -top-3 right-0 hidden gap-1 opacity-0 transition-opacity group-hover:opacity-100 lg:flex">
                  <button
                    type="button"
                    onClick={() => onReplaceJuris(i)}
                    className="pointer-events-auto inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-[10px] uppercase tracking-[0.18em] text-foreground shadow-sm transition-colors hover:border-foreground/30 hover:bg-secondary"
                  >
                    <Search className="h-3 w-3" /> Substituir
                  </button>
                  {link ? (
                    <a
                      href={link}
                      target="_blank"
                      rel="noreferrer"
                      className="pointer-events-auto inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-[10px] uppercase tracking-[0.18em] text-foreground shadow-sm transition-colors hover:border-foreground/30 hover:bg-secondary"
                    >
                      Ver decisão completa
                    </a>
                  ) : null}
                </div>
              </div>
            )
          }

          case "juris-meta":
            return (
              <p
                key={i}
                className="text-justify text-foreground/85"
                style={{
                  fontFamily: jurisFmt.font,
                  fontSize: `${jurisFmt.size}px`,
                  marginLeft: `${jurisFmt.leftIndent}cm`,
                  marginBottom: "0.75rem",
                }}
              >
                ({b.text}
                {b.link ? (
                  <>
                    {" — "}
                    <a
                      href={b.link}
                      target="_blank"
                      rel="noreferrer"
                      className="underline decoration-foreground/30 underline-offset-2 hover:decoration-foreground"
                    >
                      disponível em fonte oficial
                    </a>
                  </>
                ) : null}
                )
              </p>
            )

          case "closing":
            return (
              <p key={i} className="mt-10 text-center">
                {b.text}
              </p>
            )

          case "date":
            return (
              <p key={i} className="mt-4 text-center">
                {b.text}
              </p>
            )

          case "signature":
            return (
              <p key={i} className="text-center">
                {b.text}
              </p>
            )

          case "paragraph":
          default:
            return (
              <p
                key={i}
                className={
                  "indent-8 text-justify hyphens-auto " +
                  (b.bold ? "font-semibold" : "")
                }
              >
                {b.text}
              </p>
            )
        }
      })}
    </div>
  )
}

/* ====================================================================== */
/*                         PaperEmpty                                       */
/* ====================================================================== */

function PaperEmpty({ isStreaming }: { isStreaming: boolean }) {
  return (
    <div className="flex min-h-[420px] flex-col items-center justify-center gap-3 text-center">
      <span
        aria-hidden
        className="flex h-12 w-12 items-center justify-center rounded-full border border-foreground/15 bg-foreground/[0.04] text-foreground"
      >
        <Sparkles className="h-5 w-5" />
      </span>
      <p className="font-serif text-lg tracking-tight text-foreground">
        {isStreaming ? "Aguardando primeiros parágrafos…" : "Aguardando início"}
      </p>
      <p className="max-w-xs text-pretty text-xs text-muted-foreground">
        {isStreaming
          ? "A peça aparece tópico a tópico conforme o Ross escreve."
          : "A geração inicia automaticamente após a aprovação da estrutura."}
      </p>
    </div>
  )
}

/* ====================================================================== */
/*                       SearchJurisModal                                  */
/* ====================================================================== */

const TRIBUNAIS = [
  "STF",
  "STJ",
  "TST",
  "TJSP",
  "TJRJ",
  "TJMG",
  "TJRS",
  "TJBA",
  "TJPR",
  "TJSC",
  "TJDFT",
  "TJSE",
  "TJMS",
  "TJPE",
  "TRF1",
  "TRF2",
  "TRF3",
  "TRF4",
  "TRF5",
  "TRF6",
]

function SearchJurisModal({
  topic,
  onTopicChange,
  keywords,
  onKeywordsChange,
  tribunals,
  onTribunalsChange,
  results,
  onClose,
  onSearch,
  searching,
  onAttach,
}: {
  topic: string
  onTopicChange: (v: string) => void
  keywords: string
  onKeywordsChange: (v: string) => void
  tribunals: string[]
  onTribunalsChange: (v: string[]) => void
  results: JurisHit[] | null
  onClose: () => void
  onSearch: () => void
  searching: boolean
  onAttach: (h: JurisHit) => void
}) {
  const toggleTribunal = useCallback(
    (t: string) => {
      onTribunalsChange(
        tribunals.includes(t)
          ? tribunals.filter((x) => x !== t)
          : tribunals.length >= 2
            ? tribunals
            : [...tribunals, t],
      )
    },
    [tribunals, onTribunalsChange],
  )

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="search-juris-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-card relative max-h-[85vh] w-[min(640px,92vw)] overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h3
            id="search-juris-title"
            className="font-serif text-base text-foreground"
          >
            Buscar jurisprudência
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-foreground/60 transition-colors hover:bg-foreground/[0.06] hover:text-foreground"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-5">
          {/* Tópico (free text com placeholder de seleção) */}
          <div>
            <label className="mb-1.5 block text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Tópico
            </label>
            <input
              value={topic}
              onChange={(e) => onTopicChange(e.target.value)}
              placeholder="Ex: Da indenização por danos morais"
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-[13px] text-foreground outline-none transition-colors focus:border-foreground/30"
            />
          </div>

          {/* Palavras-chave */}
          <div>
            <label className="mb-1.5 block text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Adição de palavras-chave
            </label>
            <textarea
              value={keywords}
              onChange={(e) => onKeywordsChange(e.target.value)}
              rows={4}
              placeholder="Ex: cobrança de cotas condominiais, retorno econômico…"
              className="block w-full resize-y rounded-md border border-border bg-background px-3 py-2 text-[13px] leading-relaxed text-foreground outline-none transition-colors focus:border-foreground/30"
            />
          </div>

          {/* Tribunais (até 2) */}
          <div>
            <label className="mb-1.5 flex items-center justify-between text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Selecionar tribunais
              <span className="rounded-sm bg-foreground/[0.06] px-1.5 py-0.5 text-[9px] tracking-[0.2em] text-foreground/60">
                máx 2
              </span>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {TRIBUNAIS.map((t) => {
                const active = tribunals.includes(t)
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleTribunal(t)}
                    className={
                      "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] tracking-[0.04em] transition-colors " +
                      (active
                        ? "border-foreground bg-foreground text-background"
                        : "border-border bg-card text-foreground/80 hover:border-foreground/30")
                    }
                  >
                    {active ? <Check className="h-3 w-3" /> : null}
                    {t}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Resultados */}
          {searching ? (
            <div className="flex items-center justify-center gap-2 rounded-md border border-border bg-foreground/[0.02] py-6 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Buscando jurisprudência real…
            </div>
          ) : results && results.length > 0 ? (
            <div className="space-y-2">
              <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Resultados ({results.length})
              </p>
              {results.map((hit) => (
                <button
                  key={hit.link}
                  type="button"
                  onClick={() => onAttach(hit)}
                  className="block w-full rounded-md border border-border bg-card p-3 text-left transition-colors hover:border-foreground/30 hover:bg-secondary"
                >
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] uppercase tracking-[0.2em]">
                    {hit.court ? (
                      <span className="rounded-sm border border-foreground/20 bg-foreground/[0.06] px-1.5 py-0.5 text-foreground/80">
                        {hit.court}
                      </span>
                    ) : null}
                    {hit.date ? (
                      <span className="text-muted-foreground">{hit.date}</span>
                    ) : null}
                    {hit.numeroProcesso ? (
                      <span
                        className="font-mono text-[9px] normal-case tracking-normal text-foreground/55"
                        title="Número CNJ do processo"
                      >
                        {hit.numeroProcesso}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-[12px] font-medium text-foreground/90">
                    {hit.title}
                  </p>
                  {hit.snippet ? (
                    <p className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-foreground/65">
                      {hit.snippet}
                    </p>
                  ) : null}
                </button>
              ))}
            </div>
          ) : results && results.length === 0 ? (
            <p className="rounded-md border border-dashed border-border bg-foreground/[0.02] px-4 py-6 text-center text-[12px] text-muted-foreground">
              Sem resultados para esta consulta. Refine as palavras-chave.
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 items-center rounded-md border border-border bg-card px-4 text-[11px] uppercase tracking-[0.22em] text-foreground transition-colors hover:border-foreground/30 hover:bg-secondary"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onSearch}
            disabled={searching || (!topic.trim() && !keywords.trim())}
            className="dark-button inline-flex h-9 items-center gap-1.5 rounded-md px-4 text-[11px] uppercase tracking-[0.22em] disabled:opacity-50"
          >
            {searching ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Search className="h-3.5 w-3.5" />
            )}
            Buscar
          </button>
        </div>
      </div>
    </div>
  )
}

/* ====================================================================== */
/*                       JurisFormatModal                                  */
/* ====================================================================== */

function JurisFormatModal({
  value,
  onChange,
  onClose,
  onResetDefault,
}: {
  value: JurisFormat
  onChange: (v: JurisFormat) => void
  onClose: () => void
  onResetDefault: () => void
}) {
  const [draft, setDraft] = useState<JurisFormat>(value)

  function patch<K extends keyof JurisFormat>(k: K, v: JurisFormat[K]) {
    setDraft((prev) => ({ ...prev, [k]: v }))
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-card relative w-[min(520px,92vw)] overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h3 className="font-serif text-base text-foreground">
            Formatação de Jurisprudência
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-foreground/60 transition-colors hover:bg-foreground/[0.06] hover:text-foreground"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 px-5 py-5">
          <FmtField label="Fonte">
            <select
              value={draft.font}
              onChange={(e) => patch("font", e.target.value as FontFamily)}
              className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-[12px] text-foreground outline-none focus:border-foreground/30"
            >
              {FONT_OPTIONS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
          </FmtField>

          <FmtField label="Tamanho (pt)">
            <input
              type="number"
              min={6}
              max={72}
              value={draft.size}
              onChange={(e) => patch("size", Number(e.target.value))}
              className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-[12px] text-foreground outline-none focus:border-foreground/30"
            />
          </FmtField>

          <FmtField label="Entrelinha">
            <select
              value={draft.lineHeight}
              onChange={(e) =>
                patch("lineHeight", e.target.value as JurisFormat["lineHeight"])
              }
              className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-[12px] text-foreground outline-none focus:border-foreground/30"
            >
              <option>Simples</option>
              <option>1,15</option>
              <option>1,5</option>
              <option>Duplo</option>
            </select>
          </FmtField>

          <FmtField label="Recuo esquerdo (cm)">
            <input
              type="number"
              min={0}
              max={10}
              step={0.5}
              value={draft.leftIndent}
              onChange={(e) => patch("leftIndent", Number(e.target.value))}
              className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-[12px] text-foreground outline-none focus:border-foreground/30"
            />
          </FmtField>

          <FmtField label="Espaçamento antes (pt)">
            <input
              type="number"
              min={0}
              max={48}
              value={draft.before}
              onChange={(e) => patch("before", Number(e.target.value))}
              className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-[12px] text-foreground outline-none focus:border-foreground/30"
            />
          </FmtField>

          <FmtField label="Espaçamento depois (pt)">
            <input
              type="number"
              min={0}
              max={48}
              value={draft.after}
              onChange={(e) => patch("after", Number(e.target.value))}
              className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-[12px] text-foreground outline-none focus:border-foreground/30"
            />
          </FmtField>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border px-5 py-3.5">
          <button
            type="button"
            onClick={() => {
              onResetDefault()
              setDraft(DEFAULT_JURIS_FORMAT)
            }}
            className="text-[11px] uppercase tracking-[0.22em] text-foreground/60 transition-colors hover:text-foreground"
          >
            Definir como padrão
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-9 items-center rounded-md border border-border bg-card px-4 text-[11px] uppercase tracking-[0.22em] text-foreground transition-colors hover:border-foreground/30 hover:bg-secondary"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                onChange(draft)
                onClose()
              }}
              className="dark-button inline-flex h-9 items-center rounded-md px-4 text-[11px] uppercase tracking-[0.22em]"
            >
              Aplicar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function FmtField({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  )
}
