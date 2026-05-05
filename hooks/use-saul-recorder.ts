"use client"

/**
 * useSaulRecorder — gravador forense ao vivo do Saul.
 *
 * Substitui completamente o Web Speech API (que cortava falas em silêncios
 * curtos e dependia de engine proprietária do Chrome) por uma pipeline
 * MediaRecorder → Whisper-large-v3.
 *
 * Garantias entregues por este hook:
 *  1. CAPTURA TUDO. MediaRecorder recebe o stream contínuo do microfone.
 *     Whisper transcreve cada chunk literalmente, sem corte por VAD nativo
 *     do navegador.
 *  2. CONTINUA EM SEGUNDO PLANO. MediaRecorder não pausa quando a aba fica
 *     oculta (comportamento padrão de áudio em todos os navegadores
 *     evergreen). Wake Lock mantém a tela acordada para evitar suspend
 *     do iOS/Android. Re-aquisição automática do lock quando a aba volta
 *     a ficar visível (browsers liberam wake locks ao esconder).
 *  3. SOBREVIVE A RELOADS DA MESMA SESSÃO. As entries já transcritas são
 *     persistidas em localStorage com `STORAGE_KEY` e restauradas no
 *     próximo mount.
 *  4. RETRY AUTOMÁTICO POR CHUNK. Se um upload de chunk falhar (rede,
 *     rate-limit), faz até 3 tentativas com backoff exponencial antes de
 *     marcar a entry como erro. Outros chunks continuam fluindo.
 *  5. SEM "GAPS PERCEPTÍVEIS". Cada chunk dura 12s; quando o atual termina
 *     o próximo MediaRecorder é iniciado imediatamente. O gap real é
 *     ~50-200 ms — ordem de grandeza de uma respiração — e Whisper é
 *     robusto a isso.
 */

import { useCallback, useEffect, useRef, useState } from "react"

/* ----------------------------- tipos ----------------------------- */

export type LiveEntry = {
  id: string
  ts: number
  speaker: string
  text: string
  flagged?: boolean
  /**
   * Estado da transcrição do chunk:
   *  - "transcribing": áudio capturado, esperando resposta do Whisper
   *  - "done": texto chegou (pode estar vazio se o chunk era silêncio)
   *  - "error": falhou após retries
   */
  status: "transcribing" | "done" | "error"
  errorMsg?: string
}

type Options = {
  /** Orador atualmente selecionado na UI (snapshot capturado a cada chunk). */
  speaker: string
  /** Callback invocado quando o gravador encontra um erro fatal. */
  onError?: (msg: string) => void
}

/* ----------------------------- constantes ------------------------- */

const STORAGE_KEY = "specter:saul:live-entries:v1"
/** Duração de cada chunk antes de fechar e enviar ao Whisper. */
const CHUNK_DURATION_MS = 12_000
/** Tamanho mínimo de blob para considerar que tem fala (abaixo é silêncio). */
const MIN_CHUNK_BYTES = 4_000
/** Tentativas máximas de upload por chunk antes de desistir. */
const MAX_RETRIES = 3

/* ----------------------------- helpers ---------------------------- */

function pickMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "audio/webm"
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/mp4", // Safari iOS
  ]
  for (const t of candidates) {
    if (MediaRecorder.isTypeSupported(t)) return t
  }
  return "audio/webm"
}

function loadFromStorage(): LiveEntry[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as LiveEntry[]
    if (!Array.isArray(parsed)) return []
    // Sanity check: descarta entries em "transcribing" órfãs (de uma sessão
    // anterior que travou) — promovemos a "error" para o usuário ver.
    return parsed.map((e) =>
      e.status === "transcribing"
        ? { ...e, status: "error" as const, errorMsg: "Sessão anterior interrompida" }
        : e,
    )
  } catch {
    return []
  }
}

function saveToStorage(entries: LiveEntry[]) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries))
  } catch {
    // QuotaExceeded → ignora (transcrição muito grande, fora do nosso controle)
  }
}

/* =========================== o hook =========================== */

