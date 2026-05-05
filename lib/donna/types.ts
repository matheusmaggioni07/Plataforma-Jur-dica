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
  notes: string
  tags: string[]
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
  status?: DonnaClientStatus
}

export interface UpdateClientPayload extends Partial<CreateClientPayload> {}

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
