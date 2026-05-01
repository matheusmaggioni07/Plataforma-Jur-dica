/**
 * Ross — Pesquisa de jurisprudência REAL para alimentar a estrutura editável.
 *
 *  Estratégia (sem inventar nada):
 *
 *   1) PRIMÁRIO — JusBrasil Jurisprudência (scraping respeitoso da SERP
 *      pública). É a maior base aberta de ementas indexadas do Brasil,
 *      com cobertura de praticamente todos os tribunais (STF, STJ, TJs,
 *      TRFs, TRTs, TST, TSE).
 *
 *   2) SECUNDÁRIO — Busca aberta com `site:<dominio-do-tribunal>` para
 *      cada tribunal selecionado. Cada motor (DDG/Bing) costuma ter
 *      ementas indexadas direto do site oficial. Filtrar por domínio
 *      garante que só voltem ementas reais daquele tribunal.
 *
 *   3) TERCIÁRIO — DataJud para enriquecer com NÚMERO de processo real
 *      quando temos um tribunal e um termo central; usado como link
 *      verificável quando JusBrasil/SERP secaram.
 *
 *  Cada `JurisHit` retornado tem `link` direto para a fonte (ementa /
 *  acórdão / processo). NUNCA fabricamos número de processo, ementa ou
 *  data — apenas devolvemos o que conseguimos coletar.
 */

import { searchJusBrasil } from "@/lib/harvey/sources/jusbrasil"
import { dataJudToCard, searchDataJud } from "@/lib/ross/datajud"
import { TRIBUNAIS, type Tribunal } from "@/lib/ross/tribunais"

/* ============================ Tipos ============================ */

export interface JurisHit {
  /** Identificador estável para reordenação na UI. */
  id: string
  /** Sigla do tribunal (ex.: TJRS). Pode ser null quando indeterminado. */
  court: string | null
  /** Rótulo curto, "TJRS · 10ª Câmara Cível". */
  courtLabel: string | null
  /** Título da ementa / acórdão. */
  title: string
  /** Trecho da ementa coletado. */
  snippet: string
  /** URL real verificável. */
  link: string
  /** Data formatada quando capturada (ex.: "12/03/2024"). */
  date: string | null
  /** Origem ("jusbrasil", "serp:tjrs", "datajud"). Auditoria. */
  source: string
}

export interface SearchJurisOptions {
  /** Termo central (ex.: "nexo de causalidade dano moral"). */
  query: string
  /** Códigos de tribunais selecionados pelo usuário. */
  tribunals: string[]
  /** Quantos hits retornar (capado a 12). */
  max?: number
}

/* ============================ Helpers ============================ */

const QUERY_TIMEOUT_MS = 9_000

function decodeHtml(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, "/")
}
function stripTags(s: string): string {
  return s.replace(/<[^>]*>/g, "")
}

async function fetchWithTimeout(url: string): Promise<Response | null> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), QUERY_TIMEOUT_MS)
  try {
    return await fetch(url, {
      signal: ctrl.signal,
      cache: "no-store",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
      },
    })
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

const LINK_VERIFY_TIMEOUT_MS = 4_000

/**
 * HEAD-check leve para descartar APENAS links sabidamente quebrados (404/410).
 *
 *  Em qualquer outro cenário — timeout, 405 (Method Not Allowed), 403
 *  (anti-bot dos portais oficiais), 5xx — MANTÉM o hit, porque o link
 *  pode ser perfeitamente acessível via GET no navegador. A trava aqui é
 *  defensiva contra ementas removidas / URLs antigas reescritas.
 */
async function isLinkLikelyDead(link: string): Promise<boolean> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), LINK_VERIFY_TIMEOUT_MS)
  try {
    const r = await fetch(link, {
      method: "HEAD",
      redirect: "follow",
      signal: ctrl.signal,
      cache: "no-store",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
      },
    })
    return r.status === 404 || r.status === 410
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}

