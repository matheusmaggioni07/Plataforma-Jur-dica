import "server-only"
import type { SupabaseClient } from "@supabase/supabase-js"
import type { DonnaClientEventType } from "./types"

/**
 * Specter — Donna · Helper para a timeline append-only do cliente.
 *
 * Toda vez que algo relevante acontece (item criado/concluído,
 * documento anexado, comunicação enviada), chamamos `logClientEvent`
 * para registrar uma linha em `donna_client_events`. A tabela é
 * append-only por desenho — RLS bloqueia UPDATE/DELETE — para que a
 * memória do escritório seja imutável.
 *
 * O log é "best-effort": se ele falhar, NÃO derrubamos a request
 * principal. Logamos no console e seguimos. A timeline é uma feature
 * de visualização, jamais um pré-requisito da operação core.
 */
export async function logClientEvent(
  supabase: SupabaseClient,
  args: {
    user_id: string
    client_id: string | null | undefined
    event_type: DonnaClientEventType
    title: string
    description?: string
    workflow_id?: string | null
    item_id?: string | null
    document_id?: string | null
    metadata?: Record<string, unknown>
  },
): Promise<void> {
  // Evento sem cliente associado é descartado silenciosamente — a
  // timeline existe POR cliente, então não há onde guardar.
  if (!args.client_id) return

  const { error } = await supabase.from("donna_client_events").insert({
    user_id: args.user_id,
    client_id: args.client_id,
    event_type: args.event_type,
    title: args.title,
    description: args.description ?? "",
    workflow_id: args.workflow_id ?? null,
    item_id: args.item_id ?? null,
    document_id: args.document_id ?? null,
    metadata: args.metadata ?? {},
  })

  if (error) {
    console.log(
      `[v0] donna timeline log failed (event=${args.event_type}): ${error.message}`,
    )
  }
}
