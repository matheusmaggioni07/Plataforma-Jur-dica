/**
 * Specter — Donna (VIII)
 * Tipos compartilhados entre Server Components, Route Handlers e UI.
 *
 * Espelham 1:1 as colunas das tabelas `donna_workflows`, `donna_clients` e
 * `donna_items` (vide migration `create_donna_schema`). Manter este arquivo
 * sincronizado com o schema é o que blinda o autocomplete da UI.
 */

export type DonnaItemKind =
  | "deadline" // prazo processual fatal
  | "task" // tarefa interna do escritório
  | "event" // audiência, reunião, sustentação
  | "reminder" // lembrete leve (ligar para cliente, etc.)
  | "note" // anotação livre, sem due_at

export type DonnaItemPriority = "baixa" | "media" | "alta" | "critica"

export type DonnaClientStatus = "ativo" | "inativo" | "prospect"

/** Workflow = caderno vivo do escritório (cliente, área, projeto). */
export interface DonnaWorkflow {
  id: string
  user_id: string
  title: string
  description: string
  color: string
  archived: boolean
  tags: string[]
  created_at: string
  updated_at: string
}

/** Cliente do escritório. `birthday` é DATE em ISO (YYYY-MM-DD) ou null. */
export interface DonnaClient {
  id: string
  user_id: string
  name: string
  document: string | null
  email: string | null
  phone: string | null
  birthday: string | null
  /**
   * Quando true, o briefing diário inclui o aniversário deste cliente
   * na janela de 14 dias. Default true. Permite silenciar VIPs sem
   * apagar a data de aniversário do cadastro. O nome casa com a
   * coluna real do banco (`donna_clients.birthday_alerts`).
   */
  birthday_alerts: boolean
  notes: string
  tags: string[]
  /**
   * Números de processo vinculados a este cliente. Armazenados como
   * `text[]` no banco (`donna_clients.process_numbers`). A formatação
   * para exibição (NNNNNNN-NN.NNNN.N.NN.NNNN) é feita em
   * `lib/donna/utils.ts → formatProcessNumber` na hora de renderizar.
   * O backend grava o que recebe; cabe ao caller normalizar antes.
   */
  process_numbers: string[]
  status: DonnaClientStatus
  created_at: string
  updated_at: string
}

/** Item dentro de um workflow. */
export interface DonnaItem {
  id: string
  user_id: string
  workflow_id: string
  client_id: string | null
  kind: DonnaItemKind
  title: string
  description: string
  due_at: string | null
  location: string | null
  process_number: string | null
  priority: DonnaItemPriority
  completed: boolean
  completed_at: string | null
  position: number
  created_at: string
  updated_at: string
}

/** Workflow + itens, usado no editor. */
export interface DonnaWorkflowFull extends DonnaWorkflow {
  items: DonnaItem[]
}

/* -------------------------- payloads de escrita -------------------------- */

export interface CreateWorkflowPayload {
  title?: string
  description?: string
  color?: string
  tags?: string[]
}

export interface UpdateWorkflowPayload {
  title?: string
  description?: string
  color?: string
  archived?: boolean
  tags?: string[]
}

export interface CreateItemPayload {
  workflow_id: string
  kind: DonnaItemKind
  title: string
  description?: string
  due_at?: string | null
  location?: string | null
  process_number?: string | null
  priority?: DonnaItemPriority
  client_id?: string | null
  position?: number
}

export interface UpdateItemPayload {
  kind?: DonnaItemKind
  title?: string
  description?: string
  due_at?: string | null
  location?: string | null
  process_number?: string | null
  priority?: DonnaItemPriority
  client_id?: string | null
  completed?: boolean
  position?: number
}

export interface CreateClientPayload {
  name: string
  document?: string | null
  email?: string | null
  phone?: string | null
  birthday?: string | null
  notes?: string
  tags?: string[]
  /** Lista de números de processo (apenas dígitos ou já formatados). */
  process_numbers?: string[]
  status?: DonnaClientStatus
}

export interface UpdateClientPayload extends Partial<CreateClientPayload> {
  /** Permite ligar/desligar o alerta de aniversário sem mexer no resto. */
  birthday_alerts?: boolean
}

/* -------------------------- briefing diário -------------------------- */

export interface DonnaBriefing {
  generatedAt: string
  /** Itens críticos (vencendo em até 72h ou já vencidos). */
  criticalItems: (DonnaItem & {
    workflow_title: string
    client_name: string | null
    daysUntil: number // negativo se já venceu
  })[]
  /** Aniversários nos próximos 14 dias. */
  upcomingBirthdays: {
    client: DonnaClient
    daysUntil: number
    nextDate: string // ISO YYYY-MM-DD
  }[]
  /** Eventos (audiências, reuniões) nos próximos 7 dias. */
  upcomingEvents: (DonnaItem & { workflow_title: string; client_name: string | null })[]
  /** Workflows mais movimentados — atalho rápido. */
  recentWorkflows: (DonnaWorkflow & { item_count: number; pending_count: number })[]
  /** Métricas agregadas para os cards de topo. */
  stats: {
    activeWorkflows: number
    totalClients: number
    pendingItems: number
    overdueItems: number
  }
}

