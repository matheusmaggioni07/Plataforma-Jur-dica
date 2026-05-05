"use client"

/**
 * useSaulSession — persistência completa da sessão do módulo Saul.
 *
 * Arquitetura:
 *  1. Quando a página `/dashboard/scanner` monta com `?session=ID`, faz
 *     GET na sessão e devolve o `initialSnapshot` para o componente
 *     hidratar seu estado (entries, uploadResult, documents, report,
 *     contexto, modo, título).
 *  2. Quando NÃO há sessão atual mas o usuário começa a usar (entries
 *     transcritas, upload concluído, documento anexado ou contexto
 *     digitado), `ensureSession()` cria uma sessão no banco e a URL
 *     ganha o `?session=ID` — silenciosamente, sem reload.
 *  3. Em cada mudança relevante, agendamos um PATCH debounced de
 *     1.5s. Mudanças subsequentes resetam o timer; o último estado
 *     é o que vai pro banco — comportamento clássico de "auto-save"
 *     de editores profissionais (Notion, Google Docs).
 *  4. Em `flush()` (chamado em `beforeunload`/`pagehide`), forçamos
 *     o último PATCH síncrono via `keepalive: true` — o browser
 *     entrega a request mesmo se a aba for fechada na sequência.
 *
 * O hook é o ÚNICO ponto de I/O com `/api/saul/sessions`. O componente
 * só precisa chamar `save({...})` com o snapshot atual.
 */

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"

/* ----------------------------- tipos públicos ----------------------------- */

export type SaulSnapshot = {
  title: string
  mode: "live" | "upload"
  transcriptText: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  entries: any[]
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  uploadResult: any | null
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  documents: any[]
  contextText: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  report: any | null
  durationSeconds: number
  segmentCount: number
  wordCount: number
  documentCount: number
}

export type SaulSessionStatus = "idle" | "saving" | "saved" | "error"

const DEBOUNCE_MS = 1500

/* ------------------------------ helpers ------------------------------ */

/**
 * Compara dois snapshots por igualdade rasa de campos relevantes.
 * Evita PATCHs redundantes: se o re-render aconteceu mas nada que vai
 * pro banco mudou (ex.: usuário só trocou o select de "Locutor"), não
 * dispara request.
 */
function snapshotsEqual(a: SaulSnapshot, b: SaulSnapshot): boolean {
  return (
    a.title === b.title &&
    a.mode === b.mode &&
    a.transcriptText === b.transcriptText &&
    a.contextText === b.contextText &&
    a.durationSeconds === b.durationSeconds &&
    a.segmentCount === b.segmentCount &&
    a.wordCount === b.wordCount &&
    a.documentCount === b.documentCount &&
    JSON.stringify(a.entries) === JSON.stringify(b.entries) &&
    JSON.stringify(a.uploadResult) === JSON.stringify(b.uploadResult) &&
    JSON.stringify(a.documents) === JSON.stringify(b.documents) &&
    JSON.stringify(a.report) === JSON.stringify(b.report)
  )
}

/**
 * Heurística de "tem conteúdo" — só criamos sessão no banco quando o
 * usuário de fato produziu algo. Caso contrário, abrir a tela do Saul
 * geraria sessões vazias toda vez.
 */
function hasContent(s: SaulSnapshot): boolean {
  return (
    s.transcriptText.trim().length > 0 ||
    s.entries.length > 0 ||
    !!s.uploadResult ||
    s.documents.length > 0 ||
    s.contextText.trim().length > 0 ||
    !!s.report
  )
}

/**
 * Converte snapshot do cliente em payload do banco (snake_case + flags
 * derivadas). Concentrar isso aqui evita que o componente da UI
 * conheça os nomes exatos das colunas.
 */
function toPayload(s: SaulSnapshot) {
  return {
    title: s.title,
    mode: s.mode,
    transcript_text: s.transcriptText,
    entries: s.entries,
    upload_result: s.uploadResult,
    documents: s.documents,
    context_text: s.contextText,
    report: s.report,
    duration_seconds: s.durationSeconds,
    segment_count: s.segmentCount,
    word_count: s.wordCount,
    document_count: s.documentCount,
    has_report: !!s.report,
  }
}

