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
  ExternalLink,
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
  useMemo,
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
import { tribunaisByGroup, type Tribunal } from "@/lib/ross/tribunais"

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

  /* ============================================================
   *                EDITOR CONTENT-EDITABLE (WYSIWYG)
   * ============================================================
   *
   * Decisão arquitetural:
   *   - O <div contentEditable> ������ a fonte da verdade visual; o texto
   *     plano `effectiveOutput` permanece como base estrutural (parser,
   *     export DOCX/PDF) para não perder o esqueleto da peça.
   *   - As ações da toolbar usam `document.execCommand`. Sim, é
   *     deprecated no spec mas roda em todos os browsers atuais e é
   *     a opção sem-dependência mais robusta para um editor inline.
   *   - Quando o advogado edita inline (negrito, troca de fonte, etc.),
   *     o `oninput` extrai `innerText` e atualiza `edited` para que
   *     o copy/print/docx peguem o conteúdo atualizado.
   *   - Fonte e tamanho globais do documento são aplicados via
   *     CSS variables (`--doc-font`, `--doc-size`) no container,
   *     mais previsíveis que `execCommand("fontName"|"fontSize")`.
   */
  const editorRef = useRef<HTMLDivElement | null>(null)

  // Estado da toolbar — fonte/tamanho globais do documento e modo do parágrafo.
  const [docFont, setDocFont] = useState<FontFamily>("Arial")
  const [docSize, setDocSize] = useState<number>(12)
  const [paragraphMode, setParagraphMode] = useState<"Parágrafo" | "Título">(
    "Parágrafo",
  )

  // execCommand precisa de styleWithCSS=true para aplicar inline-styles
  // em vez de tags <font> deprecated. Habilitamos no mount.
  useEffect(() => {
    try {
      document.execCommand("styleWithCSS", false, "true")
    } catch {
      /* navegadores muito antigos — seguir adiante */
    }
  }, [])

  // Foca o editor antes de executar o comando para que a seleção seja
  // preservada — e sincroniza a mudança de volta para `edited`.
  const exec = useCallback(
    (command: string, value?: string) => {
      const el = editorRef.current
      if (!el) return
      el.focus()
      try {
        document.execCommand(command, false, value)
      } catch (err) {
        console.log("[v0] exec erro:", command, err)
      }
      // Não atualiza `edited` aqui — onInput cobre.
    },
    [],
  )

  // Captura mudanças do contentEditable e converte em texto plano para
  // os exporters (docx/pdf) e copy. O estado HTML fica vivo no DOM.
  //
  // Também emite o CustomEvent `specter:peca-edited` para que páginas
  // que abrem o editor em modo standalone (ex.: /dashboard/peca/[id])
  // possam fazer auto-save. Dentro do fluxo normal do Ross ninguém
  // escuta, então o broadcast é gratuito.
  const handleEditorInput = useCallback(() => {
    const el = editorRef.current
    if (!el) return
    // Preserva quebras de bloco como duplas-newlines, listas como newlines.
    const blocks = Array.from(el.querySelectorAll<HTMLElement>(":scope > *"))
    const text =
      blocks.length > 0
        ? blocks
            .map((b) => (b.innerText ?? "").trim())
            .filter(Boolean)
            .join("\n\n")
        : el.innerText ?? ""
    setEdited(text)
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("specter:peca-edited", {
          detail: { text, pecaId },
        }),
      )
    }
  }, [pecaId])

  // Inserir imagem inline (toolbar). Lê o arquivo como dataURL e usa
  // execCommand insertImage para colocar onde estiver o cursor.
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  function onPickImage() {
    fileInputRef.current?.click()
  }
  function onImageChosen(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === "string") {
        exec("insertImage", reader.result)
      }
    }
    reader.readAsDataURL(file)
    // libera o input para permitir escolher a mesma imagem outra vez
    e.target.value = ""
  }

  // Render inicial do editor a partir dos blocos parseados — re-roda
  // sempre que o `effectiveOutput` muda (stream chegando, reset, etc.)
  // mas NÃO quando o usuário edita inline (porque `edited` muda também
  // e cria loop). Usamos um `lastSyncedKey` para quebrar o ciclo.
  const lastSyncedKey = useRef<string>("")
  const blocks = useMemo(
    () => parseLegalDocument(effectiveOutput).blocks,
    [effectiveOutput],
  )
  useEffect(() => {
    const el = editorRef.current
    if (!el) return
    // Chave: tamanho do output + se houve discardEdits.
    const key = `${output.length}::${edited === null ? "src" : "edited"}::${effectiveOutput.length}`
    if (key === lastSyncedKey.current) return

    // Re-renderizamos do zero quando:
    //   - `edited` é null (fonte é o stream — usuário não editou ainda); OU
    //   - `lastSyncedKey.current === ""` (sentinela de "force re-sync"
    //     usada por: discardEdits, saveEditing, attachJurisToDoc).
    //
    // Quando o usuário edita inline (digita no contentEditable), o
    // `lastSyncedKey` está populado com a chave atual e os caminhos
    // acima não disparam — preservamos o DOM dele intacto.
    if (edited === null || lastSyncedKey.current === "") {
      el.innerHTML = renderBlocksToHtml(blocks)
      lastSyncedKey.current = key
    }
  }, [blocks, output, edited, effectiveOutput.length])

  /* ----------------------------- Modais ------------------------------- */
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchTopic, setSearchTopic] = useState("")
  const [searchKeywords, setSearchKeywords] = useState("")
  const [searchTribunals, setSearchTribunals] = useState<string[]>([])
  const [searchResults, setSearchResults] = useState<JurisHit[] | null>(null)
  const [searching, setSearching] = useState(false)
  // Indica que estamos buscando a ementa COMPLETA do hit selecionado no
  // portal oficial — exibe overlay com mensagem "Buscando ementa completa…"
  // dentro do modal de busca para o advogado entender o pequeno delay
  // (geralmente 1-3s; teto de 10s no servidor).
  const [attachingFull, setAttachingFull] = useState(false)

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

  /**
   * Lista de seções existentes no documento — usada pelo modal de busca
   * para oferecer ao advogado a escolha de ONDE inserir a ementa.
   * Derivada dos blocos parseados, não do raw text, garantindo que só
   * vemos seções de verdade (não confundindo com parágrafos em CAIXA).
   */
  const documentSections = useMemo(
    () => blocks.filter((b) => b.kind === "section").map((b) => b.text),
    [blocks],
  )

  /**
   * Insere uma ementa no documento no formato padrão forense brasileiro
   * (Jurídico AI / praxe profissional):
   *
   *   - Texto da ementa em CAIXA ALTA, justificado, recuo 4cm, fonte 10pt
   *     (CSS já configurado em `data-block="juris"`).
   *   - Linha de metadados na sequência: `(Tribunal, Processo nº ...,
   *     Rel.: ..., Julgado em dd/mm/aaaa — disponível em fonte oficial)`.
   *   - Prefixo "EMENTA:" garante que o parser detecte como `juris`
   *     mesmo quando o snippet é curto e não contém os keywords
   *     canônicos (APELAÇÃO/RECURSO/AGRAVO/REsp).
   *
   * O parâmetro `targetSection` define ONDE o bloco entra:
   *
   *   - `null`        → no final do documento (fallback antigo);
   *   - `"<texto>"`   → ao final da seção cujo título bate exatamente
   *                     com `<texto>` (entre o último parágrafo da seção
   *                     e o início da próxima seção/fecho/data).
   */
  async function attachJurisToDoc(
    hit: JurisHit,
    targetSection: string | null,
  ) {
    // Hits do tipo `portal-oficial` são ATALHOS para a busca pública do
    // tribunal (não ementas). Em vez de inserir no documento, abrimos o
    // link em uma nova aba para o advogado pesquisar manualmente — o
    // resultado dali ele copia/cola depois.
    if (hit.source === "portal-oficial") {
      if (typeof window !== "undefined") {
        window.open(hit.link, "_blank", "noopener,noreferrer")
      }
      return
    }

    // 1) BUSCA A EMENTA COMPLETA na fonte oficial. Os snippets das fontes
    //    de busca (LexML, SearXNG, Bing, JusBrasil) são truncados em
    //    250-600 chars — inserir esse trecho na peça produz resultado
    //    profissional ruim, com reticências no meio do raciocínio. A
    //    rota `/api/ross/jurisprudence/full` faz `fetch` da URL oficial
    //    e parseia o HTML buscando o bloco `EMENTA:`. Quando falha,
    //    devolve o `fallbackText` (snippet original) — assim o usuário
    //    nunca fica sem ementa, no pior caso fica com o que tinha antes.
    let fullEmenta = hit.snippet?.trim() || hit.title.trim()
    setAttachingFull(true)
    try {
      const r = await fetch("/api/ross/jurisprudence/full", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          link: hit.link,
          fallbackText: fullEmenta,
        }),
      })
      if (r.ok) {
        const j = (await r.json()) as { ementa?: string }
        if (typeof j.ementa === "string" && j.ementa.length > fullEmenta.length) {
          fullEmenta = j.ementa
        }
      }
    } catch (err) {
      console.log(
        "[v0] attachJurisToDoc.fullEmenta erro:",
        err instanceof Error ? err.message : String(err),
      )
      // segue com o snippet original — não bloqueia o advogado.
    } finally {
      setAttachingFull(false)
    }

    // 2) Linha de metadados expandida — formato profissional forense.
    //    Ex.: "TJSE, Processo nº 0002619-05.2023.8.25.0072,
    //          Julgado em 11/07/2025"
    //    Tenta extrair o relator do título/snippet/ementa ("Rel.: ..." ou
    //    "Relator(a): ...") quando presente, senão omite.
    const relatorMatch = `${hit.title} ${hit.snippet} ${fullEmenta}`.match(
      /\bRel(?:ator)?(?:\(a\))?\.?\s*:?\s*((?:Des(?:embargador)?(?:\.|ª|a)?|Min(?:istro)?(?:\.|ª|a)?|Juiz(?:a)?)\s*[A-Z][^,()\n.]{2,80})/i,
    )
    const metaParts: string[] = []
    if (hit.court) metaParts.push(hit.court)
    if (hit.numeroProcesso) {
      metaParts.push(`Processo nº ${hit.numeroProcesso}`)
    }
    if (relatorMatch && relatorMatch[1]) {
      metaParts.push(`Rel.: ${relatorMatch[1].trim()}`)
    }
    if (hit.date) metaParts.push(`Julgado em ${hit.date}`)
    const metaStr = metaParts.join(", ")

    // 3) Texto da ementa — agora `fullEmenta` é o texto INTEGRAL extraído
    //    do portal oficial quando possível. Mantemos o teto generoso de
    //    8000 chars (ementas longas do STF chegam a 5000) e só
    //    truncamos com reticências em casos verdadeiramente extremos.
    const ementaNorm = fullEmenta.replace(/\s+/g, " ").trim()
    const truncated =
      ementaNorm.length > 8000
        ? `${ementaNorm.slice(0, 7997).trim()}…`
        : ementaNorm
    const ementaUpper = truncated.toUpperCase()
    const ementaLine = /^EMENTA[:\s]/.test(ementaUpper)
      ? ementaUpper
      : `EMENTA: ${ementaUpper}`

    // 3) Bloco final no formato canônico do parser.
    const block = [
      "",
      `> "${ementaLine}"`,
      metaStr
        ? `> (${metaStr} — disponível em: ${hit.link})`
        : `> (Disponível em: ${hit.link})`,
      "",
    ].join("\n")

    // 4) Decide a posição de inserção.
    const current = edited ?? output
    let next: string

    if (targetSection) {
      const sectionLower = targetSection.trim().toLowerCase()
      const lines = current.split("\n")

      // Procura a linha cujo conteúdo (sem markdown) bate com a seção
      // escolhida. O parser remove `**` e `#`, então comparamos o texto
      // limpo.
      const cleanLine = (s: string) =>
        s
          .replace(/\*\*(.+?)\*\*/g, "$1")
          .replace(/__(.+?)__/g, "$1")
          .replace(/^#+\s+/, "")
          .trim()
          .toLowerCase()

      const sectionIdx = lines.findIndex((l) => cleanLine(l) === sectionLower)

      if (sectionIdx >= 0) {
        // Localiza onde a seção termina — é o início da próxima seção,
        // do fecho ("Termos em que pede deferimento"), da linha de data
        // ("Local, dd de mês de aaaa.") ou o final do documento.
        const isBoundary = (line: string): boolean => {
          const cleanedRaw = line
            .replace(/\*\*(.+?)\*\*/g, "$1")
            .replace(/__(.+?)__/g, "$1")
            .replace(/^#+\s+/, "")
            .trim()
          if (!cleanedRaw) return false
          const lower = cleanedRaw.toLowerCase()

          // Próxima seção numerada (romana ou arábica)
          if (/^[ivxlcdm]+\s*[—–\-.)]\s+\S/i.test(cleanedRaw)) return true
          if (/^\d+(\.\d+)?\s*[—–\-.)]\s+\S/.test(cleanedRaw)) return true

          // Cabeçalho próprio em CAIXA ALTA (sem letras minúsculas) e
          // razoavelmente curto — "DOS FATOS", "DO MÉRITO" etc.
          const letters = cleanedRaw.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, "")
          const upper = letters.replace(/[a-zà-öø-ÿ]/g, "")
          const upperRatio = letters.length
            ? upper.length / letters.length
            : 0
          if (
            cleanedRaw.length <= 90 &&
            letters.length >= 4 &&
            upperRatio >= 0.85 &&
            /^(D[OAE]S?|SOBRE|QUANTO|DA|DAS|DO|DOS)\b/i.test(cleanedRaw)
          ) {
            return true
          }

          // Fecho
          if (/termos em que.*pede deferimento/.test(lower)) return true
          if (/^nestes termos/.test(lower)) return true
          if (/^p\.\s*deferimento/.test(lower)) return true

          // Data ("São Paulo, 12 de março de 2026.")
          if (
            /^[a-záéíóúâêôãõç]+(\s+[a-záéíóúâêôãõç]+)*,\s*\d{1,2}\s+de\s+/i.test(
              cleanedRaw,
            )
          ) {
            return true
          }
          return false
        }

        let endIdx = lines.length
        for (let j = sectionIdx + 1; j < lines.length; j++) {
          if (isBoundary(lines[j])) {
            endIdx = j
            break
          }
        }

        const before = lines.slice(0, endIdx).join("\n")
        const after = lines.slice(endIdx).join("\n")
        next = after ? `${before}\n${block}\n${after}` : `${before}\n${block}`
      } else {
        // Seção não encontrada (caso raro) — fallback para o final.
        next = current + block
      }
    } else {
      next = current + block
    }

    // CRÍTICO: forçar re-sync do contentEditable. O `useEffect` que
    // renderiza os blocos só re-injeta o HTML quando `edited === null`
    // OU quando `lastSyncedKey.current === ""`. Sem este reset, o
    // `setEdited` abaixo atualiza o estado React mas o DOM mostra a
    // versão antiga (sem a ementa inserida).
    lastSyncedKey.current = ""

    setEdited(next)
    // Emite o evento de mudança para que o auto-save do
    // `closer/page.tsx` (e do `peca-editor-client.tsx`) capture a
    // inserção. O `onInput` do contentEditable NÃO dispara para
    // mudanças programáticas via setEdited — sem este broadcast a
    // ementa inserida ficava só na memória até o próximo `onInput`
    // espontâneo do advogado, e podia se perder se ele saísse antes.
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("specter:peca-edited", {
          detail: { text: next, pecaId },
        }),
      )
    }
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
    // Força o contentEditable a re-renderizar a partir do novo texto
    // (sem isso, ele guardaria o HTML antigo).
    lastSyncedKey.current = ""
    setEditing(false)
    // Broadcast para auto-save em consumidores (closer/page.tsx,
    // peca-editor-client.tsx). Vide comentário em attachJurisToDoc.
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("specter:peca-edited", {
          detail: { text: draft, pecaId },
        }),
      )
    }
  }
  function cancelEditing() {
    setEditing(false)
    setDraft("")
  }
  function discardEdits() {
    setEdited(null)
    // Também força o contentEditable a voltar ao texto original.
    lastSyncedKey.current = ""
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
      {/*
        items-start no grid garante que a sidebar não se "estique" para
        a altura do papel — assim o `position: sticky` da sidebar funciona
        e o input do chat fica preso ao topo da viewport durante o scroll.
      */}
      <div
        className={
          "grid items-start gap-4 " +
          (chatOpen
            ? "grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)]"
            : "grid-cols-1")
        }
      >
        {/* ----- SIDEBAR CHAT IA — sticky, altura limitada à viewport ----- */}
        {chatOpen ? (
          <ChatSidebar
            onCollapse={() => setChatOpen(false)}
            pecaLabel={pecaLabel}
            documentText={effectiveOutput}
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
        <div className="flex min-w-0 flex-col">
          <EditorToolbar
            paragraphMode={paragraphMode}
            onParagraphModeChange={(m) => {
              setParagraphMode(m)
              exec("formatBlock", m === "Título" ? "h3" : "p")
            }}
            font={docFont}
            onFontChange={(f) => {
              setDocFont(f)
              // aplica em todo conteúdo selecionado, ou globalmente se nada selecionado
              const sel = window.getSelection()
              if (sel && !sel.isCollapsed) {
                exec("fontName", f)
              }
              // sempre atualiza CSS var do container para "padrão" do doc
              if (editorRef.current) {
                editorRef.current.style.setProperty("--doc-font", `${f}, serif`)
              }
            }}
            size={docSize}
            onSizeChange={(s) => {
              setDocSize(s)
              if (editorRef.current) {
                editorRef.current.style.setProperty(
                  "--doc-size",
                  `${s}px`,
                )
              }
            }}
            onBold={() => exec("bold")}
            onItalic={() => exec("italic")}
            onUnderline={() => exec("underline")}
            onAlign={(a) =>
              exec(
                a === "left"
                  ? "justifyLeft"
                  : a === "center"
                    ? "justifyCenter"
                    : a === "right"
                      ? "justifyRight"
                      : "justifyFull",
              )
            }
            onIndent={(d) => exec(d === "increase" ? "indent" : "outdent")}
            onInsertImage={onPickImage}
            onUndo={() => exec("undo")}
            onRedo={() => exec("redo")}
            onClearFormatting={() => exec("removeFormat")}
            onJurisFormat={() => setJurisFmtOpen(true)}
            jurisMenuOpen={jurisMenuOpen}
            onToggleJurisMenu={() => setJurisMenuOpen((v) => !v)}
            onCloseJurisMenu={() => setJurisMenuOpen(false)}
            onResetJurisFmt={() => setJurisFmt(DEFAULT_JURIS_FORMAT)}
            onAiAction={(action) => {
              if (action === "Buscar jurisprudência") {
                setSearchOpen(true)
                return
              }
              if (action === "Refinar com Harvey") {
                onSendToHarvey()
                return
              }
              if (action === "Editar como texto puro") {
                startEditing()
              }
            }}
          />

          {/* input file escondido — usado pelo botão "Inserir imagem" */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={onImageChosen}
            aria-hidden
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

              {/* CONTEÚDO — modo texto (editing) ou modo papel WYSIWYG */}
              {editing ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                      Edição como texto puro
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
                <div
                  ref={editorRef}
                  contentEditable={!isStreaming}
                  suppressContentEditableWarning
                  spellCheck
                  onInput={handleEditorInput}
                  data-juris-font={jurisFmt.font}
                  data-juris-size={jurisFmt.size}
                  data-juris-indent={jurisFmt.leftIndent}
                  className="forensic-paper space-y-2 outline-none"
                  style={{
                    fontFamily: `var(--doc-font, ${docFont}), serif`,
                    fontSize: `var(--doc-size, ${docSize}px)`,
                    lineHeight: 1.65,
                  }}
                  aria-label="Editor da peça"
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

            {isStreaming ? (
              <div className="mt-3 flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] text-muted-foreground">
                <Loader2 className="h-3 w-3 animate-spin text-foreground/70" />
                <Sparkles className="h-3 w-3" /> Ross está escrevendo…
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* CSS específico do papel forense — aplica jurisprudência (4cm)
          e mantém recuo de 1ª linha de parágrafos. */}
      <style jsx global>{`
        .forensic-paper > p {
          text-align: justify;
          text-indent: 2em;
          margin: 0 0 0.6rem 0;
        }
        .forensic-paper > p[data-block="address"] {
          text-indent: 0;
          font-weight: 700;
          text-transform: uppercase;
          margin-bottom: 1.4rem;
        }
        .forensic-paper > p[data-block="title"] {
          text-indent: 0;
          text-align: center;
          font-weight: 700;
          text-transform: uppercase;
          margin: 1.6rem 0;
          letter-spacing: 0.02em;
        }
        .forensic-paper > p[data-block="section"] {
          text-indent: 0;
          font-weight: 700;
          text-transform: uppercase;
          margin: 1.4rem 0 0.4rem 0;
        }
        .forensic-paper > p[data-block="closing"],
        .forensic-paper > p[data-block="date"],
        .forensic-paper > p[data-block="signature"] {
          text-indent: 0;
          text-align: center;
        }
        .forensic-paper > p[data-block="closing"] {
          margin-top: 2.4rem;
        }
        .forensic-paper > blockquote {
          margin: 0.5rem 0 0.5rem 4cm;
          font-size: 0.86em;
          font-style: italic;
          line-height: 1.4;
          text-align: justify;
        }
        .forensic-paper > p[data-block="juris"] {
          margin-left: 4cm;
          text-indent: 0;
          text-align: justify;
          text-transform: uppercase;
          font-size: 0.86em;
          line-height: 1.35;
          letter-spacing: 0.005em;
        }
        .forensic-paper > p[data-block="juris-meta"] {
          margin-left: 4cm;
          text-indent: 0;
          text-align: justify;
          font-size: 0.86em;
          line-height: 1.35;
          margin-bottom: 0.9rem;
        }
        .forensic-paper > p[data-block="juris-meta"] a {
          text-decoration: underline;
          text-underline-offset: 2px;
        }
        .forensic-paper > h3 {
          font-weight: 700;
          text-transform: uppercase;
          margin: 1.4rem 0 0.4rem 0;
        }
        .forensic-paper img {
          max-width: 100%;
          margin: 0.75rem auto;
          display: block;
        }
      `}</style>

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
          documentSections={documentSections}
          attachingFull={attachingFull}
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

type AlignDir = "left" | "center" | "right" | "justify"
type AiAction =
  | "Selecione uma ação"
  | "Buscar jurisprudência"
  | "Refinar com Harvey"
  | "Editar como texto puro"

function EditorToolbar({
  paragraphMode,
  onParagraphModeChange,
  font,
  onFontChange,
  size,
  onSizeChange,
  onBold,
  onItalic,
  onUnderline,
  onAlign,
  onIndent,
  onInsertImage,
  onUndo,
  onRedo,
  onClearFormatting,
  onJurisFormat,
  jurisMenuOpen,
  onToggleJurisMenu,
  onCloseJurisMenu,
  onResetJurisFmt,
  onAiAction,
}: {
  paragraphMode: "Parágrafo" | "Título"
  onParagraphModeChange: (m: "Parágrafo" | "Título") => void
  font: FontFamily
  onFontChange: (f: FontFamily) => void
  size: number
  onSizeChange: (s: number) => void
  onBold: () => void
  onItalic: () => void
  onUnderline: () => void
  onAlign: (a: AlignDir) => void
  onIndent: (d: "increase" | "decrease") => void
  onInsertImage: () => void
  onUndo: () => void
  onRedo: () => void
  onClearFormatting: () => void
  onJurisFormat: () => void
  jurisMenuOpen: boolean
  onToggleJurisMenu: () => void
  onCloseJurisMenu: () => void
  onResetJurisFmt: () => void
  onAiAction: (a: AiAction) => void
}) {
  const [paragraphOpen, setParagraphOpen] = useState(false)
  const [fontOpen, setFontOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const moreRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    if (!moreOpen) return
    function onClick(e: MouseEvent) {
      if (!moreRef.current?.contains(e.target as Node)) setMoreOpen(false)
    }
    document.addEventListener("mousedown", onClick)
    return () => document.removeEventListener("mousedown", onClick)
  }, [moreOpen])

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
      {/* IA — ações reais */}
      <ToolbarSelect
        label="IA"
        icon={<Sparkles className="h-3 w-3" />}
        value="Selecione uma ação"
        options={[
          "Selecione uma ação",
          "Buscar jurisprudência",
          "Refinar com Harvey",
          "Editar como texto puro",
        ]}
        onChange={(v) => {
          if (v !== "Selecione uma ação") onAiAction(v as AiAction)
        }}
        title="Ações de IA"
      />

      <ToolbarDivider />

      {/* Parágrafo / Título */}
      <ToolbarSelect
        label=""
        value={paragraphMode}
        options={["Parágrafo", "Título"]}
        onChange={(v) =>
          onParagraphModeChange(v as "Parágrafo" | "Título")
        }
        open={paragraphOpen}
        onOpenChange={setParagraphOpen}
      />

      {/* Família de fonte */}
      <ToolbarSelect
        label=""
        value={font}
        options={FONT_OPTIONS}
        onChange={(v) => onFontChange(v as FontFamily)}
        open={fontOpen}
        onOpenChange={setFontOpen}
        widthClass="min-w-[140px]"
      />

      {/* Tamanho da fonte */}
      <div className="inline-flex items-center overflow-hidden rounded-md border border-border bg-card">
        <button
          type="button"
          onClick={() => onSizeChange(Math.max(6, size - 1))}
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
          onClick={() => onSizeChange(Math.min(72, size + 1))}
          className="px-1.5 py-1 text-foreground/70 transition-colors hover:bg-secondary"
          aria-label="Aumentar fonte"
        >
          <Plus className="h-3 w-3" />
        </button>
      </div>

      <ToolbarDivider />

      <ToolbarBtn
        icon={<Bold className="h-3 w-3" />}
        title="Negrito"
        onClick={onBold}
      />
      <ToolbarBtn
        icon={<Italic className="h-3 w-3" />}
        title="Itálico"
        onClick={onItalic}
      />
      <ToolbarBtn
        icon={<Underline className="h-3 w-3" />}
        title="Sublinhado"
        onClick={onUnderline}
      />

      <ToolbarDivider />

      <ToolbarBtn
        icon={<AlignLeft className="h-3 w-3" />}
        title="Alinhar à esquerda"
        onClick={() => onAlign("left")}
      />
      <ToolbarBtn
        icon={<AlignCenter className="h-3 w-3" />}
        title="Centralizar"
        onClick={() => onAlign("center")}
      />
      <ToolbarBtn
        icon={<AlignRight className="h-3 w-3" />}
        title="Alinhar à direita"
        onClick={() => onAlign("right")}
      />
      <ToolbarBtn
        icon={<AlignJustify className="h-3 w-3" />}
        title="Justificar"
        onClick={() => onAlign("justify")}
      />

      <ToolbarDivider />

      <ToolbarBtn
        icon={<IndentDecrease className="h-3 w-3" />}
        title="Diminuir recuo"
        onClick={() => onIndent("decrease")}
      />
      <ToolbarBtn
        icon={<IndentIncrease className="h-3 w-3" />}
        title="Aumentar recuo"
        onClick={() => onIndent("increase")}
      />
      <ToolbarBtn
        icon={<ImageIcon className="h-3 w-3" />}
        title="Inserir imagem"
        onClick={onInsertImage}
      />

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
        <ToolbarBtn
          icon={<Undo2 className="h-3 w-3" />}
          title="Desfazer"
          onClick={onUndo}
        />
        <ToolbarBtn
          icon={<Redo2 className="h-3 w-3" />}
          title="Refazer"
          onClick={onRedo}
        />
        <div ref={moreRef} className="relative">
          <ToolbarBtn
            icon={<MoreHorizontal className="h-3 w-3" />}
            title="Mais opções"
            onClick={() => setMoreOpen((v) => !v)}
          />
          {moreOpen ? (
            <div
              role="menu"
              className="absolute right-0 top-full z-30 mt-1.5 w-56 overflow-hidden rounded-md border border-border bg-card shadow-lg"
            >
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false)
                  onClearFormatting()
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] text-foreground transition-colors hover:bg-secondary"
              >
                <RotateCcw className="h-3 w-3 text-foreground/60" />
                Limpar formatação
              </button>
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false)
                  onAiAction("Editar como texto puro")
                }}
                className="flex w-full items-center gap-2 border-t border-border px-3 py-2 text-left text-[12px] text-foreground transition-colors hover:bg-secondary"
              >
                <Pencil className="h-3 w-3 text-foreground/60" />
                Editar como texto puro
              </button>
            </div>
          ) : null}
        </div>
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
/*                       renderBlocksToHtml                                */
/* ====================================================================== */

/**
 * Converte os blocos tipados do parser em HTML semântico para o
 * contentEditable do editor. Cada `<p data-block="…">` carrega um
 * atributo identificando seu papel (address/title/section/...) que o
 * CSS global `.forensic-paper` consome para aplicar o estilo forense.
 */
function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function renderBlocksToHtml(blocks: LegalBlock[]): string {
  if (!blocks.length) return ""
  const out: string[] = []

  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i]
    switch (b.kind) {
      case "spacer":
        out.push('<p data-block="spacer">&nbsp;</p>')
        break
      case "address":
        out.push(`<p data-block="address">${escapeHtml(b.text)}</p>`)
        break
      case "title":
        out.push(`<p data-block="title">${escapeHtml(b.text)}</p>`)
        break
      case "section":
        out.push(`<p data-block="section">${escapeHtml(b.text)}</p>`)
        break
      case "list-item":
        out.push(
          `<p data-block="list-item" style="margin-left:1.5rem;text-indent:0">${escapeHtml(
            b.text,
          )}</p>`,
        )
        break
      case "quote":
        out.push(`<blockquote>${escapeHtml(b.text)}</blockquote>`)
        break
      case "juris":
        out.push(`<p data-block="juris">${escapeHtml(b.text)}</p>`)
        break
      case "juris-meta": {
        const link = b.link
          ? ` — <a href="${escapeHtml(b.link)}" target="_blank" rel="noreferrer">disponível em fonte oficial</a>`
          : ""
        out.push(
          `<p data-block="juris-meta">(${escapeHtml(b.text)}${link})</p>`,
        )
        break
      }
      case "closing":
        out.push(`<p data-block="closing">${escapeHtml(b.text)}</p>`)
        break
      case "date":
        out.push(`<p data-block="date">${escapeHtml(b.text)}</p>`)
        break
      case "signature":
        out.push(`<p data-block="signature">${escapeHtml(b.text)}</p>`)
        break
      case "paragraph":
      default: {
        const bold = (b as { bold?: boolean }).bold
        const inner = bold
          ? `<strong>${escapeHtml(b.text)}</strong>`
          : escapeHtml(b.text)
        out.push(`<p data-block="paragraph">${inner}</p>`)
      }
    }
  }
  return out.join("\n")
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
  documentText,
}: {
  onCollapse: () => void
  pecaLabel: string
  documentText: string
}) {
  const [input, setInput] = useState("")
  const [msgs, setMsgs] = useState<ChatMsg[]>([])
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Auto-scroll: rola para o último item conforme as mensagens chegam.
  const scrollRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    if (!scrollRef.current) return
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [msgs, sending])

  async function send() {
    const trimmed = input.trim()
    if (!trimmed || sending) return
    setError(null)
    const newUser: ChatMsg = { role: "user", text: trimmed }
    const history = [...msgs, newUser]
    setMsgs(history)
    setInput("")
    setSending(true)
    try {
      const res = await fetch("/api/ross/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          peca: pecaLabel,
          document: documentText,
          messages: msgs,
          question: trimmed,
        }),
      })
      const data = (await res.json()) as { answer?: string; error?: string }
      if (!res.ok || !data.answer) {
        throw new Error(data.error || "Não foi possível gerar uma resposta.")
      }
      setMsgs((prev) => [...prev, { role: "ai", text: data.answer! }])
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      console.log("[v0] ChatSidebar erro:", msg)
      setError(msg)
      setMsgs((prev) => [
        ...prev,
        {
          role: "ai",
          text: "Estamos com sobrecarga momentânea. Aguarde alguns segundos e tente novamente.",
        },
      ])
    } finally {
      setSending(false)
    }
  }

  return (
    <aside
      className="glass-card sticky top-4 flex max-h-[calc(100vh-2rem)] min-h-[480px] flex-col rounded-2xl border border-border/60 bg-card/60"
    >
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

      {/* Mensagens — scroll interno para nunca empurrar o input para fora. */}
      <div
        ref={scrollRef}
        className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4"
      >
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
            <p className="max-w-[220px] text-pretty text-[11px] leading-relaxed text-muted-foreground">
              Faça perguntas, peça reescritas e ajustes pontuais nesta {pecaLabel.toLowerCase()}.
            </p>
            <div className="mt-2 flex flex-col gap-1.5">
              {[
                "Qual o argumento central dessa peça?",
                "Reescreva o tópico de mérito de forma mais incisiva.",
                "Faltou algum requisito de admissibilidade?",
              ].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setInput(q)}
                  className="rounded-md border border-border bg-card px-2.5 py-1.5 text-left text-[11px] text-foreground/80 transition-colors hover:border-foreground/30 hover:bg-secondary hover:text-foreground"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {msgs.map((m, i) => (
              <div
                key={i}
                className={
                  "max-w-[90%] whitespace-pre-wrap rounded-lg px-3 py-2 text-[12px] leading-relaxed " +
                  (m.role === "user"
                    ? "ml-auto bg-foreground/[0.06] text-foreground"
                    : "mr-auto border border-border bg-card text-foreground/90")
                }
              >
                {m.text}
              </div>
            ))}
            {sending ? (
              <div className="mr-auto inline-flex max-w-[90%] items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-[12px] text-foreground/70">
                <Loader2 className="h-3 w-3 animate-spin" />
                IA pensando…
              </div>
            ) : null}
          </>
        )}
        {error && msgs.length > 0 ? (
          <p className="text-[10px] uppercase tracking-[0.2em] text-destructive-foreground/80">
            {error}
          </p>
        ) : null}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
        className="flex items-center gap-2 border-t border-border/60 px-3 py-3"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={sending}
          placeholder="Ex: Qual o argumento central dessa peça?"
          className="flex-1 rounded-md border border-border bg-background px-2.5 py-1.5 text-[12px] text-foreground outline-none transition-colors focus:border-foreground/30 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          aria-label="Enviar mensagem"
          className="dark-button inline-flex h-8 w-8 items-center justify-center rounded-md disabled:opacity-50"
        >
          {sending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Send className="h-3.5 w-3.5" />
          )}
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
/*                          ForensicPaper (legado — não usado)             */
/* ====================================================================== */