/** Extrai sigla do tribunal a partir do título/snippet (best-effort). */
function detectCourtFromText(text: string): string | null {
  const upper = text.toUpperCase()
  // Preferimos código mais específico primeiro (TRT12 antes de TRT1).
  const ordered = [...TRIBUNAIS].sort((a, b) => b.code.length - a.code.length)
  for (const t of ordered) {
    const re = new RegExp(`\\b${t.code}\\b`)
    if (re.test(upper)) return t.code
  }
  return null
}

function shortIdFor(link: string): string {
  // Hash leve para deduplicar links idênticos sem precisar de crypto.
  let h = 5381
  for (let i = 0; i < link.length; i++) h = ((h << 5) + h + link.charCodeAt(i)) | 0
  return `j_${(h >>> 0).toString(36)}`
}

/* ============================ Pass 1 — JusBrasil ============================ */

async function passJusBrasil(
  query: string,
  selectedCourts: Tribunal[],
  max: number,
): Promise<JurisHit[]> {
  const out: JurisHit[] = []
  const seen = new Set<string>()

  // Quando há tribunais específicos, geramos N queries focadas
  // (jurisprudência STJ <termos>). Quando não, faz uma busca livre só
  // pelo termo.
  const queries: string[] = []
  if (selectedCourts.length === 0) {
    queries.push(`jurisprudência ${query}`)
  } else {
    for (const t of selectedCourts.slice(0, 6)) {
      queries.push(`jurisprudência ${t.code} ${query}`)
    }
  }

  for (const q of queries) {
    if (out.length >= max) break
    const status = await searchJusBrasil(q, max).catch(() => null)
    if (!status || !status.ok) continue
    for (const h of status.hits) {
      if (out.length >= max) break
      if (seen.has(h.link)) continue
      seen.add(h.link)
      const court = detectCourtFromText(`${h.title} ${h.snippet}`)
      out.push({
        id: shortIdFor(h.link),
        court,
        courtLabel: court ? court : null,
        title: h.title,
        snippet: h.snippet,
        link: h.link,
        date: extractDateFromText(`${h.title} ${h.snippet}`),
        source: "jusbrasil",
      })
    }
  }

  return out
}

function extractDateFromText(text: string): string | null {
  // Captura primeiro padrão dd/mm/aaaa dentro do texto.
  const m = text.match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/)
  if (m) return `${m[1]}/${m[2]}/${m[3]}`
  return null
}

/* ============================ Pass 2 — SERP por tribunal ============================ */

/**
 * Busca DDG HTML lite com `site:<dominio>`. Se DDG bloquear (raro),
 * cai silenciosamente e a pass 1 cobre o resultado.
 */
async function passDuckSiteScoped(
  query: string,
  selectedCourts: Tribunal[],
  max: number,
): Promise<JurisHit[]> {
  if (selectedCourts.length === 0) return []
  const out: JurisHit[] = []
  const seen = new Set<string>()

  // No máx 4 tribunais por chamada para não estourar latência.
  const courts = selectedCourts.slice(0, 4)

  await Promise.all(
    courts.map(async (t) => {
      if (!t.domain) return
      const q = encodeURIComponent(
        `site:${t.domain} jurisprudência ${query}`,
      )
      const url = `https://html.duckduckgo.com/html/?q=${q}`
      const res = await fetchWithTimeout(url)
      if (!res || !res.ok) return

      let html = ""
      try {
        html = await res.text()
      } catch {
        return
      }

      // Captura blocos <a class="result__a" href="...">title</a>
      // seguidos por <a class="result__snippet">snippet</a>
      const blockRe =
        /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g
      let m: RegExpExecArray | null
      while ((m = blockRe.exec(html)) !== null) {
        if (out.length >= max) break
        let link = m[1]
        // DDG retorna links via /l/?uddg=<encoded>. Decodifica.
        const uddg = link.match(/uddg=([^&]+)/)
        if (uddg) {
          try {
            link = decodeURIComponent(uddg[1])
          } catch {
            /* keep original */
          }
        }
        if (!link.startsWith("http")) continue
        if (seen.has(link)) continue
        seen.add(link)

        const title = decodeHtml(stripTags(m[2])).replace(/\s+/g, " ").trim()
        const snippet = decodeHtml(stripTags(m[3]))
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 320)
        if (!title || title.length < 8) continue

        out.push({
          id: shortIdFor(link),
          court: t.code,
          courtLabel: t.code,
          title,
          snippet,
          link,
          date: extractDateFromText(`${title} ${snippet}`),
          source: `serp:${t.code.toLowerCase()}`,
        })
      }
    }),
  )

  return out
}

