/**
 * Harvey — Pesquisa profunda e direcionada sobre o magistrado.
 *
 *  Diferente do OSINT do Sherlock (que vasculha "qualquer coisa pública"),
 *  o Harvey faz mineração jurídica CIRÚRGICA, com queries `site:` que só
 *  permitem hits de fontes:
 *
 *    - Oficiais (CNJ, DataJud, STJ, STF, tribunais com `.jus.br`)
 *    - Acadêmicas (Lattes, Google Scholar)
 *    - Editoriais jurídicas confiáveis (ConJur, Migalhas, JOTA, Jusbrasil)
 *
 *  Custo: ~10–14 buscas por pesquisa (compatível com plano free do Google
 *  CSE de 100 buscas/dia → ~7 dossiês completos por dia gratuitos).
 *
 *  Cada dimensão roda independentemente. Falha em uma não derruba as outras.
 */

import type {
  HarveyDimensionId,
  HarveyHit,
} from "./types"

const ENDPOINT = "https://www.googleapis.com/customsearch/v1"
const QUERY_TIMEOUT_MS = 7_000

/* ============================ Configuração =============================== */

function getKeys(): { key: string; cx: string } | null {
  const key = process.env.GOOGLE_CSE_KEY
  const cx = process.env.GOOGLE_CSE_CX
  if (!key || !cx) return null
  return { key, cx }
}

/* ============================ Search wrapper ============================ */

interface RawHit {
  title: string
  link: string
  snippet: string
  source: string
}

function extractDomain(url: string): string {
  try {
    const u = new URL(url)
    return u.hostname.replace(/^www\./, "")
  } catch {
    return "—"
  }
}

async function searchOne(query: string, num = 4): Promise<RawHit[]> {
  const keys = getKeys()
  if (!keys) return []

  const url =
    `${ENDPOINT}?key=${encodeURIComponent(keys.key)}` +
    `&cx=${encodeURIComponent(keys.cx)}` +
    `&q=${encodeURIComponent(query)}` +
    `&num=${num}&gl=br&lr=lang_pt`

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), QUERY_TIMEOUT_MS)

  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      cache: "no-store",
    })
    if (!res.ok) return []
    const data = (await res.json()) as { items?: Array<Record<string, unknown>> }
    const items = Array.isArray(data.items) ? data.items : []
    return items
      .map((it) => {
        const title = String(it.title || "").trim()
        const link = String(it.link || "").trim()
        const snippet = String(it.snippet || "").trim()
        if (!title || !link) return null
        return { title, link, snippet, source: extractDomain(link) }
      })
      .filter((x): x is RawHit => x !== null)
  } catch {
    return []
  } finally {
    clearTimeout(timer)
  }
}

/* ============================ Construção de queries ============================ */

/**
 * Queries cirúrgicas por dimensão, focadas em fontes confiáveis. O nome do
 * juiz vai entre aspas para evitar matches parciais.
 */
function buildQueries(
  judge: string,
  court: string | null,
  matter: string | null,
): Record<HarveyDimensionId, string[]> {
  const j = `"${judge.replace(/"/g, "")}"`
  const c = court ? ` "${court.replace(/"/g, "")}"` : ""
  const m = matter ? ` ${matter.replace(/"/g, "")}` : ""

  return {
    // 1) DNA — Perfil jurídico e ideológico
    dna: [
      `${j} (site:scholar.google.com OR site:jus.com.br) ${m}`,
      `${j} (site:conjur.com.br OR site:migalhas.com.br OR site:jota.info)${m}`,
      `${j} ("súmula" OR "precedente" OR "jurisprudência")${c}${m}`,
    ],
    // 2) Métricas — Performance e fluxo
    metricas: [
      `${j} site:cnj.jus.br`,
      `${j} (site:datajud.cnj.jus.br OR "DataJud")`,
      `${j}${c} (produtividade OR "tempo médio" OR sentenças)`,
    ],
    // 3) Reforma — Termômetro de rigor
    reforma: [
      `${j} (site:stj.jus.br OR site:stf.jus.br) (reforma OR "deu provimento")`,
      `${j} (site:jusbrasil.com.br OR site:escavador.com) (reformada OR provimento)`,
    ],
    // 4) Manias — Radar de exigências processuais
    manias: [
      `${j} (site:jusbrasil.com.br OR site:migalhas.com.br) (despacho OR audiência)`,
      `${j} (indeferiu OR "exigência" OR "emende" OR "inépcia")${m}`,
    ],
    // 5) Acadêmico — Produção intelectual
    academico: [
      `${j} site:lattes.cnpq.br`,
      `${j} site:scholar.google.com`,
      `${j} (artigo OR tese OR livro OR "professor")`,
    ],
  }
}

/* ============================ API por dimensão ============================ */

/**
 * Executa todas as queries de UMA dimensão em paralelo, dedupa por link e
 * retorna os hits enriquecidos. Tolerante a falha — qualquer erro vira `[]`.
 */
export async function searchDimension(
  dimension: HarveyDimensionId,
  judge: string,
  court: string | null,
  matter: string | null,
): Promise<{ hits: HarveyHit[]; queries: string[] }> {
  const map = buildQueries(judge, court, matter)
  const queries = map[dimension]

  const results = await Promise.all(queries.map((q) => searchOne(q, 4)))
  const flat = results.flat()

  const seen = new Set<string>()
  const hits: HarveyHit[] = []
  for (const h of flat) {
    if (seen.has(h.link)) continue
    seen.add(h.link)
    hits.push({ ...h, dimension })
  }
  return { hits, queries }
}

/** Indica se a mineração está disponível (chaves do CSE configuradas). */
export function isResearchAvailable(): boolean {
  return getKeys() !== null
}

/**
 * Compacta um conjunto de hits para alimentação do prompt da IA, com limite
 * defensivo de tamanho. Mantém só as 6 evidências mais relevantes por
 * dimensão para não estourar o contexto dos modelos free.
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