/* ------------------------------ tipos remotos ------------------------------ */

type RemoteSession = {
  id: string
  title: string
  mode: "live" | "upload"
  transcript_text: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  entries: any[] | null
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  upload_result: any | null
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  documents: any[] | null
  context_text: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  report: any | null
  duration_seconds: number
  segment_count: number
  word_count: number
  document_count: number
  created_at: string
  updated_at: string
}

export type LoadedSession = {
  id: string
  snapshot: SaulSnapshot
  createdAt: string
  updatedAt: string
}

/* ============================== o hook ============================== */

export function useSaulSession() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const sessionIdFromUrl = searchParams.get("session")

  const [sessionId, setSessionId] = useState<string | null>(sessionIdFromUrl)
  const [initial, setInitial] = useState<LoadedSession | null>(null)
  const [loading, setLoading] = useState<boolean>(!!sessionIdFromUrl)
  const [status, setStatus] = useState<SaulSessionStatus>("idle")
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null)

  /**
   * Snapshot mais recente que o componente nos passou via save().
   * Mantemos numa ref para a função debounçada sempre enviar o estado
   * mais novo (e não o que estava no escopo da chamada original).
   */
  const pendingRef = useRef<SaulSnapshot | null>(null)
  const lastSentRef = useRef<SaulSnapshot | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const sessionIdRef = useRef<string | null>(sessionIdFromUrl)
  sessionIdRef.current = sessionId

  /* ------------------------ carregar sessão da URL ------------------------ */

  useEffect(() => {
    if (!sessionIdFromUrl) {
      setLoading(false)
      return
    }
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch(
          `/api/saul/sessions/${sessionIdFromUrl}`,
          { cache: "no-store" },
        )
        if (!res.ok) {
          // 404/403 → limpa a URL para o usuário não ficar preso numa
          // sessão que não existe mais.
          if (!cancelled) {
            setSessionId(null)
            setInitial(null)
            setLoading(false)
            const url = new URL(window.location.href)
            url.searchParams.delete("session")
            window.history.replaceState({}, "", url.toString())
          }
          return
        }
        const json = (await res.json()) as { session: RemoteSession }
        if (cancelled) return
        const r = json.session
        const snapshot: SaulSnapshot = {
          title: r.title ?? "",
          mode: r.mode ?? "live",
          transcriptText: r.transcript_text ?? "",
          entries: r.entries ?? [],
          uploadResult: r.upload_result ?? null,
          documents: r.documents ?? [],
          contextText: r.context_text ?? "",
          report: r.report ?? null,
          durationSeconds: r.duration_seconds ?? 0,
          segmentCount: r.segment_count ?? 0,
          wordCount: r.word_count ?? 0,
          documentCount: r.document_count ?? 0,
        }
        setInitial({
          id: r.id,
          snapshot,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        })
        // pendingRef e lastSentRef começam idênticos ao que veio do
        // banco — assim o primeiro save() do componente não dispara
        // PATCH redundante.
        pendingRef.current = snapshot
        lastSentRef.current = snapshot
      } catch {
        if (!cancelled) {
          setSessionId(null)
          setInitial(null)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [sessionIdFromUrl])

  /* ------------------------ criar sessão sob demanda ----------------------- */

  /**
   * Garante que existe uma sessão no banco para o estado atual e
   * devolve seu id. Se ainda não existe, cria — e atualiza a URL com
   * `?session=ID` sem reload (replaceState), para que F5 ou compartilhar
   * o link continuem trazendo a mesma sessão.
   */
  const ensureSession = useCallback(
    async (snapshot: SaulSnapshot): Promise<string | null> => {
      if (sessionIdRef.current) return sessionIdRef.current
      try {
        const res = await fetch("/api/saul/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: snapshot.title,
            mode: snapshot.mode,
          }),
        })
        if (!res.ok) return null
        const { id } = (await res.json()) as { id: string }
        sessionIdRef.current = id
        setSessionId(id)
        // Reflete na URL sem disparar navegação.
        try {
          const url = new URL(window.location.href)
          url.searchParams.set("session", id)
          window.history.replaceState({}, "", url.toString())
        } catch {
          /* SSR / iframe sem permissão — ignora */
        }
        return id
      } catch {
        return null
      }
    },
    [],
  )

  /* ----------------------------- patch direto ---------------------------- */

  const patchSession = useCallback(
    async (id: string, snapshot: SaulSnapshot, opts?: { keepalive?: boolean }) => {
      try {
        setStatus("saving")
        const res = await fetch(`/api/saul/sessions/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(toPayload(snapshot)),
          keepalive: opts?.keepalive,
        })
        if (!res.ok) {
          setStatus("error")
          return false
        }
        lastSentRef.current = snapshot
        setLastSavedAt(Date.now())
        setStatus("saved")
        return true
      } catch {
        setStatus("error")
        return false
      }
    },
    [],
  )

  /* --------------------- save() público (debounced) --------------------- */

  /**
   * Pública — o componente chama em cada efeito que reage a uma
   * mudança de estado relevante. Internamente:
   *  - guarda o snapshot mais recente
   *  - se ainda não há sessão E o snapshot tem conteúdo → cria
   *  - reagenda o PATCH debounçado
   */
  const save = useCallback(
    (snapshot: SaulSnapshot) => {
      pendingRef.current = snapshot

      // Não há nada para salvar e nem sessão criada ainda → no-op.
      if (!sessionIdRef.current && !hasContent(snapshot)) return

      // Cria sessão na primeira vez que houver conteúdo.
      if (!sessionIdRef.current) {
        void ensureSession(snapshot).then((id) => {
          if (!id) return
          // Após criar, dispara o ciclo de save normal abaixo.
          if (timerRef.current) clearTimeout(timerRef.current)
          timerRef.current = setTimeout(() => {
            const latest = pendingRef.current
            if (!latest) return
            void patchSession(id, latest)
          }, DEBOUNCE_MS)
        })
        return
      }

      // Sessão já existe — debounce normal.
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => {
        const latest = pendingRef.current
        const id = sessionIdRef.current
        if (!latest || !id) return
        if (lastSentRef.current && snapshotsEqual(latest, lastSentRef.current)) {
          return
        }
        void patchSession(id, latest)
      }, DEBOUNCE_MS)
    },
    [ensureSession, patchSession],
  )

  /* ----------------------- flush (beforeunload) ----------------------- */

  const flush = useCallback(() => {
    const id = sessionIdRef.current
    const latest = pendingRef.current
    if (!id || !latest) return
    if (lastSentRef.current && snapshotsEqual(latest, lastSentRef.current)) {
      return
    }
    if (timerRef.current) clearTimeout(timerRef.current)
    void patchSession(id, latest, { keepalive: true })
  }, [patchSession])

  useEffect(() => {
    function onBeforeUnload() {
      flush()
    }
    window.addEventListener("pagehide", onBeforeUnload)
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => {
      window.removeEventListener("pagehide", onBeforeUnload)
      window.removeEventListener("beforeunload", onBeforeUnload)
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [flush])

  /* ------------------------------- renomear ------------------------------ */

  const rename = useCallback(
    async (newTitle: string) => {
      const id = sessionIdRef.current
      if (!id) return
      await fetch(`/api/saul/sessions/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle.slice(0, 200) }),
      })
    },
    [],
  )

  /* ----------------------------- nova sessão ----------------------------- */

  /**
   * "Nova sessão" — limpa a URL e o estado interno do hook. O componente
   * deve, em paralelo, limpar suas próprias state vars (entries, docs,
   * report). Não deletamos a sessão antiga; ela permanece no histórico.
   */
  const startNew = useCallback(() => {
    sessionIdRef.current = null
    setSessionId(null)
    setInitial(null)
    setLastSavedAt(null)
    setStatus("idle")
    pendingRef.current = null
    lastSentRef.current = null
    if (timerRef.current) clearTimeout(timerRef.current)
    try {
      const url = new URL(window.location.href)
      url.searchParams.delete("session")
      router.replace(url.pathname + (url.search ? url.search : ""))
    } catch {
      /* ignore */
    }
  }, [router])

  return {
    sessionId,
    initial,
    loading,
    status,
    lastSavedAt,
    save,
    flush,
    rename,
    startNew,
  }
}
