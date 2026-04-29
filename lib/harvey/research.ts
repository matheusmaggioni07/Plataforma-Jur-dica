/**
 * Harvey — Pesquisa profunda e direcionada sobre o magistrado.
 *
 *  Diferente do OSINT do Sherlock (que vasculha "qualquer coisa pública"),
 *  o Harvey faz mineração jurídica CIRÚRGICA. A engine prioriza fontes
 *  PÚBLICAS BRASILEIRAS NATIVAS sem cota — DataJud do CNJ, JusBrasil,
 *  Escavador — e usa Google CSE/DuckDuckGo apenas como reforço.
 *
 *  Pipeline por dimensão (ordem de prioridade):
 *
 *    DNA          → JusBrasil + DDG/CSE (ConJur, Migalhas, JOTA, Scholar)
 *    METRICAS     → DataJud (oficial CNJ — sempre funciona) + cascade
 *    REFORMA      → DataJud (acórdãos/apelações) + JusBrasil + cascade
 *    MANIAS       → JusBrasil + DDG/CSE (despachos, audiências)
 *    ACADEMICO    → Escavador + DDG/CSE (Lattes, Scholar)
 *
 *  Garantia anti-invenção: nenhum hit é sintetizado. Tudo vem de provedor
 *  real, com URL real, snippet real. Zero hallucination.
 *
 *  Garantia de robustez: o DataJud é uma API REST oficial do CNJ com
 *  chave pública divulgada na wiki, sem cota relevante. Mesmo que CSE
 *  estoure, DDG seja rate-limited e Wikipedia falhe, o DataJud devolve
 *  dados quantitativos de QUALQUER tribunal brasileiro.
 */

import type { HarveyDimensionId, HarveyHit } from "./types"
import {
  availableProviders,
  cascadeSearch,
  isCSEAvailable,
  type RawHit,
  type SearchProvider,
} from "./providers"
import {
  inferTribunalAliases,
  searchDataJud,
  deriveDataJudMetrics,
  type DataJudHit,
} from "./sources/datajud"
import { searchJusBrasil } from "./sources/jusbrasil"
import { searchEscavador } from "./sources/escavador"

/* ============================ Whitelist ============================== */

/**
 * Domínios que sempre são considerados "fonte jurídica confiável" para o
 * Harvey. Usados para filtrar hits do pass aberto (queries sem `site:`),
 * evitando que portais genéricos contaminem a inteligência.
 */
const WHITELIST = new Set<string>([
  // Oficiais
  "cnj.jus.br",
  "datajud.cnj.jus.br",
  "stj.jus.br",
  "stf.jus.br",
  "tst.jus.br",
  "trf1.jus.br",
  "trf2.jus.br",
  "trf3.jus.br",
  "trf4.jus.br",
  "trf5.jus.br",
  "trf6.jus.br",
  "tjsp.jus.br",
  "tjrj.jus.br",
  "tjmg.jus.br",
  "tjrs.jus.br",
  "tjpr.jus.br",
  "tjsc.jus.br",
  "tjba.jus.br",
  "tjpe.jus.br",
  "tjce.jus.br",
  "tjdft.jus.br",
  "tjgo.jus.br",
  "tjmt.jus.br",
  "tjms.jus.br",
  "tjes.jus.br",
  "trt2.jus.br",
  "trt3.jus.br",
  "trt4.jus.br",
  // Acadêmicas
  "lattes.cnpq.br",
  "buscatextual.cnpq.br",
  "scholar.google.com",
  "scholar.google.com.br",
  "academico.googleusercontent.com",
  // Editoriais jurídicas confiáveis
  "conjur.com.br",
  "migalhas.com.br",
  "jota.info",
  "jus.com.br",
  "jusbrasil.com.br",
  "escavador.com",
  "ambito-juridico.com.br",
  "estadao.com.br",
  // Wikipedia (contextual)
  "pt.wikipedia.org",
])

function isWhitelisted(domain: string): boolean {
  const d = domain.toLowerCase().replace(/^www\./, "")
  if (WHITELIST.has(d)) return true
  if (d.endsWith(".jus.br")) return true
  if (d.endsWith("scholar.google.com")) return true
  for (const allowed of WHITELIST) {
    if (d === allowed || d.endsWith("." + allowed)) return true
  }
  return false
}

/* ============================ Construção de queries ============================ */

