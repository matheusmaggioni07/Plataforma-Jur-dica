/**
 * Specter — Activity Logger (server-side)
 *
 * Helpers para registrar eventos do usuário em tempo real:
 *  • logActivity()      — registra um evento na tabela activity_events
 *  • savePeca()         — persiste o conteúdo da peça gerada/refinada
 *  • notify()           — cria uma notificação que dispara o sino realtime
 *  • computeStats()     — agrega métricas do usuário (peças, audiências, h economizadas, taxa)
 *
 * Todos respeitam RLS via createClient() de @/lib/supabase/server.
 */

import { createClient } from "@/lib/supabase/server"

export type ModuleId =
  | "ross"
  | "harvey"
  | "louis"
  | "saul"
  | "sherlock"
  | "architect"
  | "conselho"

export type ActivityKind =
  // peças
  | "peca_generated"
  | "peca_refined"
  // análises
  | "audience_analyzed"
  | "calc_run"
  | "dossier_built"
  | "judge_profiled"
  | "site_built"
  | "research_run"
  | "chat_consult"

export interface ActivityInput {
  module: ModuleId
  kind: ActivityKind
  title: string
  detail?: string
  meta?: Record<string, unknown>
  hoursSaved?: number
  predicted?: boolean
  notify?: {
    title: string
    detail?: string
    link?: string
  }
}

export interface ActivityResult {
  id: string | null
  ok: boolean
}

/**
 * Tempo médio que cada operação economiza, em horas.
 * Calibrado com base em benchmarks de escritórios brasileiros.
 */
const TIME_SAVINGS: Record<ActivityKind, number> = {
  peca_generated: 4.5,
  peca_refined: 1.5,
  audience_analyzed: 2.0,
  calc_run: 1.0,
  dossier_built: 6.0,
  judge_profiled: 3.0,
  site_built: 12.0,
  research_run: 2.5,
  chat_consult: 0.25,
}

export async function logActivity(input: ActivityInput): Promise<ActivityResult> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return { id: null, ok: false }

    const hours =
      typeof input.hoursSaved === "number"
        ? input.hoursSaved
        : (TIME_SAVINGS[input.kind] ?? 0)

    const { data, error } = await supabase
      .from("activity_events")
      .insert({
        user_id: user.id,
        module: input.module,
        kind: input.kind,
        title: input.title,
        detail: input.detail ?? null,
        meta: input.meta ?? {},
        hours_saved: hours,
        predicted: input.predicted ?? null,
      })
      .select("id")
      .single()

    if (error || !data) return { id: null, ok: false }

    if (input.notify) {
      await supabase.from("notifications").insert({
        user_id: user.id,
        module: input.module,
        title: input.notify.title,
        detail: input.notify.detail ?? null,
        link: input.notify.link ?? null,
      })
    }

    return { id: data.id, ok: true }
  } catch {
    return { id: null, ok: false }
  }
}

export interface PecaInput {
  eventId?: string | null
  module: ModuleId
  pecaType?: string | null
  title: string
  content: string
  meta?: Record<string, unknown>
}

export async function savePeca(input: PecaInput): Promise<{ id: string | null }> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return { id: null }

    const { data, error } = await supabase
      .from("peca_documents")
      .insert({
        user_id: user.id,
        event_id: input.eventId ?? null,
        module: input.module,
        peca_type: input.pecaType ?? null,
        title: input.title,
        content: input.content,
        meta: input.meta ?? {},
      })
      .select("id")
      .single()

    if (error || !data) return { id: null }
    return { id: data.id }
  } catch {
    return { id: null }
  }
}

export async function notify(input: {
  module?: ModuleId
  title: string
  detail?: string
  link?: string
}): Promise<{ ok: boolean }> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return { ok: false }
    const { error } = await supabase.from("notifications").insert({
      user_id: user.id,
      module: input.module ?? null,
      title: input.title,
      detail: input.detail ?? null,
      link: input.link ?? null,
    })
    return { ok: !error }
  } catch {
    return { ok: false }
  }
}

export interface UserStats {
  pecas: number
  pecasDelta: number // vs mês anterior (%)
  audiencias: number
  audienciasDelta: number // vs mês anterior (absoluto)
  hoursSavedMonth: number
  predictiveAccuracy: number | null // 0..1
  predictiveSample: number
}

export async function computeStats(): Promise<UserStats> {
  const empty: UserStats = {
    pecas: 0,
    pecasDelta: 0,
    audiencias: 0,
    audienciasDelta: 0,
    hoursSavedMonth: 0,
    predictiveAccuracy: null,
    predictiveSample: 0,
  }
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return empty

    const now = new Date()
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
    const startOfPrev = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString()

    const { data: events } = await supabase
      .from("activity_events")
      .select("kind, hours_saved, predicted, created_at")
      .eq("user_id", user.id)

    if (!events) return empty

    const PECA_KINDS: ActivityKind[] = ["peca_generated", "peca_refined"]
    const AUD_KINDS: ActivityKind[] = ["audience_analyzed"]

    let pecas = 0
    let pecasMonth = 0
    let pecasPrev = 0
    let audiencias = 0
    let audienciasMonth = 0
    let audienciasPrev = 0
    let hoursMonth = 0
    let predHits = 0
    let predTotal = 0

    for (const ev of events as Array<{
      kind: ActivityKind
      hours_saved: number | null
      predicted: boolean | null
      created_at: string
    }>) {
      const ts = ev.created_at
      const inMonth = ts >= startOfMonth
      const inPrev = ts >= startOfPrev && ts < startOfMonth
      if (PECA_KINDS.includes(ev.kind)) {
        pecas += 1
        if (inMonth) pecasMonth += 1
        if (inPrev) pecasPrev += 1
      }
      if (AUD_KINDS.includes(ev.kind)) {
        audiencias += 1
        if (inMonth) audienciasMonth += 1
        if (inPrev) audienciasPrev += 1
      }
      if (inMonth && typeof ev.hours_saved === "number") {
        hoursMonth += Number(ev.hours_saved) || 0
      }
      if (typeof ev.predicted === "boolean") {
        predTotal += 1
        if (ev.predicted) predHits += 1
      }
    }

    const pecasDelta =
      pecasPrev > 0 ? ((pecasMonth - pecasPrev) / pecasPrev) * 100 : pecasMonth > 0 ? 100 : 0
    const audienciasDelta = audienciasMonth - audienciasPrev

    return {
      pecas,
      pecasDelta: Math.round(pecasDelta),
      audiencias,
      audienciasDelta,
      hoursSavedMonth: Math.round(hoursMonth),
      predictiveAccuracy: predTotal > 0 ? predHits / predTotal : null,
      predictiveSample: predTotal,
    }
  } catch {
    return empty
  }
}

export const MODULE_LABEL: Record<ModuleId, string> = {
  ross: "ROSS",
  harvey: "HARVEY",
  louis: "LOUIS",
  saul: "SAUL",
  sherlock: "SHERLOCK",
  architect: "ARCHITECT",
  conselho: "CONSELHO IA",
}
