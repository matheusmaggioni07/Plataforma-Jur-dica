/**
 * Harvey — Pesquisa profunda e direcionada sobre o magistrado.
 *
 *  Diferente do OSINT do Sherlock (que vasculha "qualquer coisa pública"),
 *  o Harvey faz mineração jurídica CIRÚRGICA. A engine opera em DOIS PASSES
 *  por dimensão para maximizar coleta sem comprometer curadoria:
 *
 *    Pass 1 — Queries RESTRITAS com `site:` em fontes confiáveis. Quando
 *             o provedor é Google CSE com modo "search the entire web",
 *             entrega resultados cirúrgicos. Quando o provedor é DDG,
 *             também respeita o operator `site:`.
 *
 *    Pass 2 — Queries ABERTAS (sem `site:`) usadas APENAS se o pass 1 deu
 *             zero. Os hits resultantes passam por whitelist de domínios
 *             para preservar a curadoria — só sobrevive o que vier de
 *             fonte jurídica reconhecida.
 *
 *  Cada dimensão internamente paraleliza queries. Cada query roda em
 *  cascata Google CSE → DuckDuckGo HTML → Wikipedia, parando no primeiro
 *  provedor que entregar hits. Falha em uma dimensão não derruba as outras.
 *
 *  Garantia anti-invenção: nenhum hit é sintetizado. Tudo vem de provedor
 *  real, com URL real, snippet real. Zero hallucination.
 */

import type { HarveyDimensionId, HarveyHit } from "./types"
import {
  availableProviders,
  cascadeSearch,
  isCSEAvailable,
  type RawHit,
  type SearchProvider,
} from "./providers"

/* ============================ Whitelist ============================== */

/**
 * Domínios que sempre são considerados "fonte jurídica confiável" para o
 * Harvey. Usados para filtrar hits do pass 2 (queries abertas), evitando
 * que portais genéricos contaminem a inteligência.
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

/** Aceita qualquer subdomínio cuja raiz esteja na whitelist + qualquer .jus.br. */
function isWhitelisted(domain: string): boolean {
  const d = domain.toLowerCase().replace(/^www\./, "")
  if (WHITELIST.has(d)) return true
  // Qualquer tribunal: regex `*.jus.br` é seguro de aceitar.
  if (d.endsWith(".jus.br")) return true
  // Aceita variações `.scholar.google.*`
  if (d.endsWith("scholar.google.com")) return true
  // Sufixos das whitelisted (ex.: `noticias.cnj.jus.br`)
  for (const allowed of WHITELIST) {
    if (d === allowed || d.endsWith("." + allowed)) return true
  }
  return false
}

/* ============================ Construção de queries ============================ */

/**
 * Queries CIRÚRGICAS por dimensão (pass 1 — com `site:`).
 */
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
      `${j} (site:datajud.cnj.jus.br OR "DataJud")`,
      `${j}${c} (produtividade OR "tempo médio" OR sentenças)`,
    ],
    reforma: [
      `${j} (site:stj.jus.br OR site:stf.jus.br) (reforma OR "deu provimento")`,
      `${j} (site:jusbrasil.com.br OR site:escavador.com) (reformada OR provimento)`,
    ],
    manias: [
      `${j} (site:jusbrasil.com.br OR site:migalhas.com.br) (despacho OR audiência)`,
      `${j} (indeferiu OR "exigência" OR "emende" OR "inépcia")${m}`,
    ],
    academico: [
      `${j} site:lattes.cnpq.br`,
      `${j} site:scholar.google.com`,
      `${j} (artigo OR tese OR livro OR "professor")`,
    ],
  }
}

/**
 * Queries ABERTAS por dimensão (pass 2 — sem `site:`). Usadas só se o pass 1
 * zerou. Os hits passam por whitelist de domínios depois.
 */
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

/* ============================ Execução ============================ */

interface DimensionResult {
  hits: HarveyHit[]
  queries: string[]
  rateLimited: SearchProvider[]
  /**
   * Indica que o pass 2 (open + whitelist) foi acionado. Sinaliza que os
   * provedores principais não devolveram hits restritos — útil para audit.
   */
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

function dedupe(hits: RawHit[]): RawHit[] {
  const seen = new Set<string>()
  const out: RawHit[] = []
  for (const h of hits) {
    const key = h.link.replace(/[#?].*$/, "").toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(h)
  }
  return out
}

/**
 * Executa uma dimensão completa: pass restrito → se zerar, pass aberto
 * com filtro whitelist. Mantém auditoria de queries e rate-limit.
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
  let fellBackToOpen = false

  // Pass 1 — restritas
  let { hits, rateLimited: r1 } = await runQueriesAndCollect(restricted, 5)
  r1.forEach((p) => rateLimited.add(p))

  // Pass 2 — abertas, só se pass 1 zerou
  if (hits.length === 0 && open.length > 0) {
    fellBackToOpen = true
    queries.push(...open)
    const { hits: h2, rateLimited: r2 } = await runQueriesAndCollect(open, 5)
    r2.forEach((p) => rateLimited.add(p))
    // Filtra pelo whitelist — preserva curadoria mesmo em busca aberta
    const filtered = h2.filter((h) => isWhitelisted(h.source))
    hits = filtered
  }

  // Dedupe + enriquecimento com a dimensão
  const deduped = dedupe(hits)
  const enriched: HarveyHit[] = deduped.map((h) => ({
    title: h.title,
    link: h.link,
    snippet: h.snippet,
    source: h.source,
    provider: h.provider,
    dimension,
  }))

  return {
    hits: enriched,
    queries,
    rateLimited: Array.from(rateLimited),
    fellBackToOpen,
  }
}

/* ============================ Disponibilidade ============================ */

/**
 * O Harvey está sempre "disponível" agora — sempre temos DDG e Wikipedia
 * como cascata gratuita sem chave. Mas exposamos um booleano de "qualidade
 * máxima" que indica se o Google CSE está configurado.
 */
export function isResearchAvailable(): boolean {
  return availableProviders().length > 0
}

export function getResearchCapabilities(): {
  cse: boolean
  ddg: boolean
  wikipedia: boolean
} {
  const list = new Set(availableProviders())
  return {
    cse: list.has("google_cse"),
    ddg: list.has("duckduckgo"),
    wikipedia: list.has("wikipedia"),
  }
}

export function isPremiumResearchEnabled(): boolean {
  return isCSEAvailable()
}

/* ============================ Digest para IA ============================ */

/**
 * Compacta findings para alimentação do prompt da IA, com limite defensivo
 * de tamanho. Mantém só as 6 evidências mais relevantes por dimensão para
 * não estourar o contexto dos modelos free.
 */
export function digestForPrompt(
  findings: Record<HarveyDimensionId, HarveyHit[]>,
): string {
  const lines: string[] = []
  for (const dim of Object.keys(findings) as HarveyDimensionId[]) {
    const hits = findings[dim].slice(0, 6)
    if (hits.length === 0) continue
    lines.push(`\n[${dim.toUpperCase()}]`)
    for (const h of hits) {
      const snippet = h.snippet.replace(/\s+/g, " ").trim().slice(0, 220)
      lines.push(`- ${h.source} — ${h.title}`)
      if (snippet) lines.push(`  ${snippet}`)
    }
  }
  return lines.join("\n")
}
