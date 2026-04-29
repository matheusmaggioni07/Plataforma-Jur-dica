/**
 * Harvey — Orquestrador das fontes diretas (Pass 0) e do contexto
 * estrutural (Pass 3). Não duplica os adapters: cada base pública tem o
 * seu arquivo dedicado em `./sources/*.ts` e este módulo apenas decide
 * quais adapters chamar para cada dimensão e empacota os resultados no
 * formato `RawHit` consumido pelo `research.ts`.
 *
 * Pass 0 — fontes diretas, em paralelo, falha-tolerante:
 *   - dna        → JusBrasil + Escavador
 *   - metricas   → DataJud (CNJ) — agrega métricas reais em 1 hit
 *   - reforma    → DataJud + JusBrasil
 *   - manias     → JusBrasil
 *   - academico  → Lattes + Escavador
 *
 * Pass 3 — contexto estrutural: gerado quando todos os passes 0/1/2
 * zeraram. Hits EXPLICITAMENTE rotulados como "[Contexto estrutural]"
 * para a IA tratar como pano de fundo institucional, nunca como ground
 * truth específico do magistrado.
 */

import type { HarveyDimensionId } from "./types"
import type { RawHit } from "./providers"
import {
  inferTribunalAliases,
  searchDataJud,
  deriveDataJudMetrics,
  type DataJudHit,
  type DataJudMetrics,
} from "./sources/datajud"
import { searchJusBrasil, type JusBrasilHit } from "./sources/jusbrasil"
import { searchEscavador, type EscavadorHit } from "./sources/escavador"
import { searchLattes, type LattesHit } from "./sources/lattes"

/* ============================ Helpers de mapping ============================ */

function jusBrasilToRaw(h: JusBrasilHit): RawHit {
  return {
    title: h.title,
    link: h.link,
    snippet: h.snippet,
    source: h.source,
    // Provider mais próximo do escopo do RawHit existente.
    provider: "duckduckgo",
  }
}

function escavadorToRaw(h: EscavadorHit): RawHit {
  return {
    title: h.title,
    link: h.link,
    snippet: h.snippet,
    source: h.source,
    provider: "duckduckgo",
  }
}

function lattesToRaw(h: LattesHit): RawHit {
  return {
    title: h.title,
    link: h.link,
    snippet: h.snippet,
    source: h.source,
    provider: "duckduckgo",
  }
}

function dataJudHitsToRaw(hits: DataJudHit[]): RawHit[] {
  return hits.slice(0, 8).map((h) => {
    const lines: string[] = []
    if (h.classe) lines.push(`Classe: ${h.classe}.`)
    if (h.assunto) lines.push(`Assunto: ${h.assunto}.`)
    if (h.orgaoJulgador) lines.push(`Órgão julgador: ${h.orgaoJulgador}.`)
    if (h.dataAjuizamento)
      lines.push(`Ajuizamento: ${h.dataAjuizamento.slice(0, 10)}.`)
    if (h.dataUltimaAtualizacao)
      lines.push(`Última atualização: ${h.dataUltimaAtualizacao.slice(0, 10)}.`)
    if (h.movimentos.length > 0)
      lines.push(`Movimentos recentes: ${h.movimentos.slice(0, 3).join("; ")}.`)
    return {
      title: `Processo ${h.numeroProcesso} — ${h.tribunal}`,
      link: `https://www.cnj.jus.br/datajud/`,
      snippet: lines.join(" "),
      source: "datajud.cnj.jus.br",
      provider: "wikipedia", // fonte direta, não search engine
    }
  })
}

function dataJudMetricsToRaw(
  metrics: DataJudMetrics,
  tribunal: string,
): RawHit | null {
  if (metrics.totalProcessos === 0) return null
  const parts: string[] = [
    `Total de processos vinculados: ${metrics.totalProcessos}.`,
  ]
  if (metrics.tempoMedioDias !== null)
    parts.push(
      `Tempo médio entre ajuizamento e última movimentação: ${metrics.tempoMedioDias} dias.`,
    )
  if (metrics.classes.length > 0)
    parts.push(
      `Classes mais frequentes: ${metrics.classes
        .slice(0, 3)
        .map((c) => `${c.nome} (${c.total})`)
        .join(", ")}.`,
    )
  if (metrics.assuntos.length > 0)
    parts.push(
      `Assuntos mais frequentes: ${metrics.assuntos
        .slice(0, 3)
        .map((a) => `${a.nome} (${a.total})`)
        .join(", ")}.`,
    )
  if (metrics.orgaosJulgadores.length > 0)
    parts.push(
      `Órgãos julgadores: ${metrics.orgaosJulgadores
        .slice(0, 2)
        .map((o) => o.nome)
        .join("; ")}.`,
    )
  if (metrics.ajuizamentoPorAno.length > 0)
    parts.push(
      `Distribuição por ano (top): ${metrics.ajuizamentoPorAno
        .slice(0, 3)
        .map((y) => `${y.ano}=${y.total}`)
        .join(", ")}.`,
    )

  return {
    title: `Métricas DataJud — ${tribunal}`,
    link: "https://www.cnj.jus.br/datajud/",
    snippet: parts.join(" "),
    source: "datajud.cnj.jus.br",
    provider: "wikipedia",
  }
}

