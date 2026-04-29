"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { createClient } from "@/lib/supabase/client"

export interface NotificationItem {
  id: string
  module: string | null
  title: string
  detail: string | null
  link: string | null
  read_at: string | null
  created_at: string
}

interface NotificationsState {
  items: NotificationItem[]
  unread: number
  loading: boolean
}

interface UseNotificationsApi extends NotificationsState {
  refresh: () => Promise<void>
  markAllRead: () => Promise<void>
  markRead: (id: string) => Promise<void>
}

/**
 * Sino de notificações em tempo real.
 * - Faz fetch inicial em /api/notifications
 * - Subscribe no canal realtime: novas linhas dão prepend e incrementam unread
 * - Atualizações de read_at refazem o count
 */
export function useNotifications(): UseNotificationsApi {
  const [state, setState] = useState<NotificationsState>({
    items: [],
    unread: 0,
    loading: true,
  })
  const inFlight = useRef(false)

  const refresh = useCallback(async () => {
    if (inFlight.current) return
    inFlight.current = true
    try {
      const r = await fetch("/api/notifications", { cache: "no-store" })
      if (r.ok) {
        const json = (await r.json()) as { items: NotificationItem[]; unread: number }
        setState({ items: json.items, unread: json.unread, loading: false })
      } else {
        setState((s) => ({ ...s, loading: false }))
      }
    } catch {
      setState((s) => ({ ...s, loading: false }))
    } finally {
      inFlight.current = false
    }
  }, [])

  const markAllRead = useCallback(async () => {
    setState((s) => ({
      ...s,
      unread: 0,
      items: s.items.map((it) =>
        it.read_at ? it : { ...it, read_at: new Date().toISOString() },
      ),
    }))
    try {
      await fetch("/api/notifications", { method: "POST" })
    } catch {
      void refresh()
    }
  }, [refresh])

  const markRead = useCallback(
    async (id: string) => {
      setState((s) => {
        const items = s.items.map((it) =>
          it.id === id && !it.read_at ? { ...it, read_at: new Date().toISOString() } : it,
        )
        const unread = items.filter((it) => !it.read_at).length
        return { ...s, items, unread }
      })
      try {
        await fetch(`/api/notifications?id=${encodeURIComponent(id)}`, { method: "POST" })
      } catch {
        void refresh()
      }
    },
    [refresh],
  )

  useEffect(() => {
    void refresh()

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
        .channel(`notifications:${user.id}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${user.id}`,
          },
          (payload) => {
            const row = payload.new as NotificationItem
            setState((s) => {
              if (s.items.some((it) => it.id === row.id)) return s
              const items = [row, ...s.items].slice(0, 30)
              const unread = items.filter((it) => !it.read_at).length
              return { ...s, items, unread }
            })
          },
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${user.id}`,
          },
          (payload) => {
            const row = payload.new as NotificationItem
            setState((s) => {
              const items = s.items.map((it) => (it.id === row.id ? row : it))
              const unread = items.filter((it) => !it.read_at).length
              return { ...s, items, unread }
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
  }, [refresh])

  return { ...state, refresh, markAllRead, markRead }
}
