/**
 * DataJud — API pública oficial do Conselho Nacional de Justiça (CNJ).
 *
 *  Fonte primária e GRATUITA de dados processuais brasileiros. Cobre 100%
 *  dos tribunais (STF, STJ, TST, TSE, TJs estaduais, TRFs, TRTs). Não tem
 *  cota relevante e não depende de scraping — é um endpoint REST oficial
 *  que retorna JSON estruturado direto da fonte.
 *
 *  Wiki oficial: https://datajud-wiki.cnj.jus.br/api-publica/
 *
 *  A chave abaixo é PÚBLICA — divulgada pelo próprio CNJ na documentação
 *  oficial para qualquer pessoa consumir a API. Não é credencial privada.
 *
 *  Estratégia do Harvey:
 *    1. Detecta o(s) alias(es) do tribunal a partir do texto fornecido
 *       pelo usuário (ex.: "TJRS 10ª Câmara Cível" → api_publica_tjrs).
 *    2. Faz busca no DSL do Elasticsearch por nome do magistrado em
 *       múltiplos campos (orgaoJulgador.nome, movimentos.nome,
 *       movimentos.complementosTabelados.nome).
 *    3. Devolve hits estruturados — número do processo, classe, assunto,
 *       órgão julgador, datas, link para o tribunal.
 *
 *  Falha tolerante: erro em um alias não derruba os outros.
 */

const DATAJUD_ENDPOINT = "https://api-publica.datajud.cnj.jus.br"
/** Chave pública divulgada pelo CNJ — não é credencial privada. */
const DATAJUD_PUBLIC_KEY =
  "cDZHYzlZa0JadVREZDJCendQbXY6SkJlTzNjLV9TRENyQk1RdnFKZGRQdw=="

const QUERY_TIMEOUT_MS = 10_000

/* ============================ Aliases ============================ */

/**
 * Mapeia siglas de tribunais para os aliases da API pública.
 * Lista oficial: https://datajud-wiki.cnj.jus.br/api-publica/endpoints
 */
const TRIBUNAL_ALIASES: Record<string, string> = {
  // Superiores e Eleitoral
  STF: "api_publica_stf",
  STJ: "api_publica_stj",
  TST: "api_publica_tst",
  TSE: "api_publica_tse",
  STM: "api_publica_stm",
  // Federais
  TRF1: "api_publica_trf1",
  TRF2: "api_publica_trf2",
  TRF3: "api_publica_trf3",
  TRF4: "api_publica_trf4",
  TRF5: "api_publica_trf5",
  TRF6: "api_publica_trf6",
  // Estaduais
  TJAC: "api_publica_tjac",
  TJAL: "api_publica_tjal",
  TJAM: "api_publica_tjam",
  TJAP: "api_publica_tjap",
  TJBA: "api_publica_tjba",
  TJCE: "api_publica_tjce",
  TJDFT: "api_publica_tjdft",
  TJES: "api_publica_tjes",
  TJGO: "api_publica_tjgo",
  TJMA: "api_publica_tjma",
  TJMG: "api_publica_tjmg",
  TJMS: "api_publica_tjms",
  TJMT: "api_publica_tjmt",
  TJPA: "api_publica_tjpa",
  TJPB: "api_publica_tjpb",
  TJPE: "api_publica_tjpe",
  TJPI: "api_publica_tjpi",
  TJPR: "api_publica_tjpr",
  TJRJ: "api_publica_tjrj",
  TJRN: "api_publica_tjrn",
  TJRO: "api_publica_tjro",
  TJRR: "api_publica_tjrr",
  TJRS: "api_publica_tjrs",
  TJSC: "api_publica_tjsc",
  TJSE: "api_publica_tjse",
  TJSP: "api_publica_tjsp",
  TJTO: "api_publica_tjto",
  // Trabalhistas (TRT 1-24)
  ...Object.fromEntries(
    Array.from({ length: 24 }, (_, i) => i + 1).map((n) => [
      `TRT${n}`,
      `api_publica_trt${n}`,
    ]),
  ),
  // Militares estaduais
  TJMMG: "api_publica_tjmmg",
  TJMRS: "api_publica_tjmrs",
  TJMSP: "api_publica_tjmsp",
}

