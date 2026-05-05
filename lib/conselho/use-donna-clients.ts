"use client"

import { useCallback, useEffect, useState } from "react"
import type { CreateClientPayload, DonnaClient } from "@/lib/donna/types"

interface ToastApi {
  error: (msg: string) => void
}

/**
 * useDonnaClients
 * ---------------------------------------------------------------
 * Bridge entre Conselho e Donna: o seletor de "Cliente / Caso"
 * do Conselho usa exatamente o catálogo de clientes que vive na
 * Donna. Cadastros feitos aqui aparecem lá, e vice-versa.
 */
export function useDonnaClients(toast?: ToastApi) {
  const [clients, setClients] = useState<DonnaClient[]>([])
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch("/api/donna/clients", {
          headers: { "Content-Type": "application/json" },
        })
        if (!res.ok) {
          if (!cancelled) setHydrated(true)
          return
        }
        const data = (await res.json()) as { clients?: DonnaClient[] }
        if (cancelled) return
        setClients(data.clients ?? [])
      } catch {
        /* silencioso */
      } finally {
        if (!cancelled) setHydrated(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const createClientRecord = useCallback(
    async (payload: CreateClientPayload): Promise<DonnaClient | null> => {
      try {
        const res = await fetch("/api/donna/clients", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string }
          if (data.error === "name_required") {
            toast?.error("Informe o nome do cliente.")
          } else {
            toast?.error("Não foi possível criar o cliente.")
          }
          return null
        }
        const data = (await res.json()) as { client: DonnaClient }
        setClients((prev) => {
          const next = [data.client, ...prev.filter((c) => c.id !== data.client.id)]
          next.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
          return next
        })
        return data.client
      } catch {
        toast?.error("Falha de rede ao criar o cliente.")
        return null
      }
    },
    [toast],
  )

  return { clients, hydrated, createClientRecord }
}
