"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import type { UIMessage } from "ai"
import type {
  ConselhoConversation,
  ConselhoConversationSummary,
} from "./types"

/**
 * useConselhoConversations
 * ---------------------------------------------------------------
 * Pequeno store cliente das conversas do Conselho IA.
 *
 * - Hidrata via GET /api/conselho/conversations no mount.
 * - Cria via POST quando a primeira mensagem do usuário sai.
 * - Persiste via PATCH (debounced) sempre que `messages` mudar
 *   após o turno terminar.
 * - Carrega o histórico completo de uma conversa via GET /:id.
 *
 * Não usamos SWR por uma razão: o snapshot das mensagens é
 * gerenciado pelo `useChat()` do AI SDK, então o componente já
 * é a fonte da verdade dentro da sessão. Este hook só sincroniza
 * com o servidor.
 */

interface ToastApi {
  error: (msg: string) => void
}

export function useConselhoConversations(toast?: ToastApi) {
  const [summaries, setSummaries] = useState<ConselhoConversationSummary[]>([])
  const [hydrated, setHydrated] = useState(false)
  const inFlight = useRef<Map<string, AbortController>>(new Map())

  // ── Hidratação inicial ───────────────────────────────────────
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch("/api/conselho/conversations", {
          method: "GET",
          headers: { "Content-Type": "application/json" },
        })
        if (!res.ok) {
          if (!cancelled) setHydrated(true)
          return
        }
        const data = (await res.json()) as {
          conversations?: ConselhoConversationSummary[]
        }
        if (cancelled) return
        setSummaries(data.conversations ?? [])
      } catch {
        /* silencioso — app trabalha em modo offline-tolerável */
      } finally {
        if (!cancelled) setHydrated(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // ── Operações ────────────────────────────────────────────────
  const createConversation = useCallback(
    async (args: {
      title?: string
      donna_client_id?: string | null
      messages?: UIMessage[]
    }): Promise<ConselhoConversation | null> => {
      try {
        const res = await fetch("/api/conselho/conversations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(args),
        })
        if (!res.ok) {
          toast?.error("Não foi possível criar a conversa.")
          return null
        }
        const data = (await res.json()) as { conversation: ConselhoConversation }
        const c = data.conversation
        // adiciona no topo sem o jsonb messages
        setSummaries((prev) => [
          {
            id: c.id,
            title: c.title,
            donna_client_id: c.donna_client_id,
            donna_workflow_id: c.donna_workflow_id,
            message_count: c.message_count,
            created_at: c.created_at,
            updated_at: c.updated_at,
          },
          ...prev.filter((p) => p.id !== c.id),
        ])
        return c
      } catch {
        toast?.error("Falha de rede ao criar a conversa.")
        return null
      }
    },
    [toast],
  )

  const loadConversation = useCallback(
    async (id: string): Promise<ConselhoConversation | null> => {
      try {
        const res = await fetch(`/api/conselho/conversations/${id}`, {
          method: "GET",
        })
        if (!res.ok) {
          if (res.status !== 404) toast?.error("Conversa indisponível.")
          return null
        }
        const data = (await res.json()) as { conversation: ConselhoConversation }
        return data.conversation
      } catch {
        toast?.error("Falha de rede ao abrir a conversa.")
        return null
      }
    },
    [toast],
  )

  /**
   * Atualiza a conversa no servidor. Aborta o request anterior do
   * mesmo id para evitar race-condition (último PATCH vence).
   */
  const updateConversation = useCallback(
    async (
      id: string,
      patch: {
        title?: string
        donna_client_id?: string | null
        messages?: UIMessage[]
      },
    ): Promise<void> => {
      // aborta request anterior do mesmo id
      const previous = inFlight.current.get(id)
      previous?.abort()
      const ctrl = new AbortController()
      inFlight.current.set(id, ctrl)

      try {
        const res = await fetch(`/api/conselho/conversations/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
          signal: ctrl.signal,
        })
        if (!res.ok) return
        const data = (await res.json()) as { conversation?: ConselhoConversation }
        const c = data.conversation
        if (!c) return
        setSummaries((prev) => {
          const next = prev.filter((p) => p.id !== c.id)
          return [
            {
              id: c.id,
              title: c.title,
              donna_client_id: c.donna_client_id,
              donna_workflow_id: c.donna_workflow_id,
              message_count: c.message_count,
              created_at: c.created_at,
              updated_at: c.updated_at,
            },
            ...next,
          ]
        })
      } catch {
        /* AbortError ou rede — silencioso, próxima atualização cobre */
      } finally {
        if (inFlight.current.get(id) === ctrl) inFlight.current.delete(id)
      }
    },
    [],
  )

  const deleteConversation = useCallback(
    async (id: string): Promise<boolean> => {
      try {
        const res = await fetch(`/api/conselho/conversations/${id}`, {
          method: "DELETE",
        })
        if (!res.ok) {
          toast?.error("Não foi possível remover a conversa.")
          return false
        }
        setSummaries((prev) => prev.filter((p) => p.id !== id))
        return true
      } catch {
        toast?.error("Falha de rede ao remover.")
        return false
      }
    },
    [toast],
  )

  return {
    summaries,
    hydrated,
    createConversation,
    loadConversation,
    updateConversation,
    deleteConversation,
  }
}
