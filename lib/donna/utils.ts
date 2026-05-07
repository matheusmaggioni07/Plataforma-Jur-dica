/**
 * Specter — Donna · utilidades puras compartilhadas pela UI e pelas
 * route handlers. Zero dependência externa para que possam ser
 * importadas tanto no edge quanto no client component.
 */

import type {
  DonnaItem,
  DonnaItemKind,
  DonnaItemPriority,
  DonnaClient,
} from "./types"

/* --------------------------- datas e prazos --------------------------- */

/**
 * Início do dia local de uma `Date` — usado para calcular "dias até X"
 * de forma consistente e independente da hora atual. Sem isso, um
 * prazo às 23:59 de hoje cairia como "0 dias" às 23:00 mas como "1 dia"
 * às 00:30, gerando bugs visuais.
 */
export function startOfDay(d: Date): Date {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

/**
 * Diferença em dias inteiros (positiva no futuro, negativa no passado).
 * Robusta a horário de verão porque normaliza ao início do dia local.
 */
export function daysBetween(from: Date, to: Date): number {
  const ms = startOfDay(to).getTime() - startOfDay(from).getTime()
  return Math.round(ms / (1000 * 60 * 60 * 24))
}

/**
 * Próxima ocorrência do aniversário a partir de hoje.
 * - Se a data deste ano já passou, retorna a do próximo.
 * - Se for hoje, retorna hoje.
 *
 * Tolera mês de fevereiro: 29/02 em ano não bissexto cai em 28/02.
 */
export function nextBirthdayOccurrence(birthday: string, today: Date = new Date()): Date {
  const [, mStr, dStr] = birthday.split("-")
  const month = Number(mStr) - 1 // 0..11
  const day = Number(dStr)
  const t = startOfDay(today)
  const yearNow = t.getFullYear()

  function safeDate(year: number): Date {
    // Constrói a data no mês/dia. Se o dia estourar (ex.: 29/02 em
    // 2027), cai no último dia do mês.
    const candidate = new Date(year, month, day)
    if (candidate.getMonth() !== month) {
      // Estourou: volta um dia até cair no mesmo mês.
      return new Date(year, month + 1, 0)
    }
    return candidate
  }

  const thisYear = safeDate(yearNow)
  if (thisYear.getTime() >= t.getTime()) return thisYear
  return safeDate(yearNow + 1)
}

/* --------------------------- formatação --------------------------- */

/** "DD/MM/AAAA" pt-BR a partir de ISO. */
export function fmtDate(iso: string | Date | null | undefined): string {
  if (!iso) return ""
  const d = typeof iso === "string" ? new Date(iso) : iso
  return d.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

/** "DD/MM HH:MM" — denso, ideal para timeline/cards. */
export function fmtDateTime(iso: string | Date | null | undefined): string {
  if (!iso) return ""
  const d = typeof iso === "string" ? new Date(iso) : iso
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
}

/** "Hoje", "Amanhã", "Em 3 dias", "Há 2 dias" — relativo, em pt-BR. */
export function relativeDay(daysUntil: number): string {
  if (daysUntil === 0) return "Hoje"
  if (daysUntil === 1) return "Amanhã"
  if (daysUntil === -1) return "Ontem"
  if (daysUntil > 0) return `Em ${daysUntil} dias`
  return `Há ${Math.abs(daysUntil)} dias`
}

/* --------------------------- semântica de items --------------------------- */

const KIND_LABELS: Record<DonnaItemKind, string> = {
  deadline: "Prazo",
  task: "Tarefa",
  event: "Evento",
  reminder: "Lembrete",
  note: "Nota",
}

export function kindLabel(k: DonnaItemKind): string {
  return KIND_LABELS[k]
}

const PRIORITY_LABELS: Record<DonnaItemPriority, string> = {
  baixa: "Baixa",
  media: "Média",
  alta: "Alta",
  critica: "Crítica",
}

export function priorityLabel(p: DonnaItemPriority): string {
  return PRIORITY_LABELS[p]
}

/**
 * Status temporal calculado a partir do `due_at`. Centraliza a lógica
 * para que toda a UI (lista, briefing, cards) pinte a mesma situação
 * com a mesma cor.
 */
export type DonnaItemTimeStatus =
  | "completed"
  | "no-date"
  | "overdue"
  | "today"
  | "soon" // até 72h
  | "scheduled"

export function getItemTimeStatus(item: DonnaItem, now: Date = new Date()): DonnaItemTimeStatus {
  if (item.completed) return "completed"
  if (!item.due_at) return "no-date"
  const due = new Date(item.due_at)
  const days = daysBetween(now, due)
  if (days < 0) return "overdue"
  if (days === 0) return "today"
  if (days <= 3) return "soon"
  return "scheduled"
}

/**
 * Validação leve de número CNJ (20 dígitos quando limpo). Não valida
 * dígito verificador — apenas formato — porque o objetivo aqui é
 * exibição e busca, não autenticação.
 */
export function normalizeProcessNumber(input: string): string {
  return input.replace(/\D/g, "")
}

export function formatProcessNumber(input: string): string {
  const clean = normalizeProcessNumber(input)
  if (clean.length !== 20) return input
  // NNNNNNN-DD.AAAA.J.TR.OOOO
  return `${clean.slice(0, 7)}-${clean.slice(7, 9)}.${clean.slice(9, 13)}.${clean.slice(
    13,
    14,
  )}.${clean.slice(14, 16)}.${clean.slice(16, 20)}`
}

/* --------------------------- aniversários --------------------------- */

/**
 * Devolve clientes com aniversário nos próximos `windowDays` dias,
 * já anotando `daysUntil` e `nextDate`. Lista ordenada por proximidade.
 */
export function upcomingBirthdays(
  clients: DonnaClient[],
  windowDays = 14,
  today: Date = new Date(),
): { client: DonnaClient; daysUntil: number; nextDate: string }[] {
  const out: { client: DonnaClient; daysUntil: number; nextDate: string }[] = []
  for (const c of clients) {
    if (!c.birthday) continue
    // Opt-out por cliente: respeita a flag salva no perfil. Default
    // do banco é `true`, então clientes pré-existentes continuam
    // aparecendo até o usuário silenciar manualmente.
    if (c.birthday_alerts_enabled === false) continue
    const next = nextBirthdayOccurrence(c.birthday, today)
    const days = daysBetween(today, next)
    if (days >= 0 && days <= windowDays) {
      out.push({
        client: c,
        daysUntil: days,
        nextDate: next.toISOString().slice(0, 10),
      })
    }
  }
  return out.sort((a, b) => a.daysUntil - b.daysUntil)
}