/* ============================ Pass 3 — DataJud (CNJ oficial) ============================ */

/**
 * Busca processos REAIS na API pública do CNJ (DataJud) usando os aliases
 * oficiais dos tribunais selecionados pelo advogado. Cada hit tem número
 * CNJ unificado verificável e link público de consulta processual.
 *
 * Diferente do JusBrasil (ementas indexadas), o DataJud devolve PROCESSOS
 * (classe, assuntos, órgão julgador, movimentos) — usamos como fonte
 * oficial complementar para garantir cobertura quando JusBrasil/SERP
 * secarem ou quando o advogado quiser ancorar a tese em precedente
 * unificado pelo CNJ.
 */
async function passDataJud(
  query: string,
  selectedCourts: Tribunal[],
  max: number,
): Promise<JurisHit[]> {
  if (selectedCourts.length === 0) return []
  // Só vale a pena se ao menos um tribunal selecionado tiver alias DataJud.
  const hasDatajud = selectedCourts.some((t) => Boolean(t.datajud))
  if (!hasDatajud) return []

  const hits = await searchDataJud({
    query,
    tribunals: selectedCourts.map((t) => t.code),
    perCourt: 3,
    total: max,
  }).catch(() => [])

  return hits.map((h) => {
    const card = dataJudToCard(h)
    return {
      id: shortIdFor(h.link),
      court: h.court,
      courtLabel: h.orgaoJulgador
        ? `${h.court} · ${h.orgaoJulgador}`
        : h.court,
      title: card.title,
      snippet: card.snippet,
      link: h.link,
      date: h.data,
      source: "datajud",
    }
  })
}

/* ============================ Orquestração ============================ */

export async function searchJurisprudence({
  query,
  tribunals,
  max = 8,
}: SearchJurisOptions): Promise<JurisHit[]> {
  const cap = Math.max(1, Math.min(12, max))
  const cleanQuery = query.trim().slice(0, 220)
  if (!cleanQuery) return []

  const selectedCourts = tribunals
    .map((c) => TRIBUNAIS.find((t) => t.code === c.toUpperCase()))
    .filter((t): t is Tribunal => Boolean(t))

  // Os três passes em paralelo. DataJud é a fonte oficial do CNJ e tem
  // prioridade na ordenação final.
  const [pass1, pass2, pass3] = await Promise.all([
    passJusBrasil(cleanQuery, selectedCourts, cap).catch(() => [] as JurisHit[]),
    passDuckSiteScoped(cleanQuery, selectedCourts, cap).catch(
      () => [] as JurisHit[],
    ),
    passDataJud(cleanQuery, selectedCourts, cap).catch(
      () => [] as JurisHit[],
    ),
  ])

  // Ranking:
  //  1) DataJud (CNJ · OFICIAL) primeiro — fonte oficial do Conselho;
  //  2) Hits cujo tribunal detectado bate com a seleção do advogado;
  //  3) Hits com data extraída ganham prioridade dentro do mesmo grupo.
  const wanted = new Set(selectedCourts.map((t) => t.code))
  const ranked = [...pass3, ...pass1, ...pass2]
    .reduce<JurisHit[]>((acc, h) => {
      if (acc.find((x) => x.link === h.link)) return acc
      acc.push(h)
      return acc
    }, [])
    .sort((a, b) => {
      const aOfficial = a.source === "datajud" ? 0 : 1
      const bOfficial = b.source === "datajud" ? 0 : 1
      if (aOfficial !== bOfficial) return aOfficial - bOfficial
      const aMatch = a.court && wanted.has(a.court) ? 0 : 1
      const bMatch = b.court && wanted.has(b.court) ? 0 : 1
      if (aMatch !== bMatch) return aMatch - bMatch
      const aDate = a.date ? 0 : 1
      const bDate = b.date ? 0 : 1
      return aDate - bDate
    })
    .slice(0, cap)

  return ranked
}