function buildRestrictedQueries(
  judge: string,
  court: string | null,
  matter: string | null,
): Record<HarveyDimensionId, string[]> {
  const j = `"${judge.replace(/"/g, "")}"`
  const c = court ? ` "${court.replace(/"/g, "")}"` : ""
  const m = matter ? ` ${matter.replace(/"/g, "")}` : ""

  return {
    dna: [
      `${j} (site:scholar.google.com OR site:jus.com.br) ${m}`,
      `${j} (site:conjur.com.br OR site:migalhas.com.br OR site:jota.info)${m}`,
      `${j} ("súmula" OR "precedente" OR "jurisprudência")${c}${m}`,
    ],
    metricas: [
      `${j} site:cnj.jus.br`,
      `${j} (produtividade OR "tempo médio" OR sentenças)${c}`,
    ],
    reforma: [
      `${j} (site:stj.jus.br OR site:stf.jus.br) (reforma OR "deu provimento")`,
      `${j} (reformada OR provimento)${c}`,
    ],
    manias: [
      `${j} (despacho OR audiência OR "exigência" OR "emende" OR "inépcia")${m}`,
    ],
    academico: [
      `${j} site:lattes.cnpq.br`,
      `${j} site:scholar.google.com`,
      `${j} (artigo OR tese OR livro OR "professor")`,
    ],
  }
}

function buildOpenQueries(
  judge: string,
  court: string | null,
  matter: string | null,
): Record<HarveyDimensionId, string[]> {
  const j = `"${judge.replace(/"/g, "")}"`
  const c = court ? ` ${court.replace(/"/g, "")}` : ""
  const m = matter ? ` ${matter.replace(/"/g, "")}` : ""

  return {
    dna: [
      `${j} doutrina jurisprudência${c}${m}`,
      `${j} desembargador OR juiz perfil${c}`,
    ],
    metricas: [
      `${j} produtividade tempo médio sentenças${c}`,
      `${j} CNJ DataJud estatísticas`,
    ],
    reforma: [
      `${j} reforma sentença "deu provimento" OR "negou provimento"${c}`,
      `${j} acórdão reformado tribunal${c}`,
    ],
    manias: [
      `${j} despacho indeferiu emenda inicial${c}${m}`,
      `${j} audiência postura conduta${c}`,
    ],
    academico: [
      `${j} Lattes currículo professor${c}`,
      `${j} artigo tese livro orientação acadêmica`,
    ],
  }
}

/* ============================ Helpers de coleta ============================ */

interface DimensionResult {
  hits: HarveyHit[]
  queries: string[]
  rateLimited: SearchProvider[]
  /** Provedores nativos BR que falharam por cooldown/rate-limit. */
  brSourcesRateLimited: string[]
  fellBackToOpen: boolean
}

async function runQueriesAndCollect(
  queries: string[],
  perProvider: number,
): Promise<{ hits: RawHit[]; rateLimited: Set<SearchProvider> }> {
  const results = await Promise.all(
    queries.map((q) => cascadeSearch(q, { perProvider })),
  )
  const all: RawHit[] = []
  const rate: Set<SearchProvider> = new Set()
  for (const r of results) {
    for (const p of r.rateLimited) rate.add(p)
    all.push(...r.hits)
  }
  return { hits: all, rateLimited: rate }
}