/* ============================================================
 * Sprint 1 — Anexos (Vercel Blob)
 * ============================================================ */

/**
 * Documento anexado a um workflow, item ou cliente. O conteúdo fica
 * em Vercel Blob privado; aqui guardamos apenas as referências.
 *
 * Importante: `blob_url` NÃO é entregue ao client (Blob privado não
 * resolve direto). Para baixar/renderizar, sempre passar pelo proxy
 * `/api/donna/documents/file?id=...`, que aplica auth + RLS.
 */
export interface DonnaDocument {
  id: string
  user_id: string
  workflow_id: string | null
  item_id: string | null
  client_id: string | null
  name: string
  /** Mantido server-side para auditoria; nunca expor à UI. */
  blob_url: string
  /** Caminho dentro do Blob — chave para `get()` no proxy de download. */
  blob_pathname: string
  mime_type: string
  size_bytes: number
  created_at: string
}

/* ============================================================
 * Sprint 2 — Caderno Vivo + Timeline do cliente
 * ============================================================ */

/** Status do ciclo de vida da sugestão da Donna. */
export type DonnaSuggestionStatus = "pending" | "accepted" | "dismissed"

/** Origem da sugestão — 'ai' (modelo de linguagem) ou 'rule' (heurística). */
export type DonnaSuggestionSource = "ai" | "rule"

export interface DonnaSuggestion {
  id: string
  user_id: string
  workflow_id: string
  /**
   * String livre indicando o gatilho ('item_completed', 'manual', etc.).
   * Usada apenas para debug/analytics — sem FK.
   */
  trigger_event: string
  title: string
  rationale: string
  suggested_kind: DonnaItemKind
  suggested_priority: DonnaItemPriority
  /** Quando aceita, soma essa quantidade de dias a `now()` em `due_at`. */
  suggested_due_offset_days: number | null
  source: DonnaSuggestionSource
  status: DonnaSuggestionStatus
  resolved_at: string | null
  /** Item criado quando a sugestão é aceita. */
  accepted_item_id: string | null
  created_at: string
}

/** Tipos de evento que entram na timeline append-only do cliente. */
export type DonnaClientEventType =
  | "item_created"
  | "item_completed"
  | "document_attached"
  | "communication_sent"
  | "communication_received"
  | "client_created"
  | "client_updated"
  | "note_added"

export interface DonnaClientEvent {
  id: string
  user_id: string
  client_id: string
  event_type: DonnaClientEventType
  title: string
  description: string
  workflow_id: string | null
  item_id: string | null
  document_id: string | null
  /** Payload livre — mantido como JSON para extensibilidade futura. */
  metadata: Record<string, unknown>
  created_at: string
}

/* ============================================================
 * Sprint 3 — Comunicações (rascunhos da Donna)
 * ============================================================ */

/* check constraint do banco: ('whatsapp','email','manual'). */
export type DonnaCommunicationChannel = "whatsapp" | "email" | "manual"
export type DonnaCommunicationStatus = "draft" | "sent" | "failed"
export type DonnaCommunicationKind = "daily_summary" | "update" | "custom"

export interface DonnaCommunication {
  id: string
  user_id: string
  client_id: string
  channel: DonnaCommunicationChannel
  kind: DonnaCommunicationKind
  /** WhatsApp e manual deixam vazio. */
  subject: string
  /** Sempre preenchido — fonte da verdade do conteúdo. */
  body_plain: string
  /** Renderizado para envio por e-mail (Resend). */
  body_html: string
  status: DonnaCommunicationStatus
  sent_at: string | null
  /** Resend message id quando enviado por e-mail. */
  external_id: string | null
  error_message: string | null
  /** Modelo IA que gerou o rascunho — auditoria de custo/qualidade. */
  model_used: string | null
  /** Itens cobertos no resumo, evita duplicação no próximo. */
  covered_item_ids: string[]
  created_at: string
}

/* -------------------------- payloads de comunicações -------------------------- */

export interface CreateCommunicationPayload {
  client_id: string
  kind?: DonnaCommunicationKind
  channel?: DonnaCommunicationChannel
  /** Janela em dias para agregar atividade (default 7). */
  window_days?: number
  /** "birthday" gera mensagem de aniversário sem chamar IA. */
  template?: "birthday"
}

export interface UpdateCommunicationPayload {
  subject?: string
  body_plain?: string
  body_html?: string
  /** Quando true e channel='email', dispara envio via Resend. */
  send?: boolean
}
