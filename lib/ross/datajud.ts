/**
 * DataJud (CNJ) — API pública oficial de jurisprudência/processos.
 *
 *  Documentação oficial (e chave pública):
 *    https://datajud-wiki.cnj.jus.br/api-publica/acesso
 *
 *  A chave abaixo é a chave pública oficial divulgada pelo Conselho
 *  Nacional de Justiça para uso por qualquer aplicação. Não é segredo
 *  — é a forma como o CNJ rate-limita o tráfego anônimo.
 *
 *  Cada tribunal expõe um alias Elasticsearch separado (ex.: "api_publica_tjsp",
 *  "api_publica_stj"). Esses aliases já estão mapeados em `lib/ross/tribunais.ts`.
 *
 *  IMPORTANTE: o DataJud retorna PROCESSOS reais (com numeroProcesso,
 *  classe, órgão julgador, assuntos, movimentos), NUNCA ementa de
 *  acórdão/decisão. Para jurisprudência ementada, complementamos com
 *  JusBrasil. Aqui o link verificável é montado para o portal de
 *  consulta processual unificada do JusBrasil, que aceita qualquer
 *  número CNJ e mostra o andamento público do processo.
 */

import { TRIBUNAIS, type Tribunal } from "@/lib/ross/tribunais"

const DATAJUD_KEY =
  "cDZHYzZqQUJjMlNiMmQwZUE6NmJDZGZNamtSVDZxRk1tWlNHU3BqUQ=="
const DATAJUD_BASE = "https://api-publica.datajud.cnj.jus.br"
// Timeout generoso para o STF/STJ que costumam ter latência maior, e
// também porque o Elasticsearch do CNJ pode levar até 8-10s no primeiro
// hit do dia (cold start). Vale a pena esperar — é a fonte oficial.
const TIMEOUT_MS = 15_000

/* ============================ Tipos ============================ */

export interface DataJudHit {
  /** Número CNJ unificado (ex.: "1234567-89.2024.8.26.0100"). */
  numeroProcesso: string
  /** Sigla do tribunal (TJSP, STJ etc.). */
  court: string
  /** Rótulo bonito do órgão julgador, quando o CNJ devolveu. */
  orgaoJulgador: string | null
  /** Nome da classe processual (ex.: "Procedimento Comum Cível"). */
  classe: string | null
  /** Nomes dos assuntos atribuídos pelo CNJ. */
  assuntos: string[]
  /** Nome do movimento mais recente, quando há. */
  ultimoMovimento: string | null
  /** Data de ajuizamento (ISO ou formatada dd/mm/yyyy quando capturada). */
  data: string | null
  /** Link público de consulta no portal CNJ-compatível. */
  link: string
  /** Score de relevância retornado pelo Elasticsearch. */
  score: number
}

/* ============================ Helpers ============================ */

function aliasToCourt(alias: string): string {
  // api_publica_tjsp → TJSP
  return alias.replace(/^api_publica_/i, "").toUpperCase()
}

function isoToBr(iso: string | null | undefined): string | null {
  if (!iso) return null
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return null
  return `${m[3]}/${m[2]}/${m[1]}`
}

/**
 * Link público de consulta processual: usa o JusBrasil como agregador
 * unificado, que aceita o número CNJ de qualquer tribunal e devolve a
 * tramitação pública. Esse link é estável e verificável.
 */
function buildLink(numero: string): string {
  const onlyDigits = numero.replace(/\D/g, "")
  if (onlyDigits.length === 20) {
    return `https://www.jusbrasil.com.br/processos/${onlyDigits}`
  }
  // Fallback: busca textual pelo número.
  return `https://www.jusbrasil.com.br/busca?q=${encodeURIComponent(numero)}`
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
): Promise<Response | null> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    return await fetch(url, { ...init, signal: ctrl.signal, cache: "no-store" })
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/* ============================ Busca por alias ============================ */

interface DataJudOptions {
  query: string
  size?: number
}

/**
 * Faz uma chamada Elasticsearch ao alias do tribunal e devolve até `size`
 * processos com score de relevância. Os campos consultados são todos
 * públicos: classe, assuntos, movimentos, órgão julgador.
 */
