"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { createClient } from "@/lib/supabase/client"

export interface ActivityEvent {
  id: string
  module: string
  kind: string
  title: string
  detail: string | null
  meta: Record<string, unknown> | null
  created_at: string
}

export interface ActivityStats {
  pecas: number
  pecasDelta: number
  audiencias: number
  audienciasDelta: number
  hoursSavedMonth: number
  predictiveAccuracy: number | null
  predictiveSample: number
}

const EMPTY_STATS: ActivityStats = {
  pecas: 0,
  pecasDelta: 0,
  audiencias: 0,
  audienciasDelta: 0,
  hoursSavedMonth: 0,
  predictiveAccuracy: null,
  predictiveSample: 0,
}

/**
 * Feed de atividades em tempo real.
 *  - Carrega initialEvents (do RSC) na primeira renderização
 *  - Inscreve-se no canal realtime das tabelas activity_events do usuário logado
 *  - Faz prepend imediato no array quando chega INSERT
 */
export function useActivityFeed(initial: ActivityEvent[]): ActivityEvent[] {
  const [events, setEvents] = useState<ActivityEvent[]>(initial)

  useEffect(() => {
    const supabase = createClient()
    let userId: string | null = null
    let mounted = true

    const channelRef: { current: ReturnType<typeof supabase.channel> | null } = {
      current: null,
    }

    void (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!mounted || !user) return
      userId = user.id

      channelRef.current = supabase
        .channel(`activity:${userId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "activity_events",
            filter: `user_id=eq.${userId}`,
          },
          (payload) => {
            const row = payload.new as ActivityEvent
            setEvents((prev) => {
              if (prev.some((e) => e.id === row.id)) return prev
              return [row, ...prev].slice(0, 12)
            })
          },
        )
        .subscribe()
    })()

    return () => {
      mounted = false
      if (channelRef.current) {
        void supabase.removeChannel(channelRef.current)
      }
    }
  }, [])

  return events
}

/**
 * Estatísticas em tempo real.
 *  - Recebe initial vinda do RSC para SSR sem flicker
 *  - Re-busca /api/activity/stats sempre que chega um novo evento INSERT
 */
export function useActivityStats(initial: ActivityStats = EMPTY_STATS): ActivityStats {
  const [stats, setStats] = useState<ActivityStats>(initial)
  const inFlight = useRef(false)

  const refresh = useCallback(async () => {
    if (inFlight.current) return
    inFlight.current = true
    try {
      const r = await fetch("/api/activity/stats", { cache: "no-store" })
      if (r.ok) {
        const json = (await r.json()) as ActivityStats
        setStats(json)
      }
    } catch {
      // silently ignore
    } finally {
      inFlight.current = false
    }
  }, [])

  useEffect(() => {
    const supabase = createClient()
    let mounted = true
    const channelRef: { current: ReturnType<typeof supabase.channel> | null } = {
      current: null,
    }

    void (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!mounted || !user) return
      channelRef.current = supabase
        .channel(`stats:${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "activity_events",
            filter: `user_id=eq.${user.id}`,
          },
          () => {
            void refresh()
          },
        )
        .subscribe()
    })()

    return () => {
      mounted = false
      if (channelRef.current) {
        void supabase.removeChannel(channelRef.current)
      }
    }
  }, [refresh])

  return stats
}
