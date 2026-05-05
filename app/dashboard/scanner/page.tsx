"use client"

/**
 * SAUL — Inteligência sensorial.
 *
 * Três modos de captura + cross-reference com documentos do processo +
 * análise tática (contradições, hesitações, alertas de risco de mentira,
 * perguntas de acareação e mapa de calor).
 *
 *  1. Captura ao vivo (Web Speech API — pt-BR, baixa latência).
 *  2. Upload de áudio gravado → /api/saul/transcribe (Whisper-large-v3 na Groq,
 *     com diarização heurística por Llama).
 *  3. Documentos do processo (texto colado ou .txt) → cruzamento.
 *
 * O resultado da análise vem de /api/saul/analyze como JSON estruturado.
 */

import { Suspense, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import {
  AlertTriangle,
  Brain,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  EyeOff,
  FileText,
  Flag,
  History,
  Loader2,
  Mic,
  MicOff,
  Plus,
  Radio,
  Sparkles,
  Trash2,
  Upload,
  Waves,
  X,
} from "lucide-react"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import { PageHeader } from "@/components/dashboard/page-header"
import { useSaulRecorder, type LiveEntry } from "@/hooks/use-saul-recorder"
import { useSaulSession, type SaulSnapshot } from "@/hooks/use-saul-session"

/* --------------------------------- types --------------------------------- */

type Mode = "live" | "upload"

// LiveEntry agora é importado de @/hooks/use-saul-recorder. O hook
// também é a fonte da verdade para o status de cada chunk.

type WhisperSegment = {
  id: number
  start: number
  end: number
  text: string
  speaker: string
}

type UploadResult = {
  text: string
  language: string
  duration: number
  segments: WhisperSegment[]
}

type Doc = {
  id: string
  name: string
  content: string
}

type AnalysisReport = {
  summary?: string
  contradictions?: {
    speaker?: string
    audio_excerpt?: string
    audio_timestamp?: string
    document_reference?: string
    document_excerpt?: string
    severity?: "alta" | "media" | "baixa"
    explanation?: string
  }[]
  hesitations?: {
    speaker?: string
    excerpt?: string
    timestamp?: string
    reason?: string
  }[]
  lie_alerts?: {
    speaker?: string
    excerpt?: string
    timestamp?: string
    score?: number
    reason?: string
  }[]
  questions?: { target?: string; question?: string; rationale?: string }[]
  heatmap?: {
    speaker?: string
    excerpt?: string
    timestamp?: string
    score?: number
    reason?: string
  }[]
  /**
   * Telemetria da camada anti-alucinação. O servidor descarta itens cujos
   * trechos não puderam ser localizados na fonte real (transcrição/docs).
   */
  verification?: {
    droppedContradictions: number
    droppedHesitations: number
    droppedLieAlerts: number
    droppedHeatmap: number
    kept: {
      contradictions: number
      hesitations: number
      lieAlerts: number
      heatmap: number
      questions: number
    }
  }
}

/* ================================ component ============================== */

/**
 * Wrapper exportado da página. Existe APENAS para envolver o
 * componente real em <Suspense>, o que é exigido pelo Next.js 15+
 * sempre que um client component usa `useSearchParams` (que aqui é
 * consumido indiretamente pelo `useSaulSession`). Sem este boundary, a
 * build do app falha com "useSearchParams should be wrapped in a
 * suspense boundary".
 */
export default function SaulPage() {
  return (
    <Suspense fallback={null}>
      <SaulPageInner />
    </Suspense>
  )
}

function SaulPageInner() {
  /* --- mode state --- */
  const [mode, setMode] = useState<Mode>("live")

  /* --- LIVE state ---
   *
   * A captura ao vivo agora roda 100% sobre MediaRecorder + Whisper-large-v3
   * via o hook useSaulRecorder. Isso resolve três problemas que existiam
   * com Web Speech API:
   *  - falas cortadas em silêncios curtos (Web Speech tinha VAD agressivo)
   *  - dependência de engine proprietária do Chrome (não funcionava em
   *    Firefox/Safari)
   *  - parada total quando a aba ficava em segundo plano
   * Com Whisper, capturamos TUDO o que é dito, em qualquer navegador
   * evergreen, e a gravação continua mesmo com a aba inativa.
   */
  const [speaker, setSpeaker] = useState("Depoente")
  const [liveError, setLiveError] = useState<string | null>(null)
  const startedAtRef = useRef<number | null>(null)
  const [elapsed, setElapsed] = useState(0)

  const {
    entries: liveEntries,
    recording: listening,
    hidden: liveHidden,
    permissionDenied,
    supported,
    start: startLiveRecorder,
    stop: stopLiveRecorder,
    clear: clearLiveRecorder,
    flag: flagLiveEntry,
    replaceEntries: replaceLiveEntries,
  } = useSaulRecorder({
    speaker,
    onError: (msg) => setLiveError(msg),
  })

  /* ----------------------- persistência da sessão -----------------------
   *
   * `useSaulSession` cuida de:
   *  - carregar uma sessão antiga via `?session=ID` na URL,
   *  - criar uma sessão nova no banco quando o usuário começa a produzir
   *    conteúdo (transcrição / upload / documento / análise),
   *  - autosave debounçado de tudo (entries, uploadResult, docs, contexto,
   *    relatório) a cada mudança relevante,
   *  - flush final em `pagehide`/`beforeunload` para não perder a última
   *    palavra transcrita se o navegador for fechado de repente.
   */
  const {
    sessionId,
    initial: initialSession,
    loading: loadingSession,
    status: saveStatus,
    lastSavedAt,
    save: saveSession,
    startNew: startNewSession,
  } = useSaulSession()
  // Marca se já hidratamos o estado a partir de uma sessão carregada.
  // Sem isso, o autosave dispararia ANTES do hydration e sobrescreveria
  // a sessão antiga no banco com estado vazio.
  const [hydrated, setHydrated] = useState(false)

  /* --- UPLOAD state --- */
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [uploadResult, setUploadResult] = useState<UploadResult | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  /* --- DOCUMENTS state --- */
  const [docs, setDocs] = useState<Doc[]>([])
  const [docDraftName, setDocDraftName] = useState("")
  const [docDraftContent, setDocDraftContent] = useState("")
  const docFileRef = useRef<HTMLInputElement | null>(null)

  /* --- CONTEXT --- */
  const [caseContext, setCaseContext] = useState("")

  /* --- ANALYSIS state --- */
  const [analyzing, setAnalyzing] = useState(false)
  const [analysisError, setAnalysisError] = useState<string | null>(null)
  const [report, setReport] = useState<AnalysisReport | null>(null)

  /* ----------------------------- effect: timer ---------------------------- */

  useEffect(() => {
    if (!listening) return
    const id = setInterval(() => {
      if (startedAtRef.current) {
        setElapsed(Math.floor((Date.now() - startedAtRef.current) / 1000))
      }
    }, 250)
    return () => clearInterval(id)
  }, [listening])

  /* ------------------------ effect: hidratação da sessão ------------------------
   *
   * Quando o usuário abre `/dashboard/scanner?session=XYZ`, o hook
   * `useSaulSession` busca a sessão e devolve `initialSession`. Aqui
   * espelhamos cada campo no estado local — o componente da UI continua
   * consumindo o state local exatamente como antes.
   *
   * Roda EXATAMENTE UMA VEZ por sessão carregada. Marcamos `hydrated`
   * para liberar o autosave (que abaixo respeita esse flag).
   */
  useEffect(() => {
    if (loadingSession) return
    if (hydrated) return
    if (initialSession) {
      const s = initialSession.snapshot
      setMode(s.mode)
      replaceLiveEntries((s.entries ?? []) as LiveEntry[])
      setUploadResult((s.uploadResult ?? null) as UploadResult | null)
      setDocs((s.documents ?? []) as Doc[])
      setCaseContext(s.contextText ?? "")
      setReport((s.report ?? null) as AnalysisReport | null)
    }
    setHydrated(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadingSession, initialSession])

  /* ---------------------------- effect: autosave ----------------------------
   *
   * A cada mudança relevante de estado, montamos um snapshot e
   * delegamos para `saveSession`. O hook se encarrega do debounce
   * (1.5s), de criar a sessão na primeira gravação útil e de evitar
   * PATCHs redundantes.
   *
   * Roda só DEPOIS de hidratado para não sobrescrever sessão antiga
   * com estado em branco.
   */
  useEffect(() => {
    if (!hydrated) return
    const transcriptText =
      mode === "live"
        ? liveEntries
            .filter((e) => e.status === "done" && e.text.trim().length > 0)
            .map((e) => {
              const t = new Date(e.ts).toLocaleTimeString("pt-BR")
              return `[${t}] ${e.speaker}: ${e.text}`
            })
            .join("\n")
        : (uploadResult?.text ?? "")

    const segmentCount =
      mode === "live"
        ? liveEntries.filter(
            (e) => e.status === "done" && e.text.trim().length > 0,
          ).length
        : (uploadResult?.segments.length ?? 0)

    const wordCount = transcriptText.split(/\s+/).filter(Boolean).length
    const durationSeconds =
      mode === "live"
        ? Math.max(0, Math.floor(elapsed))
        : Math.round(uploadResult?.duration ?? 0)

    // Título derivado: usa o início da transcrição (até a primeira
    // quebra de linha ou 80 chars) — fica legível na lista de
    // sessões. Se ainda não há transcrição, usa o nome do arquivo
    // de upload, e por último cai em string vazia (a UI mostra
    // "Sessão de DD/MM/YYYY" como fallback).
    const derivedTitle =
      transcriptText.split("\n")[0]?.replace(/^\[.*?\]\s*/, "").slice(0, 80) ||
      uploadFile?.name ||
      ""

    const snapshot: SaulSnapshot = {
      title: derivedTitle,
      mode,
      transcriptText,
      entries: liveEntries,
      uploadResult,
      documents: docs,
      contextText: caseContext,
      report,
      durationSeconds,
      segmentCount,
      wordCount,
      documentCount: docs.length,
    }
    saveSession(snapshot)
  }, [
    hydrated,
    mode,
    liveEntries,
    uploadResult,
    docs,
    caseContext,
    report,
    elapsed,
    uploadFile,
    saveSession,
  ])

  /* --------------------------- LIVE: start/stop --------------------------- */

  async function startLive() {
    setLiveError(null)
    startedAtRef.current = Date.now()
    setElapsed(0)
    try {
      await startLiveRecorder()
    } catch {
      // erro já capturado pelo onError → setLiveError
    }
  }

  function stopLive() {
    void stopLiveRecorder()
  }

  /**
   * "Limpar" — chamado pelos botões "Limpar" da UI. Para a captura
   * em curso, esvazia o estado local da página E cria uma nova
   * sessão no banco (a antiga permanece intacta no histórico).
   *
   * Sem `startNewSession`, o autosave logo em seguida sobrescreveria
   * a sessão antiga com estado vazio — perdendo a audiência que o
   * advogado acabou de capturar. Esta separação é o que torna o
   * "Limpar" seguro.
   */
  function clearLive() {
    void stopLiveRecorder()
    clearLiveRecorder()
    setElapsed(0)
    startedAtRef.current = null
    setUploadResult(null)
    setUploadFile(null)
    setDocs([])
    setCaseContext("")
    setReport(null)
    setLiveError(null)
    setUploadError(null)
    setAnalysisError(null)
    if (fileInputRef.current) fileInputRef.current.value = ""
    if (docFileRef.current) docFileRef.current.value = ""
    startNewSession()
  }

  /* --------------------------- UPLOAD: transcribe ------------------------- */

  async function transcribeUpload() {
    if (!uploadFile) return
    setUploading(true)
    setUploadError(null)
    setUploadResult(null)
    try {
      const fd = new FormData()
      fd.set("file", uploadFile)
      const res = await fetch("/api/saul/transcribe", {
        method: "POST",
        body: fd,
      })
      if (!res.ok) {
        let msg = `HTTP ${res.status}`
        try {
          const j = await res.json()
          if (j?.error) msg = String(j.error)
        } catch {
          /* ignore */
        }
        throw new Error(msg)
      }
      const data = (await res.json()) as UploadResult
      setUploadResult(data)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setUploadError(msg)
    } finally {
      setUploading(false)
    }
  }

  function clearUpload() {
    setUploadFile(null)
    setUploadResult(null)
    setUploadError(null)
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  /* --------------------------- DOCS: add/remove --------------------------- */

  function addDocFromDraft() {
    if (!docDraftContent.trim()) return
    setDocs((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        name: docDraftName.trim() || `Documento ${prev.length + 1}`,
        content: docDraftContent.trim(),
      },
    ])
    setDocDraftName("")
    setDocDraftContent("")
  }

  /**
   * Adiciona documento a partir de QUALQUER arquivo. Formatos com
   * estrutura (PDF, DOCX, HTML, RTF) são extraídos no servidor via
   * /api/extract-text — para .txt/.md fazemos atalho client-side
   * para evitar round-trip.
   */
  async function addDocFromFile(file: File) {
    setAnalysisError(null)
    try {
      const lower = file.name.toLowerCase()
      let text: string

      // Atalho client-side para texto puro (sem round-trip).
      if (
        lower.endsWith(".txt") ||
        lower.endsWith(".md") ||
        lower.endsWith(".csv") ||
        lower.endsWith(".json") ||
        lower.endsWith(".log") ||
        lower.endsWith(".xml") ||
        lower.endsWith(".yml") ||
        lower.endsWith(".yaml") ||
        lower.endsWith(".srt") ||
        lower.endsWith(".vtt")
      ) {
        text = (await file.text()).trim()
      } else {
        // Formatos com estrutura → extrator no servidor.
        const fd = new FormData()
        fd.set("file", file)
        const res = await fetch("/api/extract-text", {
          method: "POST",
          body: fd,
        })
        const data = await res.json().catch(() => null)
        if (!res.ok || !data?.text) {
          throw new Error(
            data?.error ||
              `Não foi possível extrair o texto (HTTP ${res.status}).`,
          )
        }
        text = String(data.text).trim()
      }

      if (!text) {
        throw new Error("O arquivo não contém texto extraível.")
      }

      setDocs((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          name: file.name,
          content: text,
        },
      ])
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setAnalysisError(`Não foi possível ler "${file.name}": ${msg}`)
    }
  }

  function removeDoc(id: string) {
    setDocs((prev) => prev.filter((d) => d.id !== id))
  }

  /* ------------------------- ANALYSIS: run + parse ------------------------ */

  /** Constrói a transcrição final independentemente do modo.
   *
   * No modo "live", incluímos APENAS entries com status="done" e texto
   * não-vazio. Entries em "transcribing" ainda não voltaram do Whisper
   * e entries em "error" foram falhas que não devem entrar no laudo.
   */
  const consolidatedTranscript = useMemo(() => {
    if (mode === "live") {
      return liveEntries
        .filter((e) => e.status === "done" && e.text.trim().length > 0)
        .map((e) => {
          const t = new Date(e.ts).toLocaleTimeString("pt-BR")
          return `[${t}] ${e.speaker}: ${e.text}${e.flagged ? "  [⚑ contradição]" : ""}`
        })
        .join("\n")
    }
    if (mode === "upload" && uploadResult) {
      return uploadResult.segments
        .map(
          (s) =>
            `[${formatTime(s.start)}] ${s.speaker}: ${s.text.trim()}`,
        )
        .join("\n")
    }
    return ""
  }, [mode, liveEntries, uploadResult])

  const transcriptReady = consolidatedTranscript.length > 0

  async function runAnalysis() {
    setAnalysisError(null)
    setReport(null)
    setAnalyzing(true)
    try {
      const res = await fetch("/api/saul/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: consolidatedTranscript,
          documents: docs.map((d) => ({ name: d.name, content: d.content })),
          context: caseContext,
        }),
      })
      if (!res.ok) {
        let msg = `HTTP ${res.status}`
        try {
          const j = await res.json()
          if (j?.error) msg = String(j.error)
        } catch {
          /* ignore */
        }
        throw new Error(msg)
      }
      const data = (await res.json()) as AnalysisReport
      setReport(data)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setAnalysisError(msg)
    } finally {
      setAnalyzing(false)
    }
  }

  /* -------------------------------- export -------------------------------- */

  function exportReport() {
    if (!report) return
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: "application/json;charset=utf-8",
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "saul-relatorio.json"
    a.click()
    URL.revokeObjectURL(url)
  }

  /* -------------------------------- stats -------------------------------- */

  /**
   * Estatísticas reais derivadas dos insumos no estado:
   *  - segs    = número de segmentos da TRANSCRIÇÃO (live OU upload)
   *  - words   = palavras da TRANSCRIÇÃO apenas (audiência). Documentos
   *              têm a própria contagem no painel "Documentos do processo"
   *              — somar tudo confunde o usuário (inflava de ~30 falas
   *              para milhares por causa de uma petição anexada).
   *  - flagged = nº de contradições VERIFICADAS no relatório.
   *
   * Stats nunca são inventados — refletem 1:1 o que o usuário forneceu.
   */
  const stats = useMemo(() => {
    // Em LIVE só contamos entries efetivamente transcritas — os
    // placeholders ("transcribing") e falhas ("error") não inflam o
    // contador para o usuário não pensar que tem mais material do que
    // o Saul de fato consegue analisar.
    const liveDoneEntries = liveEntries.filter(
      (e) => e.status === "done" && e.text.trim().length > 0,
    )

    const transcriptSegs =
      mode === "live"
        ? liveDoneEntries.length
        : (uploadResult?.segments.length ?? 0)

    // Palavras da TRANSCRIÇÃO somente. A textarea exibe "Palavras" para
    // medir a audiência, não o tamanho dos documentos anexados.
    const transcriptWords =
      mode === "live"
        ? liveDoneEntries.reduce(
            (acc, e) => acc + e.text.split(/\s+/).filter(Boolean).length,
            0,
          )
        : (uploadResult?.text.split(/\s+/).filter(Boolean).length ?? 0)

    const flagged = report?.contradictions?.length ?? 0

    return {
      segs: transcriptSegs,
      wordCount: transcriptWords,
      flagged,
    }
  }, [mode, liveEntries, uploadResult, report])

  /* =================================== UI ================================= */

  return (
    <>
      <DashboardTopbar subtitle="Módulo IV · Saul — Inteligência sensorial" />
      <PageHeader
        index="IV"
        eyebrow="Saul"
        title={
          <>
            Os ouvidos absolutos da sua{" "}
            <span className="font-serif italic text-foreground">acareação</span>.
          </>
        }
        description="Transcrição precisa de audiências e depoimentos cruzada com os documentos do processo. Mapa de contradições, hesitações, alertas de risco e perguntas de acareação."
        actions={
          <>
            {/* Indicador de autosave — confirma para o usuário que
                tudo (transcrição, documentos, análise) está sendo
                salvo continuamente no banco. */}
            <SaveIndicator
              status={saveStatus}
              lastSavedAt={lastSavedAt}
              hasSession={!!sessionId}
            />
            <Link
              href="/dashboard/scanner/sessoes"
              className="inline-flex h-10 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-4 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
            >
              <History className="h-3.5 w-3.5" /> Histórico
            </Link>
          </>
        }
      />

      <div className="grid gap-5 px-6 py-8 lg:grid-cols-5 lg:px-8">
        {/* ===================== Coluna esquerda: controles ===================== */}
        <aside className="flex flex-col gap-5 lg:col-span-2">
          {/* Modo selector */}
          <div className="glass-card flex flex-col gap-4 rounded-2xl p-5">
            <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Modo de captura
            </span>
            <div className="grid grid-cols-2 gap-2">
              <ModeButton
                active={mode === "live"}
                onClick={() => setMode("live")}
                icon={<Radio className="h-3.5 w-3.5" />}
                label="Ao vivo"
                hint="Microfone do navegador"
              />
              <ModeButton
                active={mode === "upload"}
                onClick={() => setMode("upload")}
                icon={<Upload className="h-3.5 w-3.5" />}
                label="Áudio gravado"
                hint="Arquivo de áudio"
              />
            </div>
          </div>

          {/* LIVE controls */}
          {mode === "live" ? (
            <div className="glass-card flex flex-col gap-4 rounded-2xl p-5">
              <div className="flex items-center gap-3 border-b border-border/60 pb-4">
                <span
                  aria-hidden
                  className={
                    "flex h-9 w-9 items-center justify-center rounded-full border " +
                    (listening
                      ? "animate-ring-glow border-foreground/30 bg-foreground/[0.06] text-foreground"
                      : "border-border/60 bg-background/40 text-muted-foreground")
                  }
                >
                  {listening ? (
                    <Waves className="h-4 w-4" />
                  ) : (
                    <Mic className="h-4 w-4" />
                  )}
                </span>
                <div className="flex-1">
                  <p className="font-serif text-base text-foreground">
                    {listening ? "Captura ativa" : "Captura ociosa"}
                  </p>
                  <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                    {listening
                      ? `Em andamento · ${formatHMS(elapsed)}`
                      : "Pronto para iniciar"}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                  Locutor atual
                </label>
                <select
                  value={speaker}
                  onChange={(e) => setSpeaker(e.target.value)}
                  className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground outline-none transition-colors focus:border-foreground/40"
                >
                  <option value="Depoente">Depoente</option>
                  <option value="Testemunha">Testemunha</option>
                  <option value="Magistrado(a)">Magistrado(a)</option>
                  <option value="Advogado(a) da Autora">
                    Advogado(a) da Autora
                  </option>
                  <option value="Advogado(a) da Ré">Advogado(a) da Ré</option>
                  <option value="Ministério Público">Ministério Público</option>
                  <option value="Parte Autora">Parte Autora</option>
                  <option value="Parte Ré">Parte Ré</option>
                </select>
                <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  Troque antes de cada nova fala para identificar locutor.
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!listening ? (
                  <button
                    type="button"
                    onClick={startLive}
                    disabled={supported === false}
                    className="dark-button inline-flex h-10 items-center gap-2 rounded-md px-4 text-xs font-medium tracking-wide disabled:opacity-50"
                  >
                    <Mic className="h-3.5 w-3.5" /> Iniciar
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopLive}
                    className="inline-flex h-10 items-center gap-2 rounded-md border border-destructive/50 bg-destructive/15 px-4 text-xs uppercase tracking-[0.18em] text-destructive-foreground transition-colors hover:border-destructive/80"
                  >
                    <MicOff className="h-3.5 w-3.5" /> Parar
                  </button>
                )}
                <button
                  type="button"
                  onClick={clearLive}
                  disabled={liveEntries.length === 0 && !listening}
                  className="inline-flex h-10 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-4 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Limpar
                </button>
              </div>

              {liveError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive-foreground"
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5" />
                  <span>{liveError}</span>
                </div>
              ) : null}
              {supported === false ? (
                <div
                  role="status"
                  className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
                >
                  Captura de áudio indisponível neste navegador. Use Chrome,
                  Edge, Firefox ou Safari recente — ou envie um áudio gravado
                  no modo &quot;Áudio gravado&quot;.
                </div>
              ) : null}
              {permissionDenied ? (
                <div
                  role="status"
                  className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
                >
                  Permissão de microfone negada. Habilite o microfone para o
                  Specter nas configurações do navegador e clique em Iniciar
                  novamente.
                </div>
              ) : null}
              {/* Banner explicativo: captura continua quando a aba some.
                  Aparece apenas durante uma sessão ativa, em qualquer
                  visibilidade — para reforçar a expectativa do usuário. */}
              {listening ? (
                <div
                  role="status"
                  className={
                    "flex items-start gap-2 rounded-md border px-3 py-2 text-xs " +
                    (liveHidden
                      ? "border-gold/40 bg-gold/10 text-gold"
                      : "border-border/60 bg-background/40 text-muted-foreground")
                  }
                >
                  <EyeOff className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>
                    {liveHidden
                      ? "Capturando em segundo plano. Pode trocar de aba ou bloquear a tela — o microfone continua transcrevendo."
                      : "Captura contínua. Mesmo trocando de aba ou bloqueando a tela, o Saul transcreve a audiência."}
                  </span>
                </div>
              ) : null}
            </div>
          ) : null}

          {/* UPLOAD controls */}
          {mode === "upload" ? (
            <div className="glass-card flex flex-col gap-4 rounded-2xl p-5">
              <div className="flex items-center gap-3 border-b border-border/60 pb-4">
                <span
                  aria-hidden
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-gold/40 bg-gold/5 text-gold"
                >
                  <Upload className="h-4 w-4" />
                </span>
                <div className="flex-1">
                  <p className="font-serif text-base text-foreground">
                    Áudio gravado
                  </p>
                  <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                    Whisper-large-v3 · diarização heurística
                  </p>
                </div>
              </div>

              <div>
                <label
                  className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border/70 bg-background/40 p-6 text-center transition-colors hover:border-foreground/30"
                  htmlFor="saul-audio-input"
                >
                  <Upload className="h-5 w-5 text-gold/80" />
                  <span className="text-sm text-foreground">
                    {uploadFile ? uploadFile.name : "Selecionar áudio"}
                  </span>
                  <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                    mp3, m4a, wav, webm, flac, ogg · até 25 MB
                  </span>
                </label>
                <input
                  ref={fileInputRef}
                  id="saul-audio-input"
                  type="file"
                  accept="audio/*,video/webm"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    setUploadFile(f ?? null)
                    setUploadResult(null)
                    setUploadError(null)
                  }}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={transcribeUpload}
                  disabled={!uploadFile || uploading}
                  className="gold-button inline-flex h-10 items-center gap-2 rounded-md px-4 text-xs font-medium tracking-wide text-black disabled:opacity-50"
                >
                  {uploading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />{" "}
                      Transcrevendo…
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" /> Transcrever
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={clearUpload}
                  disabled={!uploadFile && !uploadResult}
                  className="inline-flex h-10 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-4 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Limpar
                </button>
              </div>

              {uploadError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive-foreground"
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5" />
                  <span>{uploadError}</span>
                </div>
              ) : null}
              {uploadResult ? (
                <div className="rounded-md border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-200">
                  <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" />{" "}
                  Transcrição concluída — {uploadResult.segments.length}{" "}
                  segmentos · {formatHMS(Math.round(uploadResult.duration))}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Documentos do processo */}
          <div className="glass-card flex flex-col gap-3 rounded-2xl p-5">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Documentos do processo
              </span>
              <span className="text-[10px] uppercase tracking-[0.18em] text-gold/80">
                {docs.length} carregado{docs.length === 1 ? "" : "s"}
              </span>
            </div>

            {docs.length > 0 ? (
              <ul className="flex flex-col gap-2">
                {docs.map((d) => (
                  <li
                    key={d.id}
                    className="flex items-start justify-between gap-3 rounded-md border border-border/60 bg-background/40 p-3"
                  >
                    <div className="flex flex-1 flex-col gap-1">
                      <span className="flex items-center gap-2 text-[12px] text-foreground">
                        <FileText className="h-3.5 w-3.5 text-gold/80" />
                        {d.name}
                      </span>
                      <span className="line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                        {d.content.slice(0, 180)}
                        {d.content.length > 180 ? "…" : ""}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeDoc(d.id)}
                      className="text-muted-foreground transition-colors hover:text-destructive-foreground"
                      aria-label={`Remover ${d.name}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}

            <div className="flex flex-col gap-2">
              <input
                type="text"
                value={docDraftName}
                onChange={(e) => setDocDraftName(e.target.value)}
                placeholder="Nome do documento (ex.: Contrato 12/03/2024)"
                className="h-9 rounded-md border border-border/80 bg-background/60 px-3 text-[12px] text-foreground outline-none transition-colors focus:border-foreground/40"
              />
              <textarea
                value={docDraftContent}
                onChange={(e) => setDocDraftContent(e.target.value)}
                placeholder="Cole o conteúdo do documento aqui (cláusulas, termos, depoimento anterior, contrato, etc.)"
                rows={3}
                className="rounded-md border border-border/80 bg-background/60 px-3 py-2 text-[12px] text-foreground outline-none transition-colors focus:border-foreground/40"
              />
              {/* Único botão "Adicionar" — agora multifuncional:
                  • se houver texto colado na textarea, salva como documento;
                  • se a textarea estiver vazia, abre o seletor de arquivos
                    aceitando QUALQUER tipo (txt, md, pdf, docx, json, etc.).
                  Mantemos um único affordance para o usuário não ficar
                  decidindo entre dois caminhos. */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (docDraftContent.trim()) {
                      addDocFromDraft()
                    } else {
                      docFileRef.current?.click()
                    }
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border/80 bg-secondary/40 px-3 text-[11px] uppercase tracking-[0.18em] text-foreground transition-colors hover:border-foreground/30"
                  title={
                    docDraftContent.trim()
                      ? "Salvar conteúdo colado como documento"
                      : "Selecionar um arquivo do computador"
                  }
                >
                  <Plus className="h-3 w-3" /> Adicionar
                </button>
                <input
                  ref={docFileRef}
                  type="file"
                  // Aceita qualquer tipo — extraímos texto conforme o
                  // formato dentro de addDocFromFile.
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) void addDocFromFile(f)
                    if (docFileRef.current) docFileRef.current.value = ""
                  }}
                />
              </div>
            </div>
          </div>

          {/* Contexto opcional */}
          <div className="glass-card flex flex-col gap-3 rounded-2xl p-5">
            <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Contexto do caso (opcional)
            </span>
            <textarea
              value={caseContext}
              onChange={(e) => setCaseContext(e.target.value)}
              placeholder="Ex.: Ação trabalhista — autor afirma ter trabalhado de 2019 a 2023; reclamada nega o vínculo."
              rows={3}
              className="rounded-md border border-border/80 bg-background/60 px-3 py-2 text-[12px] text-foreground outline-none transition-colors focus:border-foreground/40"
            />
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Segmentos" value={String(stats.segs)} />
            <Stat label="Palavras" value={String(stats.wordCount)} />
            <Stat
              label="Contradições"
              value={String(stats.flagged)}
              accent={stats.flagged > 0 ? "gold" : "neutral"}
            />
          </div>

          {/* Ação principal: análise tática */}
          <div className="glass-card flex flex-col gap-3 rounded-2xl border border-gold/30 bg-gold/[0.04] p-5">
            <div className="flex items-center gap-3">
              <span
                aria-hidden
                className="flex h-9 w-9 items-center justify-center rounded-full border border-gold/40 bg-gold/10 text-gold"
              >
                <Brain className="h-4 w-4" />
              </span>
              <div className="flex-1">
                <p className="font-serif text-base text-foreground">
                  Análise tática
                </p>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  Cruza a transcrição com os documentos e devolve o mapa
                  forense.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={runAnalysis}
              disabled={(!transcriptReady && docs.length === 0) || analyzing}
              className="gold-button inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 text-xs font-medium tracking-wide text-black disabled:opacity-50"
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Analisando…
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" /> Analisar
                </>
              )}
            </button>
            {analysisError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive-foreground"
              >
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5" />
                <span>{analysisError}</span>
              </div>
            ) : null}
            {!transcriptReady && docs.length === 0 ? (
              <p className="text-[11px] text-muted-foreground">
                Capture, envie um áudio ou anexe pelo menos um documento para
                liberar a análise.
              </p>
            ) : !transcriptReady ? (
              <p className="text-[11px] text-muted-foreground">
                Sem transcrição: a análise se concentrará em contradições entre
                os documentos anexados.
              </p>
            ) : null}
            {report?.verification &&
            report.verification.droppedContradictions +
              report.verification.droppedHesitations +
              report.verification.droppedLieAlerts +
              report.verification.droppedHeatmap >
              0 ? (
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                <span className="font-medium text-foreground">
                  Verificação anti-alucinação:
                </span>{" "}
                {report.verification.droppedContradictions +
                  report.verification.droppedHesitations +
                  report.verification.droppedLieAlerts +
                  report.verification.droppedHeatmap}{" "}
                citaç
                {report.verification.droppedContradictions +
                  report.verification.droppedHesitations +
                  report.verification.droppedLieAlerts +
                  report.verification.droppedHeatmap >
                1
                  ? "ões"
                  : "ão"}{" "}
                descartada
                {report.verification.droppedContradictions +
                  report.verification.droppedHesitations +
                  report.verification.droppedLieAlerts +
                  report.verification.droppedHeatmap >
                1
                  ? "s"
                  : ""}{" "}
                por não constar literalmente na fonte.
              </p>
            ) : null}
          </div>
        </aside>

        {/* ===================== Coluna direita: transcript & report ============ */}
        <section className="flex flex-col gap-5 lg:col-span-3">
          {/* Transcript */}
          <div className="glass-card flex h-full min-h-[420px] flex-col overflow-hidden rounded-2xl">
            <div className="flex items-center justify-between border-b border-border/60 px-5 py-3">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden
                  className={
                    "h-1.5 w-1.5 rounded-full " +
                    (mode === "live" && listening
                      ? "bg-gold shadow-[0_0_8px_oklch(0.78_0.13_85_/_0.8)] animate-pulse"
                      : uploadResult
                        ? "bg-gold shadow-[0_0_8px_oklch(0.78_0.13_85_/_0.8)]"
                        : "bg-muted-foreground/40")
                  }
                />
                <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                  {mode === "live"
                    ? listening
                      ? "Transcrição ao vivo"
                      : "Transcrição ao vivo"
                    : "Transcrição Whisper"}
                </span>
              </div>
                <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  {mode === "live"
                    ? "pt-BR"
                    : `pt-BR · ${uploadResult ? formatHMS(Math.round(uploadResult.duration)) : "—"}`}
                </span>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {/* LIVE transcript */}
              {mode === "live" ? (
                liveEntries.length === 0 ? (
                  <EmptyState
                    icon={<Mic className="h-8 w-8 text-gold/70" />}
                    title="O microfone aguarda."
                    description="Inicie a captura para que o Saul transcreva e indexe cada fala da audiência em tempo real, com Whisper-large-v3."
                  />
                ) : (
                  <ul className="flex flex-col gap-3">
                    {liveEntries.map((e) => (
                      <LiveEntryCard
                        key={e.id}
                        entry={e}
                        onFlag={() => flagLiveEntry(e.id)}
                      />
                    ))}
                  </ul>
                )
              ) : null}

              {/* UPLOAD transcript */}
              {mode === "upload" ? (
                !uploadResult ? (
                  <EmptyState
                    icon={<Upload className="h-8 w-8 text-gold/70" />}
                    title="Aguardando áudio."
                    description="Selecione um arquivo e clique em Transcrever para que o Whisper devolva os segmentos com oradores e timestamps."
                  />
                ) : (
                  <ul className="flex flex-col gap-3">
                    {uploadResult.segments.map((s) => (
                      <li
                        key={s.id}
                        className="rounded-lg border border-border/60 bg-background/40 p-3 transition-colors hover:border-border"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] uppercase tracking-[0.22em] text-gold">
                              {s.speaker}
                            </span>
                            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                              {formatTime(s.start)} → {formatTime(s.end)}
                            </span>
                          </div>
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-foreground">
                          {s.text.trim()}
                        </p>
                      </li>
                    ))}
                  </ul>
                )
              ) : null}
            </div>
          </div>

          {/* Report */}
          {report ? (
            <ReportPanel report={report} onExport={exportReport} />
          ) : analyzing ? (
            <div className="glass-card flex items-center gap-3 rounded-2xl p-5 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-gold" />
              Saul está cruzando a transcrição com os {docs.length}{" "}
              documento{docs.length === 1 ? "" : "s"}…
            </div>
          ) : null}
        </section>
      </div>
    </>
  )
}

/* ============================ subcomponents ============================== */

function ModeButton({
  active,
  onClick,
  icon,
  label,
  hint,
}: {
  active: boolean
  onClick: () => void
  icon: React.ReactNode
  label: string
  hint: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "flex flex-col items-start gap-1 rounded-md border px-3 py-2.5 text-left transition-colors " +
        (active
          ? "border-gold/50 bg-gold/10 text-foreground"
          : "border-border/80 bg-background/40 text-muted-foreground hover:border-gold/30 hover:text-foreground")
      }
    >
      <span className="flex items-center gap-1.5 text-[12px] font-medium">
        {icon}
        {label}
      </span>
      <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        {hint}
      </span>
    </button>
  )
}

/**
 * Card de UMA fala capturada ao vivo.
 *
 * Renderiza três estados:
 *  - status="transcribing": placeholder com spinner enquanto o Whisper
 *    devolve o texto. O usuário vê IMEDIATAMENTE que sua fala foi captada
 *    e está sendo processada (~1-2s).
 *  - status="done": card normal com o texto literal.
 *  - status="error": borda vermelha + mensagem do erro + botão re-tentar
 *    (na prática só "Sinalizar" funciona; o re-upload exigiria guardar o
 *    blob, o que pesa demais — preferimos transparência sobre a falha).
 */
function LiveEntryCard({
  entry: e,
  onFlag,
}: {
  entry: LiveEntry
  onFlag: () => void
}) {
  const isTranscribing = e.status === "transcribing"
  const isError = e.status === "error"

  return (
    <li
      className={
        "rounded-lg border bg-background/40 p-3 transition-colors " +
        (isError
          ? "border-destructive/40 bg-destructive/5"
          : e.flagged
            ? "border-gold/50 bg-gold/5"
            : isTranscribing
              ? "border-border/40"
              : "border-border/60 hover:border-border")
      }
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-[0.22em] text-gold">
            {e.speaker}
          </span>
          <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            {new Date(e.ts).toLocaleTimeString("pt-BR")}
          </span>
          {isTranscribing ? (
            <span className="inline-flex items-center gap-1 rounded border border-border/60 bg-background/60 px-1.5 py-0.5 text-[9px] uppercase tracking-[0.18em] text-muted-foreground">
              <Loader2 className="h-2.5 w-2.5 animate-spin" /> Transcrevendo
            </span>
          ) : null}
          {isError ? (
            <span className="rounded border border-destructive/40 bg-destructive/15 px-1.5 py-0.5 text-[9px] uppercase tracking-[0.18em] text-destructive-foreground">
              Falha
            </span>
          ) : null}
        </div>
        {!isTranscribing ? (
          <button
            type="button"
            onClick={onFlag}
            className={
              "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] uppercase tracking-[0.18em] transition-colors " +
              (e.flagged
                ? "border-gold/60 bg-gold/10 text-gold"
                : "border-border/80 text-muted-foreground hover:border-foreground/30 hover:text-foreground")
            }
          >
            <Flag className="h-3 w-3" />
            {e.flagged ? "Sinalizado" : "Sinalizar"}
          </button>
        ) : null}
      </div>
      {isTranscribing ? (
        <p className="mt-2 text-sm italic leading-relaxed text-muted-foreground">
          Transcrevendo trecho de áudio com Whisper…
        </p>
      ) : isError ? (
        <p className="mt-2 text-xs leading-relaxed text-destructive-foreground">
          Não foi possível transcrever este trecho.
          {e.errorMsg ? <span className="opacity-70"> · {e.errorMsg}</span> : null}
        </p>
      ) : (
        <p className="mt-2 text-sm leading-relaxed text-foreground">
          {e.text}
        </p>
      )}
    </li>
  )
}

function Stat({
  label,
  value,
  accent = "neutral",
}: {
  label: string
  value: string
  accent?: "neutral" | "gold"
}) {
  return (
    <div className="flex flex-col gap-1 rounded-md border border-border/60 bg-background/40 p-3">
      <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
        {label}
      </span>
      <span
        className={
          "font-serif text-2xl tracking-tight " +
          (accent === "gold" ? "text-gold" : "text-foreground")
        }
      >
        {value}
      </span>
    </div>
  )
}

function EmptyState({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode
  title: string
  description: string
}) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 text-center text-muted-foreground">
      {icon}
      <p className="font-serif text-lg tracking-tight text-foreground">
        {title}
      </p>
      <p className="max-w-xs text-pretty text-xs">{description}</p>
    </div>
  )
}

/* ----------------------------- Report panel ------------------------------ */

function ReportPanel({
  report,
  onExport,
}: {
  report: AnalysisReport
  onExport: () => void
}) {
  return (
    <div className="glass-card flex flex-col gap-5 overflow-x-clip rounded-2xl border border-gold/20 p-5">
      {/* overflow-x-clip evita que bordas saiam horizontalmente, MAS não
          corta texto na vertical — o relatório expande o quanto precisar
          e o scroll fica natural na página. */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="text-[10px] uppercase tracking-[0.22em] text-gold">
            Relatório tático · Saul
          </span>
          <h2 className="mt-1 font-serif text-xl tracking-tight text-foreground">
            Mapa forense da audiência
          </h2>
        </div>
        <button
          type="button"
          onClick={onExport}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border/80 bg-secondary/40 px-3 text-[11px] uppercase tracking-[0.18em] text-foreground transition-colors hover:border-foreground/30"
        >
          <Download className="h-3 w-3" /> JSON
        </button>
      </div>

      {report.summary ? (
        <p className="rounded-lg border border-border/60 bg-background/40 p-4 text-sm leading-relaxed text-foreground">
          {report.summary}
        </p>
      ) : null}

      {/* Contradictions */}
      <Section
        title="Contradições"
        accent="gold"
        count={report.contradictions?.length ?? 0}
      >
        {report.contradictions && report.contradictions.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {report.contradictions.map((c, i) => (
              <li
                key={i}
                className="rounded-lg border border-gold/30 bg-gold/[0.04] p-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] uppercase tracking-[0.22em] text-gold">
                    {c.speaker || "Orador"}
                  </span>
                  {c.audio_timestamp ? (
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {c.audio_timestamp}
                    </span>
                  ) : null}
                  {c.severity ? <SeverityBadge level={c.severity} /> : null}
                </div>
                <p className="mt-2 break-words text-sm leading-relaxed text-foreground">
                  &ldquo;{c.audio_excerpt}&rdquo;
                </p>
                {c.document_excerpt ? (
                  <div className="mt-3 rounded-md border border-border/60 bg-background/40 p-3 text-[12px] leading-relaxed text-muted-foreground">
                    <span className="text-[10px] uppercase tracking-[0.22em] text-foreground">
                      {c.document_reference || "Documento"}
                    </span>
                    <p className="mt-1 break-words">
                      &ldquo;{c.document_excerpt}&rdquo;
                    </p>
                  </div>
                ) : null}
                {c.explanation ? (
                  <p className="mt-3 break-words text-[12px] leading-relaxed text-muted-foreground">
                    {c.explanation}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyMini text="Nenhuma contradição relevante encontrada." />
        )}
      </Section>

      {/* Lie alerts */}
      <Section
        title="Alertas de risco de mentira"
        accent="destructive"
        count={report.lie_alerts?.length ?? 0}
      >
        {report.lie_alerts && report.lie_alerts.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {report.lie_alerts.map((l, i) => (
              <li
                key={i}
                className="rounded-lg border border-destructive/30 bg-destructive/[0.05] p-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] uppercase tracking-[0.22em] text-destructive-foreground">
                    {l.speaker || "Orador"}
                  </span>
                  {l.timestamp ? (
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {l.timestamp}
                    </span>
                  ) : null}
                  {typeof l.score === "number" ? (
                    <span className="rounded border border-destructive/40 bg-destructive/15 px-1.5 py-0.5 text-[10px] uppercase tracking-[0.18em] text-destructive-foreground">
                      Risco {l.score}/100
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 break-words text-sm leading-relaxed text-foreground">
                  &ldquo;{l.excerpt}&rdquo;
                </p>
                {l.reason ? (
                  <p className="mt-2 break-words text-[12px] leading-relaxed text-muted-foreground">
                    {l.reason}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyMini text="Sem indícios de mentira detectados." />
        )}
      </Section>

      {/* Hesitations */}
      <Section
        title="Hesitações & evasivas"
        accent="neutral"
        count={report.hesitations?.length ?? 0}
      >
        {report.hesitations && report.hesitations.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {report.hesitations.map((h, i) => (
              <li
                key={i}
                className="rounded-lg border border-border/60 bg-background/40 p-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] uppercase tracking-[0.22em] text-foreground">
                    {h.speaker || "Orador"}
                  </span>
                  {h.timestamp ? (
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {h.timestamp}
                    </span>
                  ) : null}
                </div>
                {/* break-words garante que palavras muito longas (URLs,
                    nomes técnicos) não estourem a largura do card e
                    truquem o texto visualmente. */}
                <p className="mt-2 break-words text-sm leading-relaxed text-foreground">
                  &ldquo;{h.excerpt}&rdquo;
                </p>
                {h.reason ? (
                  <p className="mt-2 break-words text-[12px] leading-relaxed text-muted-foreground">
                    {h.reason}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyMini text="Nenhuma hesitação relevante." />
        )}
      </Section>

      {/* Questions */}
      <Section
        title="Perguntas de acareação"
        accent="gold"
        count={report.questions?.length ?? 0}
      >
        {report.questions && report.questions.length > 0 ? (
          <ol className="flex flex-col gap-3">
            {report.questions.map((q, i) => (
              <li
                key={i}
                className="rounded-lg border border-border/60 bg-background/40 p-4"
              >
                <div className="flex items-start gap-3">
                  <span className="font-serif text-lg italic text-gold">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div className="flex-1">
                    {q.target ? (
                      <span className="text-[10px] uppercase tracking-[0.22em] text-foreground">
                        Para: {q.target}
                      </span>
                    ) : null}
                    <p className="mt-1 text-sm leading-relaxed text-foreground">
                      {q.question}
                    </p>
                    {q.rationale ? (
                      <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">
                        {q.rationale}
                      </p>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <EmptyMini text="Sem perguntas sugeridas." />
        )}
      </Section>

      {/* Heatmap */}
      <Section
        title="Mapa de calor"
        accent="neon"
        count={report.heatmap?.length ?? 0}
      >
        {report.heatmap && report.heatmap.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {report.heatmap.map((h, i) => (
              <li
                key={i}
                className={
                  "flex items-start gap-3 rounded-md border p-3 " +
                  heatmapClass(h.score)
                }
              >
                <span
                  aria-hidden
                  className={
                    "mt-1 h-2 w-2 shrink-0 rounded-full " + heatmapDot(h.score)
                  }
                />
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] uppercase tracking-[0.22em] text-foreground">
                      {h.speaker || "Orador"}
                    </span>
                    {h.timestamp ? (
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {h.timestamp}
                      </span>
                    ) : null}
                    <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                      {heatmapLabel(h.score)}
                    </span>
                  </div>
                  <p className="mt-1 text-[13px] leading-relaxed text-foreground">
                    &ldquo;{h.excerpt}&rdquo;
                  </p>
                  {h.reason ? (
                    <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                      {h.reason}
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyMini text="Mapa de calor vazio." />
        )}
      </Section>
    </div>
  )
}

type SectionAccent = "gold" | "neutral" | "destructive" | "neon"

function Section({
  title,
  accent,
  count,
  children,
}: {
  title: string
  accent: SectionAccent
  count: number
  children: React.ReactNode
}) {
  const accentClasses: Record<SectionAccent, string> = {
    gold: "text-gold",
    neutral: "text-foreground",
    destructive: "text-destructive-foreground",
    neon: "text-neon",
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h3
          className={
            "font-serif text-base tracking-tight " + accentClasses[accent]
          }
        >
          {title}
        </h3>
        <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          {count} {count === 1 ? "achado" : "achados"}
        </span>
      </div>
      {children}
    </div>
  )
}

function EmptyMini({ text }: { text: string }) {
  return (
    <div className="rounded-md border border-dashed border-border/60 bg-background/30 p-3 text-[12px] text-muted-foreground">
      {text}
    </div>
  )
}

function SeverityBadge({ level }: { level: "alta" | "media" | "baixa" }) {
  const cls =
    level === "alta"
      ? "border-destructive/40 bg-destructive/15 text-destructive-foreground"
      : level === "media"
        ? "border-gold/50 bg-gold/10 text-gold"
        : "border-border/80 bg-background/40 text-muted-foreground"
  return (
    <span
      className={
        "rounded border px-1.5 py-0.5 text-[10px] uppercase tracking-[0.18em] " +
        cls
      }
    >
      Severidade {level}
    </span>
  )
}

function heatmapClass(score?: number) {
  switch (score) {
    case 3:
      return "border-destructive/40 bg-destructive/[0.06]"
    case 2:
      return "border-gold/40 bg-gold/[0.05]"
    case 1:
      return "border-amber-500/30 bg-amber-500/[0.04]"
    default:
      return "border-border/60 bg-background/40"
  }
}
function heatmapDot(score?: number) {
  switch (score) {
    case 3:
      return "bg-destructive shadow-[0_0_6px_oklch(0.55_0.22_27_/_0.7)]"
    case 2:
      return "bg-gold shadow-[0_0_6px_oklch(0.78_0.13_85_/_0.7)]"
    case 1:
      return "bg-amber-500 shadow-[0_0_6px_oklch(0.75_0.16_75_/_0.6)]"
    default:
      return "bg-muted-foreground/50"
  }
}
function heatmapLabel(score?: number) {
  switch (score) {
    case 3:
      return "Contradição direta"
    case 2:
      return "Inconsistência interna"
    case 1:
      return "Hesitação"
    default:
      return "Neutro"
  }
}

/* ------------------------------ SaveIndicator -----------------------------
 *
 * Pequeno chip mostrado no header do Saul que confirma para o usuário
 * que a sessão (transcrição + documentos + análise) está sendo
 * persistida. Estados:
 *  - "idle"   sem conteúdo ainda → mostra "Auto-save"
 *  - "saving" PATCH em andamento → mostra "Salvando..."
 *  - "saved"  último PATCH ok → mostra "Salvo às HH:MM"
 *  - "error"  falhou → mostra "Falha ao salvar" em destaque
 *
 * Não bloqueia interação. Se algo der errado, o hook continua tentando
 * no próximo evento (debounce de 1.5s por mudança).
 */
function SaveIndicator({
  status,
  lastSavedAt,
  hasSession,
}: {
  status: "idle" | "saving" | "saved" | "error"
  lastSavedAt: number | null
  hasSession: boolean
}) {
  if (status === "saving") {
    return (
      <span className="inline-flex h-10 items-center gap-2 rounded-md border border-border/80 bg-background/40 px-3 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
        <Loader2 className="h-3 w-3 animate-spin" />
        Salvando…
      </span>
    )
  }
  if (status === "error") {
    return (
      <span className="inline-flex h-10 items-center gap-2 rounded-md border border-destructive/50 bg-destructive/10 px-3 text-[11px] uppercase tracking-[0.18em] text-destructive-foreground">
        <CloudOff className="h-3 w-3" />
        Falha ao salvar
      </span>
    )
  }
  if (status === "saved" && lastSavedAt) {
    const time = new Date(lastSavedAt).toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    })
    return (
      <span className="inline-flex h-10 items-center gap-2 rounded-md border border-border/80 bg-background/40 px-3 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
        <CheckCircle2 className="h-3 w-3 text-foreground/80" />
        Salvo às {time}
      </span>
    )
  }
  // idle — antes do primeiro save. Mostra mensagem diferente conforme
  // já temos sessão no banco ou não.
  return (
    <span className="inline-flex h-10 items-center gap-2 rounded-md border border-border/60 bg-background/30 px-3 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
      <Cloud className="h-3 w-3" />
      {hasSession ? "Auto-save ativo" : "Auto-save"}
    </span>
  )
}

/* -------------------------------- helpers -------------------------------- */

function formatTime(seconds: number) {
  const total = Math.max(0, Math.round(seconds))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number) => n.toString().padStart(2, "0")
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

function formatHMS(seconds: number) {
  return formatTime(seconds)
}