async function searchAlias(
  alias: string,
  { query, size = 5 }: DataJudOptions,
): Promise<DataJudHit[]> {
  const url = `${DATAJUD_BASE}/${alias}/_search`

  // Se o termo de busca contiver um número CNJ formatado, prioriza
  // recuperação direta por número — busca exata, sem fuzzy.
  const cnjMatch = query.match(/\d{7}-?\d{2}\.?\d{4}\.?\d\.?\d{2}\.?\d{4}/)

  const sourceFields = [
    "numeroProcesso",
    "classe",
    "assuntos",
    "movimentos",
    "orgaoJulgador",
    "dataAjuizamento",
    "tribunal",
  ]

  const body: Record<string, unknown> = cnjMatch
    ? {
        size,
        _source: sourceFields,
        query: { term: { numeroProcesso: cnjMatch[0].replace(/\D/g, "") } },
      }
    : {
        size,
        _source: sourceFields,
        query: {
          bool: {
            // Três estratégias somadas para maximizar recall sem perder
            // relevância: (a) multi_match com fuzziness AUTO (erros de
            // digitação e variações morfológicas), (b) simple_query_string
            // aceitando operadores e aspas, (c) match_phrase em assuntos
            // para termos compostos como "dano moral".
            should: [
              {
                multi_match: {
                  query,
                  fields: [
                    "assuntos.nome^5",
                    "classe.nome^3",
                    "orgaoJulgador.nome^2",
                    "movimentos.nome",
                  ],
                  fuzziness: "AUTO",
                  type: "best_fields",
                  operator: "or",
                  // `1` (não 30%) — basta um termo bater para devolver
                  // hit. Queries longas com 5+ palavras acabavam zerando
                  // resultado em 30% porque os assuntos do CNJ são
                  // curtos (ex.: "DANO MORAL", "INDENIZAÇÃO").
                  minimum_should_match: 1,
                },
              },
              {
                simple_query_string: {
                  query,
                  fields: [
                    "assuntos.nome^5",
                    "classe.nome^3",
                    "orgaoJulgador.nome^2",
                    "movimentos.nome",
                  ],
                  default_operator: "or",
                },
              },
              {
                match_phrase: {
                  "assuntos.nome": {
                    query,
                    boost: 2,
                    slop: 3,
                  },
                },
              },
            ],
            minimum_should_match: 1,
          },
        },
        sort: [
          { _score: { order: "desc" } },
          { dataAjuizamento: { order: "desc" } },
        ],
      }

  const res = await fetchWithTimeout(url, {
    method: "POST",
    headers: {
      Authorization: `APIKey ${DATAJUD_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  })
  if (!res || !res.ok) return []

  let json: unknown = null
  try {
    json = await res.json()
  } catch {
    return []
  }

  const hits = ((json as { hits?: { hits?: unknown[] } })?.hits?.hits ?? []) as Array<{
    _score?: number
    _source?: {
      numeroProcesso?: string
      classe?: { nome?: string }
      assuntos?: Array<{ nome?: string }>
      movimentos?: Array<{ nome?: string; dataHora?: string }>
      orgaoJulgador?: { nome?: string }
      dataAjuizamento?: string
    }
  }>

  return hits
    .map((h) => {
      const s = h._source ?? {}
      const numero = (s.numeroProcesso ?? "").toString()
      if (!numero) return null
      const assuntos = (s.assuntos ?? [])
        .map((a) => (a?.nome ?? "").toString().trim())
        .filter(Boolean)
      const movimentos = s.movimentos ?? []
      const ult = movimentos[movimentos.length - 1]
      const ultimoMov = (ult?.nome ?? "").toString().trim() || null

      return {
        numeroProcesso: numero,
        court: aliasToCourt(alias),
        orgaoJulgador: (s.orgaoJulgador?.nome ?? null) ?? null,
        classe: (s.classe?.nome ?? null) ?? null,
        assuntos,
        ultimoMovimento: ultimoMov,
        data: isoToBr(s.dataAjuizamento ?? null),
        link: buildLink(numero),
        score: typeof h._score === "number" ? h._score : 0,
      } as DataJudHit
    })
    .filter((x): x is DataJudHit => x !== null)
}

/* ============================ API pública do módulo ============================ */

export interface DataJudSearchOptions {
  /** Termo central (ex.: "dano moral nexo causal"). */
  query: string
  /** Códigos selecionados pelo advogado (ex.: ["TJSP","STJ"]). */
  tribunals: string[]
  /** Hits máximos por tribunal. Default 4. */
  perCourt?: number
  /** Hits máximos no resultado consolidado. Default 8. */
  total?: number
}

/**
 * Busca em paralelo nos aliases DataJud dos tribunais selecionados pelo
 * advogado. Tribunais sem alias são silenciosamente ignorados (TNU, TCU).
 *
 * O resultado é ordenado por score e cortado em `total`.
 */
export async function searchDataJud({
  query,
  tribunals,
  perCourt = 4,
  total = 8,
}: DataJudSearchOptions): Promise<DataJudHit[]> {
  const cleanQuery = query.trim().slice(0, 220)
  if (!cleanQuery) return []

  const selected = tribunals
    .map((c) => TRIBUNAIS.find((t) => t.code === c.toUpperCase()))
    .filter((t): t is Tribunal => Boolean(t && t.datajud))

  if (selected.length === 0) return []

  const results = await Promise.all(
    selected
      .slice(0, 8) // no máximo 8 tribunais simultâneos para latência saudável
      .map((t) =>
        searchAlias(t.datajud as string, {
          query: cleanQuery,
          size: perCourt,
        }).catch(() => [] as DataJudHit[]),
      ),
  )

  const all = results.flat()
  // dedupe por número de processo
  const seen = new Set<string>()
  const dedup: DataJudHit[] = []
  for (const h of all) {
    if (seen.has(h.numeroProcesso)) continue
    seen.add(h.numeroProcesso)
    dedup.push(h)
  }
  return dedup
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, Math.min(20, total)))
}

/**
 * Converte um `DataJudHit` (processo CNJ) em um título e snippet adequados
 * para a UI da Etapa 5 — sem inventar nada, apenas formatando o que veio
 * do CNJ.
 */
export function dataJudToCard(h: DataJudHit): {
  title: string
  snippet: string
} {
  const titleParts: string[] = []
  if (h.classe) titleParts.push(h.classe)
  titleParts.push(`Processo ${h.numeroProcesso}`)
  const title = titleParts.join(" — ")

  const snippetParts: string[] = []
  if (h.orgaoJulgador) snippetParts.push(h.orgaoJulgador)
  if (h.assuntos.length > 0) {
    snippetParts.push(`Assuntos: ${h.assuntos.slice(0, 3).join(", ")}`)
  }
  if (h.ultimoMovimento) {
    snippetParts.push(`Último movimento: ${h.ultimoMovimento}`)
  }
  return { title, snippet: snippetParts.join(" · ") }
}