/**
 * Identifica os aliases do DataJud a partir do texto livre informado pelo
 * usuário. Faz match liberal: "TJRS 10 camara cível" → ["api_publica_tjrs"].
 * Sem match retorna lista vazia (caller deve tratar — vamos cair em busca
 * ampla por scraping).
 */
export function inferTribunalAliases(courtText: string | null): string[] {
  if (!courtText) return []
  const upper = courtText.toUpperCase().replace(/[^A-Z0-9]/g, " ")
  const aliases = new Set<string>()
  for (const [code, alias] of Object.entries(TRIBUNAL_ALIASES)) {
    // Match exato como token isolado para evitar TRT1 colidir com TRT10..19
    const pattern = new RegExp(`\\b${code}\\b`)
    if (pattern.test(upper)) aliases.add(alias)
  }
  return Array.from(aliases)
}

/* ============================ Tipos ============================ */

export interface DataJudHit {
  numeroProcesso: string
  classe: string | null
  assunto: string | null
  orgaoJulgador: string | null
  dataAjuizamento: string | null
  dataUltimaAtualizacao: string | null
  tribunal: string
  grau: string | null
  /** Alguns movimentos com nomes/descrições — útil para detectar mãos. */
  movimentos: string[]
  /** Texto do magistrado encontrado em algum movimento, se houver. */
  magistrado: string | null
}

/* ============================ Fetch ============================ */

async function fetchWithTimeout(
  url: string,
  init?: RequestInit,
): Promise<Response | null> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), QUERY_TIMEOUT_MS)
  try {
    return await fetch(url, { ...init, signal: ctrl.signal, cache: "no-store" })
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/* ============================ Search ============================ */

interface DataJudESResponse {
  hits?: {
    hits?: Array<{
      _source?: Record<string, unknown>
    }>
  }
}

/**
 * Busca processos no DataJud para um magistrado em um ou mais aliases.
 * Cada alias corresponde a um tribunal. Retorna hits dedupados pelo
 * número do processo.
 */
export async function searchDataJud(
  judge: string,
  aliases: string[],
  size = 25,
): Promise<DataJudHit[]> {
  if (!judge || aliases.length === 0) return []

  // Query DSL do Elasticsearch — match em múltiplos campos onde o nome
  // do magistrado costuma aparecer.
  const queryBody = {
    size,
    sort: [{ "@timestamp": { order: "desc" } }],
    query: {
      bool: {
        should: [
          { match_phrase: { "orgaoJulgador.nome": judge } },
          { match_phrase: { "movimentos.nome": judge } },
          { match_phrase: { "movimentos.complementosTabelados.nome": judge } },
          // Fallback liberal: qualquer field text que contenha o nome
          { multi_match: { query: judge, fields: ["*"], type: "phrase" } },
        ],
        minimum_should_match: 1,
      },
    },
  }

  const allHits: DataJudHit[] = []

  // Em paralelo por alias. Falha em um não derruba os outros.
  await Promise.all(
    aliases.map(async (alias) => {
      const url = `${DATAJUD_ENDPOINT}/${alias}/_search`
      const res = await fetchWithTimeout(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `ApiKey ${DATAJUD_PUBLIC_KEY}`,
        },
        body: JSON.stringify(queryBody),
      })
      if (!res || !res.ok) return

      let data: DataJudESResponse
      try {
        data = (await res.json()) as DataJudESResponse
      } catch {
        return
      }

      const hits = data.hits?.hits ?? []
      for (const h of hits) {
        const src = (h._source ?? {}) as Record<string, unknown>
        const classe = (src.classe as { nome?: string } | undefined)?.nome ?? null
        const assuntoArr = src.assuntos as Array<{ nome?: string }> | undefined
        const assunto = assuntoArr?.[0]?.nome ?? null
        const orgaoJulgador =
          (src.orgaoJulgador as { nome?: string } | undefined)?.nome ?? null

        // Extrai textos de movimentos (até 6 mais recentes)
        const movArr = (src.movimentos as Array<Record<string, unknown>> | undefined) ?? []
        const movimentos: string[] = []
        let magistrado: string | null = null
        const judgeUpper = judge.toUpperCase()

        for (const m of movArr.slice(0, 12)) {
          const nome = String(m.nome ?? "").trim()
          if (nome) movimentos.push(nome)

          // Tenta achar o nome do magistrado em complementos tabelados
          const compl = m.complementosTabelados as
            | Array<{ nome?: string; descricao?: string }>
            | undefined
          if (compl && !magistrado) {
            for (const c of compl) {
              const txt = `${c.nome ?? ""} ${c.descricao ?? ""}`.toUpperCase()
              if (txt.includes(judgeUpper)) {
                magistrado = judge
                break
              }
            }
          }
        }

        allHits.push({
          numeroProcesso: String(src.numeroProcesso ?? "—"),
          classe,
          assunto,
          orgaoJulgador,
          dataAjuizamento: (src.dataAjuizamento as string | undefined) ?? null,
          dataUltimaAtualizacao:
            (src.dataUltimaAtualizacao as string | undefined) ?? null,
          tribunal: String(src.tribunal ?? alias.replace("api_publica_", "").toUpperCase()),
          grau: (src.grau as string | undefined) ?? null,
          movimentos: movimentos.slice(0, 6),
          magistrado,
        })
      }
    }),
  )

  // Dedupe por numeroProcesso
  const seen = new Set<string>()
  const deduped: DataJudHit[] = []
  for (const h of allHits) {
    if (seen.has(h.numeroProcesso)) continue
    seen.add(h.numeroProcesso)
    deduped.push(h)
  }
  return deduped
}