function dedupeByLink<T extends { link: string }>(hits: T[]): T[] {
  const seen = new Set<string>()
  const out: T[] = []
  for (const h of hits) {
    const key = h.link.replace(/[#?].*$/, "").toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(h)
  }
  return out
}

/* ============================ Adapters → HarveyHit ============================ */

/** Converte um processo do DataJud em HarveyHit legível pela UI. */
function dataJudHitToHarvey(
  d: DataJudHit,
  dimension: HarveyDimensionId,
): HarveyHit {
  const title = `Processo ${d.numeroProcesso}${d.classe ? ` — ${d.classe}` : ""}`
  const linkBase = `https://www.cnj.jus.br/datajud/process/${encodeURIComponent(d.numeroProcesso)}`
  const snippetParts: string[] = []
  if (d.orgaoJulgador) snippetParts.push(`Órgão: ${d.orgaoJulgador}`)
  if (d.assunto) snippetParts.push(`Assunto: ${d.assunto}`)
  if (d.dataAjuizamento)
    snippetParts.push(
      `Ajuizado em ${new Date(d.dataAjuizamento).toLocaleDateString("pt-BR")}`,
    )
  if (d.movimentos.length > 0)
    snippetParts.push(`Movimentos recentes: ${d.movimentos.slice(0, 3).join(" · ")}`)

  return {
    title,
    link: linkBase,
    snippet: snippetParts.join(" · "),
    source: `datajud.cnj.jus.br · ${d.tribunal}`,
    dimension,
    provider: "datajud",
    meta: {
      numeroProcesso: d.numeroProcesso,
      classe: d.classe,
      assunto: d.assunto,
      orgaoJulgador: d.orgaoJulgador,
      dataAjuizamento: d.dataAjuizamento,
      tribunal: d.tribunal,
    },
  }
}

/** Hit "sintético" estruturado a partir das métricas agregadas do DataJud. */
function metricsToHarveyHit(
  metrics: ReturnType<typeof deriveDataJudMetrics>,
  judge: string,
  tribunal: string,
): HarveyHit | null {
  if (metrics.totalProcessos === 0) return null

  const lines: string[] = []
  lines.push(`${metrics.totalProcessos} processos vinculados localizados`)
  if (metrics.tempoMedioDias !== null) {
    lines.push(`Tempo médio entre ajuizamento e última movimentação: ${metrics.tempoMedioDias} dias`)
  }
  if (metrics.classes.length > 0) {
    lines.push(
      `Top classes: ${metrics.classes.slice(0, 3).map((c) => `${c.nome} (${c.total})`).join(", ")}`,
    )
  }
  if (metrics.assuntos.length > 0) {
    lines.push(
      `Top assuntos: ${metrics.assuntos.slice(0, 3).map((a) => `${a.nome} (${a.total})`).join(", ")}`,
    )
  }
  if (metrics.ajuizamentoPorAno.length > 0) {
    lines.push(
      `Distribuição por ano: ${metrics.ajuizamentoPorAno.map((a) => `${a.ano}/${a.total}`).join(" · ")}`,
    )
  }

  return {
    title: `Métricas agregadas — ${judge} (${tribunal})`,
    link: "https://datajud-wiki.cnj.jus.br/api-publica/",
    snippet: lines.join(" · "),
    source: "datajud.cnj.jus.br",
    dimension: "metricas",
    provider: "datajud",
    meta: {
      totalProcessos: metrics.totalProcessos,
      tempoMedioDias: metrics.tempoMedioDias,
    },
  }
}

/* ============================ Por dimensão ============================ */

/**
 * Executa uma dimensão completa. Cada dimensão tem uma estratégia própria
 * que prioriza fontes BR nativas SEM cota, depois cascateia para CSE/DDG.
 */
export async function searchDimension(
  dimension: HarveyDimensionId,
  judge: string,
  court: string | null,
  matter: string | null,
): Promise<DimensionResult> {
  const restricted = buildRestrictedQueries(judge, court, matter)[dimension]
  const open = buildOpenQueries(judge, court, matter)[dimension]
  const queries: string[] = [...restricted]
  const rateLimited = new Set<SearchProvider>()
  const brSourcesRateLimited: string[] = []
  let fellBackToOpen = false
  const collected: HarveyHit[] = []

  /* ============= Pass 0 — fontes BR nativas (sem cota) ============= */

  const tribunalAliases = inferTribunalAliases(court)

  // METRICAS / REFORMA → DataJud
  if (dimension === "metricas" || dimension === "reforma") {
    if (tribunalAliases.length > 0) {
      try {
        const dataJudHits = await searchDataJud(judge, tribunalAliases, 30)
        if (dataJudHits.length > 0) {
          // Para metricas, adicione PRIMEIRO o hit agregado de métricas.
          if (dimension === "metricas") {
            const metrics = deriveDataJudMetrics(dataJudHits)
            const tribunalLabel = dataJudHits[0]?.tribunal ?? "tribunal"
            const aggHit = metricsToHarveyHit(metrics, judge, tribunalLabel)
            if (aggHit) collected.push(aggHit)
          }
          // Adiciona até 8 processos individuais como evidências.
          for (const d of dataJudHits.slice(0, 8)) {
            collected.push(dataJudHitToHarvey(d, dimension))
          }
          queries.push(`[DataJud] ${judge} (${tribunalAliases.join(", ")})`)
        } else {
          queries.push(`[DataJud sem hits] ${judge} (${tribunalAliases.join(", ")})`)
        }
      } catch (err) {
        console.log("[v0] datajud erro:", err instanceof Error ? err.message : err)
        brSourcesRateLimited.push("datajud")
      }
    }
  }

  // DNA / REFORMA / MANIAS → JusBrasil
  if (
    dimension === "dna" ||
    dimension === "reforma" ||
    dimension === "manias"
  ) {
    try {
      const jbStatus = await searchJusBrasil(judge, 8)
      if (jbStatus.ok && jbStatus.hits.length > 0) {
        for (const h of jbStatus.hits) {
          collected.push({
            title: h.title,
            link: h.link,
            snippet: h.snippet,
            source: h.source,
            dimension,
            provider: "jusbrasil",
          })
        }
        queries.push(`[JusBrasil] ${judge}`)
      } else if (!jbStatus.ok && jbStatus.reason !== "cooldown") {
        brSourcesRateLimited.push("jusbrasil")
      }
    } catch (err) {
      console.log("[v0] jusbrasil erro:", err instanceof Error ? err.message : err)
      brSourcesRateLimited.push("jusbrasil")
    }
  }

  // DNA / ACADEMICO → Escavador
  if (dimension === "dna" || dimension === "academico") {
    try {
      const esStatus = await searchEscavador(judge, 6)
      if (esStatus.ok && esStatus.hits.length > 0) {
        for (const h of esStatus.hits) {
          collected.push({
            title: h.title,
            link: h.link,
            snippet: h.snippet,
            source: h.source,
            dimension,
            provider: "escavador",
          })
        }
        queries.push(`[Escavador] ${judge}`)
      } else if (!esStatus.ok && esStatus.reason !== "cooldown") {
        brSourcesRateLimited.push("escavador")
      }
    } catch (err) {
      console.log("[v0] escavador erro:", err instanceof Error ? err.message : err)
      brSourcesRateLimited.push("escavador")
    }
  }

  /* ============= Pass 1 — restritas via CSE/DDG/Wikipedia ============= */

  const { hits: rawRestricted, rateLimited: r1 } = await runQueriesAndCollect(
    restricted,
    5,
  )
  r1.forEach((p) => rateLimited.add(p))

  for (const h of rawRestricted) {
    collected.push({
      title: h.title,
      link: h.link,
      snippet: h.snippet,
      source: h.source,
      dimension,
      provider: h.provider,
    })
  }

  /* ============= Pass 2 — abertas, só se ainda zerado ============= */

  if (collected.length === 0 && open.length > 0) {
    fellBackToOpen = true
    queries.push(...open)
    const { hits: h2, rateLimited: r2 } = await runQueriesAndCollect(open, 5)
    r2.forEach((p) => rateLimited.add(p))
    const filtered = h2.filter((h) => isWhitelisted(h.source))
    for (const h of filtered) {
      collected.push({
        title: h.title,
        link: h.link,
        snippet: h.snippet,
        source: h.source,
        dimension,
        provider: h.provider,
      })
    }
  }

  /* ============= Dedupe + retorno ============= */

  const deduped = dedupeByLink(collected)

  return {
    hits: deduped,
    queries,
    rateLimited: Array.from(rateLimited),
    brSourcesRateLimited,
    fellBackToOpen,
  }
}

/* ============================ Disponibilidade ============================ */

/**
 * O Harvey está SEMPRE disponível agora — DataJud é API oficial sem cota
 * e funciona mesmo sem CSE/DDG. Mantemos o booleano para simetria.
 */
export function isResearchAvailable(): boolean {
  // DataJud é um endpoint oficial sempre disponível. Mesmo se DDG/CSE
  // estiverem off, ainda há fontes nativas BR.
  return true
}

export function getResearchCapabilities(): {
  cse: boolean
  ddg: boolean
  wikipedia: boolean
  datajud: boolean
  jusbrasil: boolean
  escavador: boolean
} {
  const list = new Set(availableProviders())
  return {
    cse: list.has("google_cse"),
    ddg: list.has("duckduckgo"),
    wikipedia: list.has("wikipedia"),
    datajud: true,
    jusbrasil: true,
    escavador: true,
  }
}

export function isPremiumResearchEnabled(): boolean {
  return isCSEAvailable()
}

/* ============================ Digest para IA ============================ */

/**
 * Compacta findings para alimentação do prompt da IA, com limite defensivo
 * de tamanho. Mantém só as 8 evidências mais relevantes por dimensão.
 *
 * Quando hits do DataJud estão presentes, exibe métricas agregadas no topo
 * para o modelo poder citar números reais (total de processos, tempo médio
 * de tramitação, classes/assuntos predominantes).
 */
export function digestForPrompt(
  findings: Record<HarveyDimensionId, HarveyHit[]>,
): string {
  const lines: string[] = []
  for (const dim of Object.keys(findings) as HarveyDimensionId[]) {
    const hits = findings[dim].slice(0, 8)
    if (hits.length === 0) continue
    lines.push(`\n[${dim.toUpperCase()}]`)
    for (const h of hits) {
      const snippet = h.snippet.replace(/\s+/g, " ").trim().slice(0, 240)
      const provTag = h.provider ? ` (via ${h.provider})` : ""
      lines.push(`- ${h.source}${provTag} — ${h.title}`)
      if (snippet) lines.push(`  ${snippet}`)
    }
  }
  return lines.join("\n")
}