/* ============================ Pass 0: fontes diretas ============================ */

export async function fetchDirectSources(
  dimension: HarveyDimensionId,
  judge: string,
  court: string | null,
  _matter: string | null,
): Promise<RawHit[]> {
  const out: RawHit[] = []

  // --------- DNA ---------
  if (dimension === "dna") {
    const [jb, esc] = await Promise.all([
      searchJusBrasil(judge, 5).catch(() => null),
      searchEscavador(judge, 5).catch(() => null),
    ])
    if (jb && jb.ok) out.push(...jb.hits.map(jusBrasilToRaw))
    if (esc && esc.ok) out.push(...esc.hits.map(escavadorToRaw))
    return out
  }

  // --------- Métricas (DataJud é a estrela aqui) ---------
  if (dimension === "metricas") {
    const aliases = inferTribunalAliases(court)
    if (aliases.length === 0) return out
    const hits = await searchDataJud(judge, aliases, 30).catch(
      () => [] as DataJudHit[],
    )
    if (hits.length === 0) return out
    const metrics = deriveDataJudMetrics(hits)
    const tribunal = aliases[0].replace("api_publica_", "").toUpperCase()
    const metricHit = dataJudMetricsToRaw(metrics, tribunal)
    if (metricHit) out.push(metricHit)
    out.push(...dataJudHitsToRaw(hits.slice(0, 5)))
    return out
  }

  // --------- Reforma ---------
  if (dimension === "reforma") {
    const aliases = inferTribunalAliases(court)
    const [jb, dj] = await Promise.all([
      searchJusBrasil(`${judge} reforma provimento`, 5).catch(() => null),
      aliases.length > 0
        ? searchDataJud(judge, aliases, 15).catch(() => [] as DataJudHit[])
        : Promise.resolve([] as DataJudHit[]),
    ])
    if (jb && jb.ok) out.push(...jb.hits.map(jusBrasilToRaw))
    if (dj.length > 0) out.push(...dataJudHitsToRaw(dj.slice(0, 4)))
    return out
  }

  // --------- Manias processuais ---------
  if (dimension === "manias") {
    const jb = await searchJusBrasil(`${judge} despacho audiência`, 6).catch(
      () => null,
    )
    if (jb && jb.ok) out.push(...jb.hits.map(jusBrasilToRaw))
    return out
  }

  // --------- Acadêmico ---------
  if (dimension === "academico") {
    const [lattes, esc] = await Promise.all([
      searchLattes(judge, 4).catch(() => null),
      searchEscavador(`${judge} currículo`, 4).catch(() => null),
    ])
    if (lattes && lattes.ok) out.push(...lattes.hits.map(lattesToRaw))
    if (esc && esc.ok) out.push(...esc.hits.map(escavadorToRaw))
    return out
  }

  return out
}

/* ============================ Pass 3: contexto estrutural ============================ */

/**
 * Quando TODOS os passes anteriores zeraram, gera um baseline factual e
 * institucional para a IA não ficar sem chão. Cada hit é EXPLICITAMENTE
 * marcado como "[Contexto estrutural]" no título — a IA é instruída no
 * prompt a tratá-los como pano de fundo, nunca como evidência específica
 * do magistrado.
 */
export function buildStructuralContext(
  judge: string,
  court: string | null,
  matter: string | null,
): RawHit[] {
  const out: RawHit[] = []
  const tribunal = court?.trim() || "tribunal informado"
  const tema = matter?.trim() || "matéria do caso"

  out.push({
    title: `[Contexto estrutural] Cânone institucional — ${tribunal}`,
    link: "https://www.cnj.jus.br/",
    snippet: `Não há pegada digital pública específica capturada para "${judge}". Use como pano de fundo o cânone institucional do ${tribunal}: regimento interno, súmulas vinculantes do STF/STJ aplicáveis e jurisprudência consolidada do tribunal de origem. Esta entrada NÃO É evidência específica do magistrado.`,
    source: "cnj.jus.br",
    provider: "wikipedia",
  })

  out.push({
    title: `[Contexto estrutural] Diretrizes da matéria — ${tema}`,
    link: "https://www.cnj.jus.br/",
    snippet: `Como fallback, oriente a peça pelos pilares dogmáticos da matéria "${tema}": dispositivos legais centrais, súmulas mais citadas e teses repetitivas dos tribunais superiores. Esta entrada NÃO É evidência específica do magistrado.`,
    source: "cnj.jus.br",
    provider: "wikipedia",
  })

  return out
}
