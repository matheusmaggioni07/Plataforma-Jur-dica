/**
 * Specter — Conselho IA
 * Tipos compartilhados entre Server Components, Route Handlers e UI.
 *
 * Espelham 1:1 as colunas da tabela `conselho_conversations` (vide migration
 * `create_conselho_conversations`). Mensagens são UIMessage[] do AI SDK,
 * persistidas como jsonb para snapshot atômico simples.
 */

import type { UIMessage } from "ai"

export interface ConselhoConversation {
  id: string
  user_id: string
  title: string
  donna_client_id: string | null
  donna_workflow_id: string | null
  messages: UIMessage[]
  message_count: number
  created_at: string
  updated_at: string
}

/** Linha "magra" para listagem (sem o jsonb pesado). */
export interface ConselhoConversationSummary {
  id: string
  title: string
  donna_client_id: string | null
  donna_workflow_id: string | null
  message_count: number
  created_at: string
  updated_at: string
}

export interface CreateConversationPayload {
  title?: string
  donna_client_id?: string | null
  donna_workflow_id?: string | null
  messages?: UIMessage[]
}

export interface UpdateConversationPayload {
  title?: string
  donna_client_id?: string | null
  donna_workflow_id?: string | null
  messages?: UIMessage[]
}