/* ============================ Métricas derivadas ============================ */

export interface DataJudMetrics {
  totalProcessos: number
  classes: Array<{ nome: string; total: number }>
  assuntos: Array<{ nome: string; total: number }>
  orgaosJulgadores: Array<{ nome: string; total: number }>
  /** Anos com mais processos (top 5). */
  ajuizamentoPorAno: Array<{ ano: number; total: number }>
  /** Tempo médio (em dias) entre ajuizamento e última atualização. */
  tempoMedioDias: number | null
}

/**
 * Calcula métricas agregadas dos hits — alimenta a dimensão "metricas"
 * com dados QUANTITATIVOS reais quando o DataJud volta com processos.
 */
export function deriveDataJudMetrics(hits: DataJudHit[]): DataJudMetrics {
  if (hits.length === 0) {
    return {
      totalProcessos: 0,
      classes: [],
      assuntos: [],
      orgaosJulgadores: [],
      ajuizamentoPorAno: [],
      tempoMedioDias: null,
    }
  }

  const classCount = new Map<string, number>()
  const assuntoCount = new Map<string, number>()
  const orgaoCount = new Map<string, number>()
  const anoCount = new Map<number, number>()

  let tempoSomaDias = 0
  let tempoCount = 0

  for (const h of hits) {
    if (h.classe) classCount.set(h.classe, (classCount.get(h.classe) ?? 0) + 1)
    if (h.assunto)
      assuntoCount.set(h.assunto, (assuntoCount.get(h.assunto) ?? 0) + 1)
    if (h.orgaoJulgador)
      orgaoCount.set(
        h.orgaoJulgador,
        (orgaoCount.get(h.orgaoJulgador) ?? 0) + 1,
      )
    if (h.dataAjuizamento) {
      const ano = new Date(h.dataAjuizamento).getFullYear()
      if (!Number.isNaN(ano))
        anoCount.set(ano, (anoCount.get(ano) ?? 0) + 1)
    }
    if (h.dataAjuizamento && h.dataUltimaAtualizacao) {
      const ms =
        new Date(h.dataUltimaAtualizacao).getTime() -
        new Date(h.dataAjuizamento).getTime()
      if (Number.isFinite(ms) && ms > 0) {
        tempoSomaDias += ms / (1000 * 60 * 60 * 24)
        tempoCount += 1
      }
    }
  }

  const sorted = (m: Map<string, number>) =>
    Array.from(m.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([nome, total]) => ({ nome, total }))

  const sortedAno = Array.from(anoCount.entries())
    .sort((a, b) => b[0] - a[0])
    .slice(0, 5)
    .map(([ano, total]) => ({ ano, total }))

  return {
    totalProcessos: hits.length,
    classes: sorted(classCount),
    assuntos: sorted(assuntoCount),
    orgaosJulgadores: sorted(orgaoCount),
    ajuizamentoPorAno: sortedAno,
    tempoMedioDias: tempoCount > 0 ? Math.round(tempoSomaDias / tempoCount) : null,
  }
}