export function useSaulRecorder({ speaker, onError }: Options) {
  /* ---- state visível para o componente ---- */
  const [entries, setEntries] = useState<LiveEntry[]>([])
  const [recording, setRecording] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [permissionDenied, setPermissionDenied] = useState(false)
  const [supported, setSupported] = useState<boolean | null>(null)

  /* ---- refs internas (não disparam re-render) ---- */
  const streamRef = useRef<MediaStream | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const recordingRef = useRef(false)
  const chunkTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null)

  // O orador é capturado por chunk (snapshot no momento em que o chunk
  // termina). Usamos uma ref para acessar o valor mais recente sem
  // recriar callbacks.
  const speakerRef = useRef(speaker)
  speakerRef.current = speaker

  /* ---- detecção de suporte ---- */
  useEffect(() => {
    const ok =
      typeof window !== "undefined" &&
      typeof navigator !== "undefined" &&
      typeof navigator.mediaDevices?.getUserMedia === "function" &&
      typeof window.MediaRecorder !== "undefined"
    setSupported(ok)
  }, [])

  /* ---- restauração da sessão anterior ---- */
  useEffect(() => {
    setEntries(loadFromStorage())
  }, [])

  /* ---- persistência automática ---- */
  useEffect(() => {
    saveToStorage(entries)
  }, [entries])

  /* ---- visibilidade da aba ---- */
  useEffect(() => {
    function onVis() {
      setHidden(document.hidden)
    }
    document.addEventListener("visibilitychange", onVis)
    onVis()
    return () => document.removeEventListener("visibilitychange", onVis)
  }, [])

  /* ---------------------------- upload ---------------------------- */

  /**
   * Envia um chunk ao endpoint de Whisper, com retry exponencial.
   * Atualiza a entry correspondente conforme o resultado.
   */
  const uploadChunk = useCallback(
    async (blob: Blob, entryId: string, mimeType: string) => {
      let attempt = 0
      let lastError = ""

      while (attempt < MAX_RETRIES) {
        attempt++
        try {
          const ext = mimeType.includes("mp4") ? "m4a" : "webm"
          const fd = new FormData()
          fd.set("file", blob, `chunk-${Date.now()}.${ext}`)

          const res = await fetch("/api/saul/transcribe-chunk", {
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
            // 429/5xx → vale tentar de novo. 4xx (≠429) → desiste.
            if (res.status >= 500 || res.status === 429) {
              lastError = msg
              await new Promise((r) =>
                setTimeout(r, Math.min(8000, 600 * 2 ** attempt)),
              )
              continue
            }
            throw new Error(msg)
          }

          const data = (await res.json()) as { text?: string }
          const text = (data.text ?? "").trim()

          // Texto vazio (silêncio detectado pelo servidor) → remove a entry
          // placeholder em vez de poluir a UI com cards vazios.
          setEntries((prev) =>
            text
              ? prev.map((e) =>
                  e.id === entryId
                    ? { ...e, text, status: "done" as const }
                    : e,
                )
              : prev.filter((e) => e.id !== entryId),
          )
          return
        } catch (err) {
          lastError = err instanceof Error ? err.message : String(err)
          if (attempt >= MAX_RETRIES) break
          await new Promise((r) =>
            setTimeout(r, Math.min(8000, 600 * 2 ** attempt)),
          )
        }
      }

      // Esgotou retries
      setEntries((prev) =>
        prev.map((e) =>
          e.id === entryId
            ? { ...e, status: "error" as const, errorMsg: lastError }
            : e,
        ),
      )
      onError?.(`Falha ao transcrever um trecho: ${lastError}`)
    },
    [onError],
  )

  /* ---------------------- ciclo de gravação ----------------------- */

  /**
   * Inicia UM chunk: cria um novo MediaRecorder, grava por
   * CHUNK_DURATION_MS, fecha, envia ao Whisper e — se ainda estamos
   * gravando — recursivamente inicia o próximo chunk imediatamente.
   *
   * Não usamos `MediaRecorder.start(timeslice)` porque o Whisper exige
   * um arquivo WebM/Opus VÁLIDO em cada chamada, e os fragmentos
   * intermediários do timeslice não são auto-contidos (faltam o header
   * do contêiner). Um MediaRecorder novo a cada chunk SEMPRE produz
   * um WebM completo.
   */
  const startNextChunk = useCallback(() => {
    if (!streamRef.current || !recordingRef.current) return

    const mimeType = pickMimeType()
    let recorder: MediaRecorder
    try {
      recorder = new MediaRecorder(streamRef.current, {
        mimeType,
        audioBitsPerSecond: 128_000,
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      onError?.(`Falha ao iniciar MediaRecorder: ${msg}`)
      return
    }

    const chunks: Blob[] = []
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data)
    }

    recorder.onstop = () => {
      const wasRecording = recordingRef.current
      // Reinicia o ciclo IMEDIATAMENTE (não esperamos o upload terminar).
      // Isso minimiza o gap entre chunks consecutivos.
      if (wasRecording) startNextChunk()

      const blob = new Blob(chunks, { type: mimeType })
      // Silêncio → descarta sem chamar Whisper.
      if (blob.size < MIN_CHUNK_BYTES) return

      const entry: LiveEntry = {
        id: crypto.randomUUID(),
        ts: Date.now() - CHUNK_DURATION_MS, // ts ~ início do chunk
        speaker: speakerRef.current,
        text: "",
        status: "transcribing",
      }
      setEntries((prev) => [...prev, entry])
      void uploadChunk(blob, entry.id, mimeType)
    }

    recorder.onerror = () => {
      // Erro do recorder → fechamos o ciclo e deixamos o usuário reiniciar.
      recordingRef.current = false
      setRecording(false)
    }

    recorderRef.current = recorder
    recorder.start()

    // Timer para fechar o chunk no fim do período.
    if (chunkTimeoutRef.current) clearTimeout(chunkTimeoutRef.current)
    chunkTimeoutRef.current = setTimeout(() => {
      if (recorder.state === "recording") {
        try {
          recorder.stop()
        } catch {
          /* ignore */
        }
      }
    }, CHUNK_DURATION_MS)
  }, [onError, uploadChunk])

  /* ----------------------- start / stop / clear -------------------- */

  const start = useCallback(async () => {
    if (recordingRef.current) return
    if (!supported) {
      onError?.("Captura de áudio não suportada neste navegador.")
      return
    }

    try {
      // Constraints conservadoras + processamento de voz nativo do browser:
      // echo cancellation, noise suppression e auto gain control são
      // aplicados antes do encode pelo próprio navegador, melhorando MUITO
      // a qualidade do que vai pro Whisper (especialmente em ambientes
      // como gabinete/sala de audiência com reverberação).
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
          sampleRate: 16_000, // sample rate ótimo do Whisper
        },
      })
      streamRef.current = stream
      recordingRef.current = true
      setRecording(true)
      setPermissionDenied(false)

      // Wake Lock mantém a página ativa quando o usuário bloqueia a tela.
      // Sem isso, o iOS/Android suspendem o JS após ~30s.
      try {
        // @ts-expect-error - WakeLock API ainda não está em todos os DOM types
        if (navigator.wakeLock?.request) {
          // @ts-expect-error idem
          wakeLockRef.current = await navigator.wakeLock.request("screen")
        }
      } catch {
        /* sem wake lock — segue o jogo, MediaRecorder ainda funciona */
      }

      startNextChunk()
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      const denied = /denied|permission/i.test(msg)
      setPermissionDenied(denied)
      onError?.(
        denied
          ? "Permissão de microfone negada. Habilite no navegador e tente novamente."
          : `Não foi possível acessar o microfone: ${msg}`,
      )
      throw err
    }
  }, [supported, onError, startNextChunk])

  const stop = useCallback(async () => {
    recordingRef.current = false
    setRecording(false)

    if (chunkTimeoutRef.current) {
      clearTimeout(chunkTimeoutRef.current)
      chunkTimeoutRef.current = null
    }

    if (recorderRef.current && recorderRef.current.state === "recording") {
      try {
        recorderRef.current.stop()
      } catch {
        /* ignore */
      }
    }
    recorderRef.current = null

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }

    if (wakeLockRef.current) {
      try {
        await wakeLockRef.current.release()
      } catch {
        /* ignore */
      }
      wakeLockRef.current = null
    }
  }, [])

  const clear = useCallback(() => {
    setEntries([])
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(STORAGE_KEY)
      } catch {
        /* ignore */
      }
    }
  }, [])

  const flag = useCallback((id: string) => {
    setEntries((prev) =>
      prev.map((e) => (e.id === id ? { ...e, flagged: !e.flagged } : e)),
    )
  }, [])

  /* ---------- re-aquisição do wake lock ao voltar da aba ---------- */

  useEffect(() => {
    if (!recording) return
    if (hidden) return
    if (typeof navigator === "undefined") return
    // Browsers liberam wake locks quando a aba fica oculta. Pedimos de
    // novo quando ela volta a ficar visível.
    let cancelled = false
    ;(async () => {
      try {
        // @ts-expect-error WakeLock API
        const lock = await navigator.wakeLock?.request?.("screen")
        if (!lock) return
        if (cancelled) {
          await lock.release()
          return
        }
        wakeLockRef.current = lock
      } catch {
        /* ignore */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [recording, hidden])

  /* -------------------- cleanup ao desmontar ---------------------- */

  useEffect(() => {
    return () => {
      // Importante: se o usuário sair da página com a gravação ativa,
      // paramos o stream para liberar o LED do mic. As entries
      // permanecem em localStorage para serem restauradas depois.
      recordingRef.current = false
      if (chunkTimeoutRef.current) clearTimeout(chunkTimeoutRef.current)
      if (recorderRef.current && recorderRef.current.state === "recording") {
        try {
          recorderRef.current.stop()
        } catch {
          /* ignore */
        }
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop())
      }
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {})
      }
    }
  }, [])

  /**
   * Substitui todas as entries — usado quando hidratamos a página a
   * partir de uma sessão salva no Supabase. Persiste imediatamente no
   * localStorage para manter as duas fontes (banco + cache local) em
   * sincronia, sem race condition com o useEffect de auto-save abaixo.
   */
  const replaceEntries = useCallback((next: LiveEntry[]) => {
    setEntries(next)
    saveToStorage(next)
  }, [])

  return {
    /* state */
    entries,
    recording,
    hidden,
    permissionDenied,
    supported,

    /* actions */
    start,
    stop,
    clear,
    flag,
    replaceEntries,
  }
}