/**
 * NOTA: a partir desta versão a renderização da peça é feita por um
 * `<div contentEditable>` com HTML gerado por `renderBlocksToHtml`, para
 * que a toolbar (negrito, itálico, alinhamento, fonte, etc.) opere via
 * `document.execCommand` em tempo real. Esta função foi mantida apenas
 * como referência da tipografia forense original — ela não é mais
 * referenciada pela árvore de componentes.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function _ForensicPaperLegacy({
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

/**
 * Lista de grupos de tribunais para a UI da Etapa 6 — derivada do
 * catálogo oficial (`lib/ross/tribunais.ts`) que já tem TODOS os 75+
 * tribunais brasileiros (Superiores, TRFs, todos os 27 TJs estaduais,
 * 24 TRTs, militares e tribunais de contas). Sem limite de seleção.
 */
const TRIBUNAL_GROUPED = tribunaisByGroup()

/**
 * Mapeia a `source` de um JurisHit para metadados visuais usados nos
 * cards do modal de busca da Etapa 6 — badge que sinaliza fonte oficial
 * (CNJ/STF/STJ), portal do tribunal, JusBrasil ou web aberta. Mesma
 * paleta da Etapa 5 (`describeJurisSource`) para consistência.
 */
function describeModalSource(source: string): {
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
        "Fonte: API pública DataJud do Conselho Nacional de Justiça.",
    }
  }
  if (s === "stf-oficial") {
    return {
      label: "STF · OFICIAL",
      className:
        "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
      tooltip: "Acórdão do portal oficial jurisprudencia.stf.jus.br.",
    }
  }
  if (s === "stj-oficial") {
    return {
      label: "STJ · OFICIAL",
      className:
        "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
      tooltip: "Acórdão do Sistema Consultivo (SCON) do STJ.",
    }
  }
  if (s === "tst-oficial") {
    return {
      label: "TST · OFICIAL",
      className:
        "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
      tooltip:
        "Acórdão do portal oficial de jurisprudência do Tribunal Superior do Trabalho.",
    }
  }
  if (s === "lexml-oficial") {
    return {
      label: "LEXML · SENADO",
      className:
        "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
      tooltip:
        "Indexado no portal LexML do Senado Federal — meta-portal oficial que agrega jurisprudência de todos os tribunais brasileiros.",
    }
  }
  if (s === "portal-oficial") {
    return {
      label: "BUSCA OFICIAL",
      className:
        "border-foreground/30 bg-foreground/[0.06] text-foreground/75",
      tooltip:
        "Atalho para a busca pública do tribunal já preenchida com os termos. Use para verificar manualmente em fonte oficial.",
    }
  }
  if (s === "jusbrasil") {
    return {
      label: "JUSBRASIL",
      className: "border-accent/40 bg-accent/10 text-accent",
      tooltip:
        "Ementa indexada no JusBrasil com link para o acórdão original do tribunal.",
    }
  }
  if (s.startsWith("serp:")) {
    const rest = s.slice(5).toUpperCase()
    if (rest === "DDG" || rest === "BING" || rest === "FREE") {
      return {
        label: "WEB · INDEXADO",
        className:
          "border-foreground/20 bg-foreground/[0.04] text-foreground/70",
        tooltip:
          "Trecho de ementa indexado em portal jurídico via busca aberta (Conjur, Migalhas, .jus.br, etc.).",
      }
    }
    return {
      label: `${rest} · OFICIAL`,
      className:
        "border-foreground/30 bg-foreground/[0.06] text-foreground/75",
      tooltip: `Resultado encontrado no domínio oficial do ${rest}.`,
    }
  }
  return {
    label: "FONTE",
    className: "border-foreground/20 bg-foreground/[0.04] text-foreground/70",
    tooltip: "Origem da jurisprudência.",
  }
}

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
  documentSections,
  attachingFull,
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
  onAttach: (h: JurisHit, targetSection: string | null) => void | Promise<void>
  /** Seções existentes no documento para escolher onde inserir a ementa. */
  documentSections: string[]
  /** True enquanto o caller busca a ementa COMPLETA da fonte oficial. */
  attachingFull: boolean
}) {
  // Hit atualmente em modo "escolher onde inserir" — quando definido,
  // o card daquele hit mostra um seletor inline de seções do documento
  // em vez do botão direto "Inserir na peça".
  const [pickerHitId, setPickerHitId] = useState<string | null>(null)
  // Sem limite: o advogado pode selecionar quantos tribunais quiser. O
  // engine de busca consulta as fontes em paralelo e cada uma é
  // defensiva contra timeout/erro, então mais tribunais = mais cobertura.
  const toggleTribunal = useCallback(
    (t: string) => {
      onTribunalsChange(
        tribunals.includes(t)
          ? tribunals.filter((x) => x !== t)
          : [...tribunals, t],
      )
    },
    [tribunals, onTribunalsChange],
  )

  /**
   * Toggle em massa por grupo: marca todos do grupo se algum estiver
   * desmarcado; senão desmarca todos do grupo.
   */
  const toggleGroup = useCallback(
    (codes: string[]) => {
      const allSelected = codes.every((c) => tribunals.includes(c))
      if (allSelected) {
        onTribunalsChange(tribunals.filter((c) => !codes.includes(c)))
      } else {
        const merged = Array.from(new Set([...tribunals, ...codes]))
        onTribunalsChange(merged)
      }
    },
    [tribunals, onTribunalsChange],
  )

  // Filtro de busca textual sobre o catálogo (ex.: digitar "rio" mostra
  // TJRJ, TJRN, TJRR; digitar "trabalho" mostra TST + TRTs).
  const [tribunalFilter, setTribunalFilter] = useState("")
  const filteredGroups = useMemo(() => {
    const q = tribunalFilter.trim().toLowerCase()
    if (!q) return TRIBUNAL_GROUPED
    return TRIBUNAL_GROUPED.map((g) => ({
      group: g.group,
      items: g.items.filter(
        (t) =>
          t.code.toLowerCase().includes(q) ||
          t.label.toLowerCase().includes(q),
      ),
    })).filter((g) => g.items.length > 0)
  }, [tribunalFilter])

  // Estado: qual hit está com modal de "ler integral" aberto.
  const [detailHit, setDetailHit] = useState<JurisHit | null>(null)

  // Particiona os hits: ementas reais vs. atalhos de busca oficial.
  // Atalhos são exibidos em uma seção SEPARADA com texto explícito de
  // que NÃO são ementas — apenas links para o portal oficial. Assim o
  // usuário não confunde um atalho com uma jurisprudência indexada.
  const realHits = useMemo(
    () => (results ?? []).filter((h) => h.source !== "portal-oficial"),
    [results],
  )
  const shortcutHits = useMemo(
    () => (results ?? []).filter((h) => h.source === "portal-oficial"),
    [results],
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
        className="glass-card relative flex max-h-[90vh] w-[min(640px,92vw)] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
      >
        {/* Overlay durante a busca da ementa COMPLETA na fonte oficial.
            Bloqueia interação no modal e dá feedback claro do que está
            acontecendo — fica entre 1-3s na maioria dos casos. */}
        {attachingFull ? (
          <div
            className="absolute inset-0 z-[70] flex flex-col items-center justify-center gap-3 bg-card/85 backdrop-blur-sm"
            aria-live="polite"
          >
            <span
              aria-hidden
              className="h-7 w-7 animate-spin rounded-full border-2 border-foreground/20 border-t-foreground"
            />
            <p className="text-[11px] uppercase tracking-[0.22em] text-foreground">
              Buscando ementa completa…
            </p>
            <p className="max-w-[320px] text-balance text-center text-[11px] leading-relaxed text-muted-foreground">
              Estamos lendo o acórdão direto da fonte oficial para inserir a
              ementa íntegra na sua peça.
            </p>
          </div>
        ) : null}
        {/* Header fixo */}
        <div className="flex shrink-0 items-center justify-between border-b border-border px-5 py-3.5">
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

        {/* Body rolável — `min-h-0` é crucial para permitir shrink dentro do flex column */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5">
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

          {/* Tribunais — sem limite, agrupados por categoria, com filtro */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Selecionar tribunais
              </label>
              <span className="text-[10px] tracking-[0.18em] text-muted-foreground">
                {tribunals.length > 0
                  ? `${tribunals.length} selecionado${tribunals.length === 1 ? "" : "s"}`
                  : "Nenhum (busca em todos)"}
              </span>
            </div>

            {/* Filtro de busca + ações rápidas */}
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <input
                value={tribunalFilter}
                onChange={(e) => setTribunalFilter(e.target.value)}
                placeholder="Filtrar tribunais (ex: rio, trabalho, TJSP)"
                className="min-w-0 flex-1 rounded-md border border-border bg-background px-2.5 py-1.5 text-[11px] text-foreground outline-none transition-colors focus:border-foreground/30"
              />
              {tribunals.length > 0 ? (
                <button
                  type="button"
                  onClick={() => onTribunalsChange([])}
                  className="inline-flex h-7 items-center rounded-md border border-border bg-card px-2.5 text-[10px] uppercase tracking-[0.18em] text-foreground/70 transition-colors hover:border-foreground/30 hover:text-foreground"
                >
                  Limpar
                </button>
              ) : null}
              <button
                type="button"
                onClick={() =>
                  onTribunalsChange(["STF", "STJ", "TST", "TSE", "STM"])
                }
                className="inline-flex h-7 items-center rounded-md border border-border bg-card px-2.5 text-[10px] uppercase tracking-[0.18em] text-foreground/70 transition-colors hover:border-foreground/30 hover:text-foreground"
              >
                + Superiores
              </button>
            </div>

            {/* Lista agrupada por categoria — todos os ~75 tribunais */}
            <div className="max-h-[260px] space-y-3 overflow-y-auto rounded-md border border-border bg-foreground/[0.015] p-2.5">
              {filteredGroups.length === 0 ? (
                <p className="px-2 py-3 text-center text-[11px] text-muted-foreground">
                  Nenhum tribunal corresponde a &quot;{tribunalFilter}&quot;.
                </p>
              ) : (
                filteredGroups.map((g) => {
                  const codes = g.items.map((t: Tribunal) => t.code)
                  const groupSelectedCount = codes.filter((c) =>
                    tribunals.includes(c),
                  ).length
                  const allSelected =
                    codes.length > 0 && groupSelectedCount === codes.length
                  return (
                    <div key={g.group}>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="text-[9px] uppercase tracking-[0.22em] text-foreground/60">
                          {g.group}
                          {groupSelectedCount > 0 ? (
                            <span className="ml-1 text-foreground/45">
                              · {groupSelectedCount}/{codes.length}
                            </span>
                          ) : null}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleGroup(codes)}
                          className="text-[9px] uppercase tracking-[0.18em] text-foreground/55 transition-colors hover:text-foreground"
                        >
                          {allSelected ? "Desmarcar todos" : "Marcar todos"}
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {g.items.map((t: Tribunal) => {
                          const active = tribunals.includes(t.code)
                          return (
                            <button
                              key={t.code}
                              type="button"
                              onClick={() => toggleTribunal(t.code)}
                              title={t.label}
                              className={
                                "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] tracking-[0.04em] transition-colors " +
                                (active
                                  ? "border-foreground bg-foreground text-background"
                                  : "border-border bg-card text-foreground/80 hover:border-foreground/30")
                              }
                            >
                              {active ? <Check className="h-3 w-3" /> : null}
                              {t.code}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>

          {/* Resultados */}
          {searching ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-md border border-border bg-foreground/[0.02] px-4 py-6 text-center">
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Buscando jurisprudência real…
              </div>
              <p className="text-[10px] leading-relaxed text-muted-foreground/80">
                Consultando em paralelo: DataJud (CNJ), API oficial STF,
                SCON STJ, portal TST e busca {`site:dominio.jus.br`} de
                cada tribunal selecionado.
              </p>
            </div>
          ) : results && realHits.length > 0 ? (
            <div className="space-y-2">
              <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Resultados ({realHits.length}) · fontes oficiais primeiro
                · clique para inserir na peça
              </p>
              {realHits.map((hit) => {
                const meta = describeModalSource(hit.source)
                return (
                  <div
                    key={hit.link}
                    className="rounded-md border border-border bg-card p-3 transition-colors hover:border-foreground/30"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] uppercase tracking-[0.2em]">
                      {hit.court ? (
                        <span className="rounded-sm border border-foreground/20 bg-foreground/[0.06] px-1.5 py-0.5 text-foreground/80">
                          {hit.court}
                        </span>
                      ) : null}
                      <span
                        title={meta.tooltip}
                        className={`rounded-sm border px-1.5 py-0.5 text-[9px] tracking-[0.22em] ${meta.className}`}
                      >
                        {meta.label}
                      </span>
                      {hit.date ? (
                        <span className="text-muted-foreground">
                          {hit.date}
                        </span>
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
                    <button
                      type="button"
                      onClick={() => setDetailHit(hit)}
                      className="mt-1.5 block w-full text-left"
                      title="Clique para ler a ementa completa"
                    >
                      <p className="line-clamp-2 text-[12px] font-medium text-foreground/90 transition-colors hover:text-foreground">
                        {hit.title}
                      </p>
                      {hit.snippet ? (
                        <p className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-foreground/65">
                          {hit.snippet}
                        </p>
                      ) : null}
                    </button>
                    {/* Ações por hit: inserir (com seletor de seção)
                        + ler integral + fonte oficial */}
                    {pickerHitId === hit.id ? (
                      <div className="mt-2 rounded-sm border border-foreground/20 bg-foreground/[0.03] p-2">
                        <p className="mb-1.5 text-[9px] uppercase tracking-[0.2em] text-foreground/60">
                          Inserir ao final de qual seção?
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {documentSections.length > 0 ? (
                            documentSections.map((section) => (
                              <button
                                key={section}
                                type="button"
                                onClick={() => {
                                  onAttach(hit, section)
                                  setPickerHitId(null)
                                }}
                                className="inline-flex max-w-full items-center gap-1 rounded-sm border border-border bg-background px-2 py-1 text-[10px] text-foreground/85 transition-colors hover:border-foreground/40 hover:bg-foreground hover:text-background"
                                title={section}
                              >
                                <span className="truncate max-w-[180px]">
                                  {section}
                                </span>
                              </button>
                            ))
                          ) : null}
                          <button
                            type="button"
                            onClick={() => {
                              onAttach(hit, null)
                              setPickerHitId(null)
                            }}
                            className="inline-flex items-center gap-1 rounded-sm border border-foreground bg-foreground px-2 py-1 text-[10px] text-background transition-opacity hover:opacity-90"
                          >
                            {documentSections.length > 0
                              ? "No final do documento"
                              : "Inserir no final"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPickerHitId(null)}
                            className="inline-flex items-center gap-1 rounded-sm px-2 py-1 text-[10px] text-foreground/55 transition-colors hover:text-foreground"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPickerHitId(hit.id)}
                          className="inline-flex items-center gap-1 rounded-sm border border-foreground bg-foreground px-2 py-1 text-[9px] uppercase tracking-[0.2em] text-background transition-opacity hover:opacity-90"
                          title="Escolher onde inserir esta ementa"
                        >
                          <Plus className="h-3 w-3" /> Inserir na peça
                        </button>
                        <button
                          type="button"
                          onClick={() => setDetailHit(hit)}
                          className="inline-flex items-center gap-1 rounded-sm border border-border bg-background px-2 py-1 text-[9px] uppercase tracking-[0.2em] text-foreground/75 transition-colors hover:border-foreground/30 hover:text-foreground"
                        >
                          <Search className="h-3 w-3" /> Ler integral
                        </button>
                        <a
                          href={hit.link}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-sm border border-border bg-background px-2 py-1 text-[9px] uppercase tracking-[0.2em] text-foreground/75 transition-colors hover:border-foreground/30 hover:text-foreground"
                        >
                          <ExternalLink className="h-3 w-3" /> Fonte oficial
                        </a>
                      </div>
                    )}
                  </div>
                )
              })}

              {/* Atalhos de busca oficial — mostrados como complemento, não confundindo com ementa */}
              {shortcutHits.length > 0 ? (
                <div className="mt-3 rounded-md border border-dashed border-border bg-foreground/[0.02] px-3 py-2.5">
                  <p className="text-[9px] uppercase tracking-[0.22em] text-muted-foreground">
                    Buscas oficiais sugeridas (atalhos · não são ementas)
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {shortcutHits.map((sc) => (
                      <a
                        key={sc.link}
                        href={sc.link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-sm border border-border bg-card px-2 py-1 text-[10px] tracking-[0.04em] text-foreground/80 transition-colors hover:border-foreground/30"
                      >
                        <ExternalLink className="h-3 w-3" />
                        {sc.court ?? "Portal"}
                      </a>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : results && realHits.length === 0 && shortcutHits.length > 0 ? (
            // Caso 0 ementas reais (modo estrito): oferece atalhos para
            // os portais OFICIAIS dos tribunais selecionados como ação
            // manual claramente rotulada.
            <div className="space-y-2.5">
              <div className="rounded-md border border-dashed border-border bg-foreground/[0.02] px-4 py-4 text-[12px] text-muted-foreground">
                {tribunals.length > 0 ? (
                  <p>
                    <span className="font-medium text-foreground/80">
                      Modo estrito ativo:
                    </span>{" "}
                    nenhuma ementa indexada foi encontrada para esta
                    combinação nos {tribunals.length} tribunais selecionados
                    {tribunals.length <= 6 ? (
                      <>
                        {" "}(
                        <span className="font-mono text-foreground/70">
                          {tribunals.join(", ")}
                        </span>
                        )
                      </>
                    ) : null}
                    . Tente reduzir as palavras-chave a 2-3 termos centrais
                    (ex.:{" "}
                    <span className="font-mono">dano moral consumidor</span>
                    ), ou amplie a seleção para incluir cortes superiores
                    (STJ/STF) e o TJ do estado do caso.
                  </p>
                ) : (
                  <p>
                    Não recebemos ementa indexada nas fontes consultadas
                    para esta combinação. Tente reduzir as palavras-chave a
                    2-3 termos centrais (ex.:{" "}
                    <span className="font-mono">dano moral consumidor</span>
                    ).
                  </p>
                )}
              </div>
              <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Abrir busca pública oficial
              </p>
              <div className="flex flex-wrap gap-1.5">
                {shortcutHits.map((sc) => (
                  <a
                    key={sc.link}
                    href={sc.link}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 text-[11px] text-foreground/85 transition-colors hover:border-foreground/30 hover:bg-secondary"
                  >
                    <ExternalLink className="h-3 w-3" /> {sc.court}
                  </a>
                ))}
              </div>
            </div>
          ) : results && realHits.length === 0 && shortcutHits.length === 0 ? (
            <div className="rounded-md border border-dashed border-border bg-foreground/[0.02] px-4 py-6 text-center text-[12px] text-muted-foreground">
              {tribunals.length > 0 ? (
                <>
                  <p>
                    <span className="font-medium text-foreground/80">
                      Modo estrito ativo:
                    </span>{" "}
                    nenhuma ementa indexada nos{" "}
                    {tribunals.length} tribunais selecionados.
                  </p>
                  <p className="mt-1.5 text-[11px]">
                    {tribunals.length <= 6 ? (
                      <>
                        Consultados:{" "}
                        <span className="font-mono">
                          {tribunals.join(", ")}
                        </span>
                        .{" "}
                      </>
                    ) : null}
                    Reduza as palavras-chave a 2-3 termos centrais ou
                    amplie a seleção (STJ, STF e o TJ do estado do caso
                    costumam ter mais cobertura).
                  </p>
                </>
              ) : (
                <>
                  <p>
                    Não encontramos ementa indexada nas fontes oficiais
                    consultadas.
                  </p>
                  <p className="mt-1.5 text-[11px]">
                    Tente reduzir as palavras-chave a 2-3 termos centrais
                    (ex.:{" "}
                    <span className="font-mono">dano moral consumidor</span>
                    ).
                  </p>
                </>
              )}
            </div>
          ) : null}
        </div>

        {/* Modal interno: ler ementa integral */}
        {detailHit ? (
          <HitDetailsModal
            hit={detailHit}
            onClose={() => setDetailHit(null)}
            onAttach={(h, section) => {
              setDetailHit(null)
              onAttach(h, section)
            }}
            documentSections={documentSections}
          />
        ) : null}

        {/* Footer fixo — sempre visível, mesmo com a lista de tribunais expandida */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border bg-card px-5 py-3.5">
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
/*                       HitDetailsModal                                    */
/* ====================================================================== */

/**
 * Modal interno do SearchJurisModal — mostra a ementa POR COMPLETO
 * (sem `line-clamp`), com todos os metadados disponíveis: tribunal,
 * número CNJ, data, fonte, snippet integral. Oferece três ações:
 *
 *   1) "Inserir na peça" — anexa ao documento no formato canônico
 *      (igual ao botão dos cards externos);
 *   2) "Ver no portal oficial" — abre o link verificável em nova aba;
 *   3) "Fechar".
 */
function HitDetailsModal({
  hit,
  onClose,
  onAttach,
  documentSections,
}: {
  hit: JurisHit
  onClose: () => void
  onAttach: (h: JurisHit, targetSection: string | null) => void | Promise<void>
  documentSections: string[]
}) {
  const meta = describeModalSource(hit.source)
  const [pickerOpen, setPickerOpen] = useState(false)
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="hit-details-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-foreground/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-card relative flex max-h-[90vh] w-[min(680px,94vw)] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-5 py-3.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] uppercase tracking-[0.2em]">
              {hit.court ? (
                <span className="rounded-sm border border-foreground/20 bg-foreground/[0.06] px-1.5 py-0.5 text-foreground/80">
                  {hit.court}
                </span>
              ) : null}
              <span
                title={meta.tooltip}
                className={`rounded-sm border px-1.5 py-0.5 text-[9px] tracking-[0.22em] ${meta.className}`}
              >
                {meta.label}
              </span>
              {hit.date ? (
                <span className="text-muted-foreground">{hit.date}</span>
              ) : null}
            </div>
            <h3
              id="hit-details-title"
              className="mt-1.5 font-serif text-base text-foreground"
            >
              {hit.title}
            </h3>
            {hit.numeroProcesso ? (
              <p className="mt-1 font-mono text-[11px] text-foreground/55">
                {hit.numeroProcesso}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-foreground/60 transition-colors hover:bg-foreground/[0.06] hover:text-foreground"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {hit.snippet ? (
            <div>
              <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Ementa / trecho oficial
              </p>
              <blockquote className="mt-1.5 whitespace-pre-wrap rounded-md border-l-2 border-foreground/30 bg-foreground/[0.02] px-3.5 py-3 text-[12px] leading-relaxed text-foreground/85">
                {hit.snippet}
              </blockquote>
            </div>
          ) : (
            <p className="rounded-md border border-dashed border-border px-3 py-3 text-[11px] text-muted-foreground">
              A fonte não devolveu trecho de ementa indexado. Use o link
              da fonte oficial abaixo para ler o documento completo no
              portal do tribunal.
            </p>
          )}

          <div>
            <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Fonte verificável
            </p>
            <a
              href={hit.link}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-flex items-center gap-1.5 break-all text-[11px] text-foreground/75 underline-offset-2 transition-colors hover:text-foreground hover:underline"
            >
              <ExternalLink className="h-3 w-3 shrink-0" />
              {hit.link}
            </a>
          </div>
        </div>

        {pickerOpen ? (
          <div className="shrink-0 border-t border-border bg-foreground/[0.02] px-5 py-3.5">
            <p className="mb-2 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Inserir ao final de qual seção?
            </p>
            <div className="flex flex-wrap gap-1.5">
              {documentSections.map((section) => (
                <button
                  key={section}
                  type="button"
                  onClick={() => onAttach(hit, section)}
                  className="inline-flex max-w-full items-center gap-1 rounded-sm border border-border bg-background px-2.5 py-1.5 text-[11px] text-foreground/85 transition-colors hover:border-foreground/40 hover:bg-foreground hover:text-background"
                  title={section}
                >
                  <span className="truncate max-w-[280px]">{section}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => onAttach(hit, null)}
                className="inline-flex items-center gap-1 rounded-sm border border-foreground bg-foreground px-2.5 py-1.5 text-[11px] text-background transition-opacity hover:opacity-90"
              >
                {documentSections.length > 0
                  ? "No final do documento"
                  : "Inserir no final"}
              </button>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="inline-flex items-center gap-1 rounded-sm px-2.5 py-1.5 text-[11px] text-foreground/55 transition-colors hover:text-foreground"
              >
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border bg-card px-5 py-3.5">
            <a
              href={hit.link}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-card px-4 text-[11px] uppercase tracking-[0.22em] text-foreground transition-colors hover:border-foreground/30 hover:bg-secondary"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Ver no portal oficial
            </a>
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="dark-button inline-flex h-9 items-center gap-1.5 rounded-md px-4 text-[11px] uppercase tracking-[0.22em]"
              title="Escolher onde inserir esta ementa"
            >
              <Plus className="h-3.5 w-3.5" /> Inserir na peça
            </button>
          </div>
        )}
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
