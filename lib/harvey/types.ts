/**
 * Harvey — Tipos compartilhados entre pesquisa profunda, refino e UI.
 *
 *  O Harvey opera em 5 dimensões de inteligência sobre o magistrado, todas
 *  alimentadas por mineração em fontes jurídicas confiáveis (Lattes, sites
 *  oficiais de tribunais, ConJur, Migalhas, JOTA, JusBrasil, Escavador,
 *  Google Scholar). Os achados estruturados depois alimentam o refino da
 *  peça pelo Ross e o Dashboard de Combate.
 */

export type HarveyDimensionId =
  | "dna" //         Perfil Jurídico e Ideológico (DNA)
  | "metricas" //    Métricas de Performance e Fluxo
  | "reforma" //     Termômetro de Rigor e Reversibilidade
  | "manias" //      Radar de Manias Processuais
  | "academico" //   Histórico e Conexões Acadêmicas

export interface HarveyDimensionMeta {
  id: HarveyDimensionId
  /** Rótulo curto para badges. */
  label: string
  /** Chamada editorial usada nos cards. */
  title: string
  /** Subtítulo/descrição inteligente para o usuário. */
  subtitle: string
  /** Domínios consultados — exibidos como "fontes" na UI. */
  sources: string[]
}

export const HARVEY_DIMENSIONS: HarveyDimensionMeta[] = [
  {
    id: "dna",
    label: "DNA",
    title: "Perfil jurídico e ideológico",
    subtitle:
      "Viés doutrinário, doutrina de estimação, súmulas-escudo e gatilhos de convencimento.",
    sources: [
      "scholar.google.com",
      "conjur.com.br",
      "migalhas.com.br",
      "jota.info",
      "jus.com.br",
    ],
  },
  {
    id: "metricas",
    label: "Métricas",
    title: "Performance e fluxo do gabinete",
    subtitle:
      "Tempo de prateleira, taxa de produtividade e horário típico de movimentação.",
    sources: ["cnj.jus.br", "datajud.cnj.jus.br", "tribunais oficiais"],
  },
  {
    id: "reforma",
    label: "Reforma",
    title: "Termômetro de rigor e reversibilidade",
    subtitle:
      "Sentenças reformadas pelo TJ, alinhamento com instâncias superiores, principais motivos.",
    sources: [
      "jusbrasil.com.br",
      "escavador.com",
      "stj.jus.br",
      "stf.jus.br",
    ],
  },
  {
    id: "manias",
    label: "Manias",
    title: "Radar de manias processuais",
    subtitle:
      "Exigências extralegais, postura em audiência, estilo de peça preferido pelo magistrado.",
    sources: ["jusbrasil.com.br", "migalhas.com.br", "conjur.com.br"],
  },
  {
    id: "academico",
    label: "Acadêmico",
    title: "Produção intelectual e especialidades",
    subtitle:
      "Currículo Lattes, artigos publicados, teses e áreas de domínio técnico.",
    sources: ["lattes.cnpq.br", "scholar.google.com", "jusbrasil.com.br"],
  },
]

/** Hit individual de pesquisa enriquecido com a dimensão. */
export interface HarveyHit {
  title: string
  link: string
  snippet: string
  source: string
  dimension: HarveyDimensionId
  /** Provedor que entregou esse hit. Auditoria + filtro pós-coleta. */
  provider?: "google_cse" | "duckduckgo" | "wikipedia"
}

/** Resultado completo da pesquisa profunda — devolvido pelo SSE no fim. */
export interface HarveyResearchResult {
  judge: string
  court: string | null
  matter: string | null
  /** Achados agrupados por dimensão. */
  findings: Record<HarveyDimensionId, HarveyHit[]>
  /** Queries efetivamente disparadas, para auditoria. */
  queries: string[]
  /** Avisos não-fatais. Ex.: CSE indisponível. */
  warnings: string[]
  /** Total de hits únicos coletados. */
  totalHits: number
  /** Disponibilidade real de mineração (false quando CSE não configurada). */
  available: boolean
}

/* ============================== Eventos SSE ============================= */

/** Evento "stage:start" — início de uma das 5 dimensões. */
export interface HarveyStageStartEvent {
  type: "stage:start"
  dimension: HarveyDimensionId
  index: number
  total: number
}

/** Evento "stage:done" — dimensão concluída, com hits encontrados. */
export interface HarveyStageDoneEvent {
  type: "stage:done"
  dimension: HarveyDimensionId
  hits: HarveyHit[]
}

/** Evento "warning" — aviso operacional (não fatal). */
export interface HarveyWarningEvent {
  type: "warning"
  message: string
}

/** Evento "result" — resultado consolidado final. */
export interface HarveyResultEvent {
  type: "result"
  result: HarveyResearchResult
}

/** Evento "error" — erro fatal, encerra o stream. */
export interface HarveyErrorEvent {
  type: "error"
  message: string
}

export type HarveyEvent =
  | HarveyStageStartEvent
  | HarveyStageDoneEvent
  | HarveyWarningEvent
  | HarveyResultEvent
  | HarveyErrorEvent
