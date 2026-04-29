/**
 * Harvey — Pesquisa profunda e direcionada sobre o magistrado.
 *
 *  ARQUITETURA EM 4 PASSES (cada dimensão executa todos):
 *
 *    PASS 0 — FONTES DIRETAS (sources.ts)
 *      Acesso DIRETO a bases públicas brasileiras gratuitas:
 *      DataJud CNJ (API oficial), JusBrasil (HTML público), Lattes CNPq
 *      (busca pública), Escavador (perfis públicos). Não dependem de
 *      search engine — sempre funcionam, mesmo se Google CSE estourou
 *      cota. Esse é o "ground truth" que garante baseline mínimo.
 *
 *    PASS 1 — QUERIES RESTRITAS (`site:` em fontes confiáveis)
 *      Cascata multi-engine: CSE → Brave → SearXNG → Qwant → DDG →
 *      Bing → Wikipedia. Para no primeiro engine que devolver hits.
 *
 *    PASS 2 — QUERIES ABERTAS (sem `site:`, com whitelist pós-coleta)
 *      Só roda se Pass 0 + Pass 1 zeraram. Filtra hits pelo whitelist
 *      de domínios jurídicos para preservar a curadoria.
 *
 *    PASS 3 — CONTEXTO ESTRUTURAL
 *      Garante baseline informativo MESMO quando tudo zerou: deriva
 *      contexto institucional a partir do tribunal/órgão/matéria
 *      informados pelo advogado. Hits CLARAMENTE marcados como
 *      "contexto estrutural — não é evidência específica" para a IA
 *      usar como pano de fundo, não como ground truth.
 *
 *  Garantia anti-invenção: nenhum hit é sintetizado pela IA. Tudo vem
 *  de fonte real (search engine OU base pública direta) com URL real,
 *  EXCETO os hits do Pass 3 que são EXPLICITAMENTE rotulados como
 *  contexto estrutural — a IA é instruída a tratá-los como pano de
 *  fundo institucional, nunca como ground truth.
 */

import type { HarveyDimensionId, HarveyHit } from "./types"
import {
  availableProviders,
  cascadeSearch,
  isCSEAvailable,
  isBraveAvailable,
  type RawHit,
  type SearchProvider,
} from "./providers"
import { fetchDirectSources, buildStructuralContext } from "./sources"

/* ============================ Whitelist ============================== */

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
  fellBackToOpen: boolean
  /** Fontes diretas (Pass 0) que entregaram hits. */
  directSourcesUsed: string[]
  /** Indica se o pass 3 (contexto estrutural) foi acionado. */
  usedStructuralContext: boolean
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
 * Executa uma dimensão completa em 4 passes:
 *   Pass 0: fontes diretas (DataJud, JusBrasil, Lattes, Escavador) — em paralelo
 *   Pass 1: queries restritas (`site:`) via cascata multi-engine — em paralelo
 *   Pass 2: queries abertas + whitelist (só se 0+1 zeraram)
 *   Pass 3: contexto estrutural (apenas se TUDO zerou)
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
  let usedStructuralContext = false

  // ------------------------ PASS 0 + PASS 1 em paralelo ------------------------
  const directPromise = fetchDirectSources(dimension, judge, court, matter).catch(
    () => [] as RawHit[],
  )
  const pass1Promise = runQueriesAndCollect(restricted, 5)

  const [direct, pass1] = await Promise.all([directPromise, pass1Promise])
  pass1.rateLimited.forEach((p) => rateLimited.add(p))

  const directSourcesUsed = Array.from(new Set(direct.map((h) => h.source)))

  // Combina hits do Pass 0 e Pass 1
  let combined: RawHit[] = [...direct, ...pass1.hits]

  // ------------------------ PASS 2: ABERTAS (fallback) ------------------------
  if (combined.length === 0 && open.length > 0) {
    fellBackToOpen = true
    queries.push(...open)
    const { hits: h2, rateLimited: r2 } = await runQueriesAndCollect(open, 5)
    r2.forEach((p) => rateLimited.add(p))
    const filtered = h2.filter((h) => isWhitelisted(h.source))
    combined = filtered
  }

  // Dedupe
  const deduped = dedupe(combined)

  // ------------------------ PASS 3: CONTEXTO ESTRUTURAL ------------------------
  // Garante que mesmo se TODAS as buscas zerarem, o veredito tenha
  // base institucional para inferir perfil. Os hits são EXPLICITAMENTE
  // rotulados no snippet — a IA é instruída a usá-los como pano de
  // fundo, jamais como ground truth.
  let final: RawHit[] = deduped
  if (final.length === 0) {
    const ctx = buildStructuralContext(judge, court, matter)
    if (ctx.length > 0) {
      usedStructuralContext = true
      final = ctx
    }
  }

  const enriched: HarveyHit[] = final.map((h) => ({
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
    directSourcesUsed,
    usedStructuralContext,
  }
}

/* ============================ Disponibilidade ============================ */

/**
 * O Harvey está sempre disponível agora — temos múltiplos engines free
 * + fontes diretas (DataJud, JusBrasil, Lattes, Escavador) que não
 * dependem de search engine.
 */
export function isResearchAvailable(): boolean {
  return availableProviders().length > 0
}

export function getResearchCapabilities(): {
  cse: boolean
  brave: boolean
  searxng: boolean
  qwant: boolean
  ddg: boolean
  bing: boolean
  wikipedia: boolean
} {
  const list = new Set(availableProviders())
  return {
    cse: list.has("google_cse"),
    brave: list.has("brave"),
    searxng: list.has("searxng"),
    qwant: list.has("qwant"),
    ddg: list.has("duckduckgo"),
    bing: list.has("bing"),
    wikipedia: list.has("wikipedia"),
  }
}

/**
 * "Premium" agora significa CSE OU Brave configurados. Ambos entregam
 * qualidade superior aos scrapers HTML, mas o Harvey funciona perfeitamente
 * sem nenhum dos dois — temos SearXNG, Qwant, DDG, Bing, Wikipedia + as
 * fontes diretas que sempre rodam.
 */
export function isPremiumResearchEnabled(): boolean {
  return isCSEAvailable() || isBraveAvailable()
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
