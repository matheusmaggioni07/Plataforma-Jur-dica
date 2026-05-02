/**
 * Ross — Pesquisa de jurisprudência REAL para alimentar a peça.
 *
 *  Fontes oficiais consultadas em paralelo:
 *
 *   1) DataJud (CNJ) — API pública oficial do Conselho Nacional de
 *      Justiça. Cada tribunal tem um alias Elasticsearch separado.
 *      Devolve PROCESSOS reais com número CNJ verificável.
 *
 *   2) STF API JSON — endpoint oficial usado pelo portal
 *      `jurisprudencia.stf.jus.br`. Devolve acórdãos com ementa
 *      completa, classe, processo, relator e data.
 *
 *   3) STJ SCON — scraping defensivo do Sistema Consultivo do STJ,
 *      que é a interface pública e estável para acórdãos do STJ.
 *
 *   4) SERP combinado (Bing + DDG) com `site:dominio.jus.br` para
 *      QUALQUER tribunal selecionado, garantindo cobertura quando
 *      DataJud/STF/STJ falham ou o tribunal alvo é regional.
 *
 *   5) JusBrasil (último recurso) — ementas indexadas. Mantido apenas
 *      para garantir alguma cobertura quando todas as fontes oficiais
 *      retornam vazio. Não bloqueia o fluxo: cooldown local efêmero.
 *
 *  Cada `JurisHit` tem `link` direto para a fonte oficial. NUNCA
 *  fabricamos número de processo, ementa ou data — apenas devolvemos
 *  o que foi efetivamente coletado.
 */

import { searchJusBrasil } from "@/lib/harvey/sources/jusbrasil"
import { searchLexML } from "@/lib/harvey/sources/lexml"
import { searchSerp } from "@/lib/harvey/sources/serp"
import { searchSTF } from "@/lib/harvey/sources/stf"
import { searchSTJ } from "@/lib/harvey/sources/stj"
import { searchTST } from "@/lib/harvey/sources/tst"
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
  /** Origem ("datajud", "stf-oficial", "stj-oficial", "serp:tjrs", "jusbrasil"). */
  source: string
  /** Número CNJ unificado quando disponível (DataJud / STF / STJ). */
  numeroProcesso?: string | null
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

/** Stopwords portuguesas que prejudicam relevância nas buscas oficiais. */
const PT_STOPWORDS = new Set([
  "a",
  "as",
  "o",
  "os",
  "um",
  "uma",
  "uns",
  "umas",
  "de",
  "do",
  "da",
  "dos",
  "das",
  "no",
  "na",
  "nos",
  "nas",
  "em",
  "com",
  "por",
  "para",
  "pelo",
  "pela",
  "pelos",
  "pelas",
  "ao",
  "aos",
  "à",
  "às",
  "e",
  "ou",
  "que",
  "se",
  "como",
  "sobre",
  "ante",
  "entre",
  "sem",
  "sob",
  "este",
  "esta",
  "estes",
  "estas",
  "esse",
  "essa",
  "esses",
  "essas",
  "isso",
  "isto",
  "aquele",
  "aquela",
  "aqueles",
  "aquelas",
  "ser",
  "é",
  "foi",
  "será",
])

/**
 * Limpa a query: remove stopwords portuguesas, normaliza espaços e
 * capa em 220 chars. Mantém a ordem das palavras significativas.
 */
function normalizeQuery(raw: string): string {
  const cleaned = raw
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[^\p{L}\p{N}\s'"-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()

  const tokens = cleaned
    .split(" ")
    .filter((w) => w.length >= 3 && !PT_STOPWORDS.has(w))

  // Se a remoção de stopwords zerou a query, usa o cru limitado.
  if (tokens.length === 0) return cleaned.slice(0, 220)
  return tokens.join(" ").slice(0, 220)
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

/**
 * Atribui um hit a um dos `selectedCourts` usando MÚLTIPLOS sinais
 * combinados. Retorna a sigla do tribunal correspondente ou `null`
 * quando não há match plausível (apenas nesse caso o hit é descartado
 * em modo estrito).
 *
 * Sinais avaliados, em ordem de prioridade:
 *
 *   1) **`detectedCourt`** — sigla extraída por regex do título/snippet
 *      pelo `detectCourtFromText`. Sinal mais confiável quando presente.
 *
 *   2) **Domínio do link** — `tjrs.jus.br/...` é OBVIAMENTE do TJRS,
 *      mesmo que o detector textual tenha falhado. Funciona muito bem
 *      para hits do `passSerp` que usa `site:` por design.
 *
 *   3) **Sigla no texto** — varre title+snippet+URL inteira procurando
 *      `\bTJRS\b` (qualquer um dos selecionados). Pega casos em que o
 *      detector falhou por causa de pontuação grudada (ex.: "TJRS,").
 *
 * Esta tripla evita o falso negativo do filtro estrito anterior, que
 * descartava hits válidos quando a heurística textual zerava — comum
 * em snippets curtos do JusBrasil/SerpFree e em parses parciais do
 * LexML. Mantém precisão (só aceita se há evidência objetiva de
 * pertencer ao subconjunto selecionado).
 */
function findMatchingCourt(
  hit: { title: string; snippet: string; link: string; court?: string | null },
  selectedCourts: Tribunal[],
): string | null {
  if (selectedCourts.length === 0) return hit.court ?? null

  const wantedCodes = new Set(selectedCourts.map((t) => t.code))

  // Sinal 1: court explícito (LexML, Serp dedicado, STF/STJ/TST passes).
  if (hit.court && wantedCodes.has(hit.court)) return hit.court

  const linkLower = (hit.link || "").toLowerCase()

  // Sinal 2: domínio do link bate com algum tribunal selecionado.
  for (const t of selectedCourts) {
    if (!t.domain) continue
    if (linkLower.includes(t.domain.toLowerCase())) return t.code
  }

  // Sinal 3: sigla canônica aparece no título+snippet+URL.
  //
  //   Normalizamos o haystack removendo hífens entre letras para que o
  //   JusBrasil (`tj-sp`, `trf-3`, `trt-12`) seja reconhecido. Também
  //   ordenamos do código MAIS LONGO para o mais curto para que TRT12
  //   ganhe de TRT1 quando ambos estão selecionados.
  const haystackUpper = `${hit.title} ${hit.snippet} ${hit.link}`
    .toUpperCase()
    .replace(/([A-Z])-(?=[A-Z0-9])/g, "$1") // "TJ-SP" → "TJSP"
  const ordered = selectedCourts
    .slice()
    .sort((a, b) => b.code.length - a.code.length)
  for (const t of ordered) {
    const re = new RegExp(`\\b${t.code}\\b`)
    if (re.test(haystackUpper)) return t.code
  }

  return null
}

function shortIdFor(link: string): string {
  // Hash leve para deduplicar links idênticos sem precisar de crypto.
  let h = 5381
  for (let i = 0; i < link.length; i++) h = ((h << 5) + h + link.charCodeAt(i)) | 0
  return `j_${(h >>> 0).toString(36)}`
}

function extractDateFromText(text: string): string | null {
  const m = text.match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/)
  if (m) return `${m[1]}/${m[2]}/${m[3]}`
  return null
}

/* ============================ Pass 0 — LexML (Senado · oficial) ============================ */

/**
 * Pass primário e mais confiável: portal LexML do Senado Federal.
 *
 *   Por que vem primeiro:
 *
 *   - É o ÚNICO portal oficial brasileiro que agrega jurisprudência de
 *     todos os tribunais (STF, STJ, TST, TSE, STM, TRFs e os 27 TJs
 *     estaduais) em um único endpoint padronizado;
 *
 *   - Não usa SPA — o HTML chega já renderizado com ementas, número
 *     de processo, tribunal, data e link permanente para o documento
 *     oficial no portal do tribunal correspondente;
 *
 *   - Sem chave de API, sem rate limit declarado, sem captcha. É a
 *     interface pública mantida pelo Senado;
 *
 *   - Roda com sucesso em IPs de cloud (não bloqueia Vercel/AWS).
 *
 * Quando o usuário seleciona tribunais específicos, fazemos uma busca
 * por tribunal (sequencial limitada) com filtro de autoridade no
 * próprio LexML. Quando não seleciona nenhum, faz uma busca ampla.
 */
async function passLexML(
  query: string,
  selectedCourts: Tribunal[],
  max: number,
): Promise<JurisHit[]> {
  // Sem seleção → uma busca ampla
  if (selectedCourts.length === 0) {
    const hits = await searchLexML(query, max).catch(() => [])
    return hits.map((h) => ({
      id: shortIdFor(h.link),
      court: h.court,
      courtLabel: h.court,
      title: h.title,
      snippet: h.snippet,
      link: h.link,
      date: h.date,
      source: "lexml-oficial",
      numeroProcesso: h.numeroProcesso,
    }))
  }

  // MODO ESTRITO INTELIGENTE: com seleção, devolvemos hits que
  // pertencem a um dos tribunais selecionados — mas em vez de exigir
  // o `h.court` heurístico (que falha com frequência em snippets
  // curtos), usamos `findMatchingCourt`, que combina court explícito,
  // domínio do link e sigla canônica no texto.
  //
  // Buscamos pool 3x max para sobrar material após o filtro.
  const hits = await searchLexML(query, max * 3).catch(() => [])

  const filtered: Array<{ hit: (typeof hits)[number]; matched: string }> = []
  for (const h of hits) {
    const matched = findMatchingCourt(h, selectedCourts)
    if (matched) filtered.push({ hit: h, matched })
    if (filtered.length >= max) break
  }

  console.log(
    "[v0] LexML estrito-inteligente:",
    filtered.length,
    "/",
    hits.length,
    "hits passaram filtro [",
    selectedCourts.map((t) => t.code).join(","),
    "]",
  )

  return filtered.map(({ hit, matched }) => ({
    id: shortIdFor(hit.link),
    court: matched,
    courtLabel: matched,
    title: hit.title,
    snippet: hit.snippet,
    link: hit.link,
    date: hit.date,
    source: "lexml-oficial",
    numeroProcesso: hit.numeroProcesso,
  }))
}

/* ============================ Pass A — DataJud (CNJ oficial) ============================ */

async function passDataJud(
  query: string,
  selectedCourts: Tribunal[],
  max: number,
): Promise<JurisHit[]> {
  if (selectedCourts.length === 0) return []
  const hasDatajud = selectedCourts.some((t) => Boolean(t.datajud))
  if (!hasDatajud) return []

  const hits = await searchDataJud({
    query,
    tribunals: selectedCourts.map((t) => t.code),
    perCourt: 4,
    total: max,
  }).catch((err) => {
    console.log(
      "[v0] DataJud erro:",
      err instanceof Error ? err.message : String(err),
    )
    return []
  })
  console.log(
    "[v0] juris pass DataJud:",
    hits.length,
    "hits sobre",
    selectedCourts.map((t) => t.code).join(","),
  )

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
      numeroProcesso: h.numeroProcesso,
    }
  })
}

/* ============================ Pass B — STF API JSON ============================ */

async function passSTF(
  query: string,
  selectedCourts: Tribunal[],
  max: number,
): Promise<JurisHit[]> {
  // Só consulta o STF se o usuário o selecionou explicitamente, ou
  // não selecionou nenhum (busca livre — STF é bom proxy de relevância).
  const wantSTF =
    selectedCourts.length === 0 ||
    selectedCourts.some((t) => t.code === "STF")
  if (!wantSTF) return []

  const hits = await searchSTF(query, max).catch(() => [])
  console.log("[v0] juris pass STF:", hits.length, "hits")
  return hits.map((h) => ({
    id: shortIdFor(h.link),
    court: "STF",
    courtLabel: "STF",
    title: h.title,
    snippet: h.snippet,
    link: h.link,
    date: h.date,
    source: "stf-oficial",
    numeroProcesso: h.numeroProcesso,
  }))
}

/* ============================ Pass C — STJ SCON ============================ */

async function passSTJ(
  query: string,
  selectedCourts: Tribunal[],
  max: number,
): Promise<JurisHit[]> {
  const wantSTJ =
    selectedCourts.length === 0 ||
    selectedCourts.some((t) => t.code === "STJ")
  if (!wantSTJ) return []

  const hits = await searchSTJ(query, max).catch(() => [])
  console.log("[v0] juris pass STJ:", hits.length, "hits")
  return hits.map((h) => ({
    id: shortIdFor(h.link),
    court: "STJ",
    courtLabel: "STJ",
    title: h.title,
    snippet: h.snippet,
    link: h.link,
    date: h.date,
    source: "stj-oficial",
    numeroProcesso: h.numeroProcesso,
  }))
}

/* ============================ Pass C2 — TST oficial ============================ */

async function passTST(
  query: string,
  selectedCourts: Tribunal[],
  max: number,
): Promise<JurisHit[]> {
  // MODO ESTRITO: só consulta o TST quando o usuário o selecionou
  // explicitamente, ou quando não selecionou tribunal algum (busca
  // ampla legítima). Não inferimos mais TST a partir da seleção de
  // TRTs — se o usuário queria TST, ele teria marcado TST.
  const wantTST =
    selectedCourts.length === 0 ||
    selectedCourts.some((t) => t.code === "TST")
  if (!wantTST) return []

  const hits = await searchTST(query, max).catch(() => [])
  console.log("[v0] juris pass TST:", hits.length, "hits")
  return hits.map((h) => ({
    id: shortIdFor(h.link),
    court: "TST",
    courtLabel: "TST",
    title: h.title,
    snippet: h.snippet,
    link: h.link,
    date: h.date,
    source: "tst-oficial",
    numeroProcesso: h.numeroProcesso,
  }))
}

/* ============================ Pass D — SERP combinada (Bing+DDG) ============================ */

/**
 * Para cada tribunal selecionado, faz `site:dominio.jus.br <termos>`
 * em Bing+DDG simultaneamente. Com isso garantimos cobertura para
 * QUALQUER tribunal — TJs, TRFs, TRTs e até cortes administrativas.
 */
async function passSerp(
  query: string,
  selectedCourts: Tribunal[],
  max: number,
): Promise<JurisHit[]> {
  if (selectedCourts.length === 0) {
    // Sem seleção → uma busca livre por "jurisprudência <termos>".
    const hits = await searchSerp(query, null, max).catch(() => [])
    return hits.map((h) => ({
      id: shortIdFor(h.link),
      court: detectCourtFromText(`${h.title} ${h.snippet}`),
      courtLabel: detectCourtFromText(`${h.title} ${h.snippet}`),
      title: h.title,
      snippet: h.snippet,
      link: h.link,
      date: extractDateFromText(`${h.title} ${h.snippet}`),
      source: `serp:${h.source}`,
    }))
  }

  // Top 4 tribunais para não estourar latência.
  const courts = selectedCourts.slice(0, 4)
  const perCourt = Math.max(2, Math.ceil(max / Math.max(1, courts.length)))

  const lists = await Promise.all(
    courts.map(async (t) => {
      if (!t.domain) return [] as JurisHit[]
      const hits = await searchSerp(query, t.domain, perCourt).catch(
        () => [] as Awaited<ReturnType<typeof searchSerp>>,
      )
      return hits.map<JurisHit>((h) => ({
        id: shortIdFor(h.link),
        court: t.code,
        courtLabel: t.code,
        title: h.title,
        snippet: h.snippet,
        link: h.link,
        date: extractDateFromText(`${h.title} ${h.snippet}`),
        source: `serp:${t.code.toLowerCase()}`,
      }))
    }),
  )

  return lists.flat()
}

/* ============================ Pass D2 — SERP livre (rede de segurança) ============================ */

/**
 * Quando todas as fontes anteriores retornam vazio, fazemos uma busca
 * SEM `site:` — Bing/DDG livres com `jurisprudência <termos>`. Isso
 * pega resultados de Conjur, Migalhas, Âmbito Jurídico, JusBrasil,
 * blogs especializados, OABs estaduais, etc. — todos com trechos de
 * ementa indexados pelo Bing.
 *
 * Filtramos para ficar apenas em domínios brasileiros que tipicamente
 * publicam jurisprudência (`.jus.br`, `.org.br`, ou os portais
 * jurídicos canônicos).
 */
async function passSerpFree(
  query: string,
  selectedCourts: Tribunal[],
  max: number,
): Promise<JurisHit[]> {
  // Adicionamos siglas dos tribunais selecionados na query livre para
  // viesar o Bing pra resultados daqueles tribunais.
  const courtsHint = selectedCourts
    .slice(0, 3)
    .map((t) => t.code)
    .join(" ")
  const q = courtsHint ? `${courtsHint} ${query}` : query
  const hits = await searchSerp(q, null, max * 2).catch(() => [])

  // Filtro: aceita .jus.br, .gov.br, ou os 8 portais jurídicos
  // brasileiros canônicos com ementa em texto.
  const allowedDomains = [
    ".jus.br",
    ".gov.br",
    "conjur.com.br",
    "migalhas.com.br",
    "ambitojuridico.com.br",
    "jusbrasil.com.br",
    "jus.com.br",
    "direitonet.com.br",
    "lexml.gov.br",
    "stj.jus.br",
    "stf.jus.br",
    "tst.jus.br",
    "tse.jus.br",
  ]

  const isStrict = selectedCourts.length > 0

  // Pré-filtra por domínio confiável (.jus.br, .gov.br, portais
  // jurídicos canônicos) — fora dessa allowlist é blogspam.
  const domainOk = hits.filter((h) =>
    allowedDomains.some((d) => h.link.includes(d)),
  )

  const mapped = domainOk.map((h) => {
    // No modo estrito, atribui o hit a um dos tribunais selecionados
    // com `findMatchingCourt` (court explícito → domínio → sigla).
    // No modo aberto, usa o detector textual padrão.
    const matched = isStrict
      ? findMatchingCourt(
          {
            title: h.title,
            snippet: h.snippet,
            link: h.link,
            court: detectCourtFromText(`${h.title} ${h.snippet}`),
          },
          selectedCourts,
        )
      : detectCourtFromText(`${h.title} ${h.snippet}`)

    return {
      id: shortIdFor(h.link),
      court: matched,
      courtLabel: matched ?? null,
      title: h.title,
      snippet: h.snippet,
      link: h.link,
      date: extractDateFromText(`${h.title} ${h.snippet}`),
      source: `serp:free`,
    } as JurisHit
  })

  // MODO ESTRITO INTELIGENTE: descarta apenas hits que falharam todos
  // os 3 sinais de matching (court, domínio, sigla). Mantém o resto.
  const filtered = isStrict ? mapped.filter((h) => h.court) : mapped

  console.log(
    "[v0] SerpFree estrito-inteligente:",
    filtered.length,
    "/",
    domainOk.length,
    "hits passaram filtro",
  )

  return filtered.slice(0, max)
}

/* ============================ Pass E — JusBrasil (fallback) ============================ */

async function passJusBrasil(
  query: string,
  selectedCourts: Tribunal[],
  max: number,
): Promise<JurisHit[]> {
  const out: JurisHit[] = []
  const seen = new Set<string>()

  // Quando há tribunais específicos, geramos N queries focadas
  // (jurisprudência STJ <termos>). Quando não, faz uma busca livre.
  const queries: string[] = []
  if (selectedCourts.length === 0) {
    queries.push(`jurisprudência ${query}`)
  } else {
    for (const t of selectedCourts.slice(0, 3)) {
      queries.push(`jurisprudência ${t.code} ${query}`)
    }
  }

  const isStrict = selectedCourts.length > 0

  for (const q of queries) {
    if (out.length >= max) break
    const status = await searchJusBrasil(q, max).catch(() => null)
    if (!status || !status.ok) continue
    for (const h of status.hits) {
      if (out.length >= max) break
      if (seen.has(h.link)) continue
      seen.add(h.link)

      // MODO ESTRITO INTELIGENTE: combina court detectado, domínio do
      // link (jusbrasil.com.br/jurisprudencia/tjsp/...) e sigla no
      // texto. Descarta apenas se nenhum dos 3 sinais corresponder.
      const detected = detectCourtFromText(`${h.title} ${h.snippet}`)
      const matched = isStrict
        ? findMatchingCourt(
            {
              title: h.title,
              snippet: h.snippet,
              link: h.link,
              court: detected,
            },
            selectedCourts,
          )
        : detected

      if (isStrict && !matched) continue

      out.push({
        id: shortIdFor(h.link),
        court: matched,
        courtLabel: matched ?? null,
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

/* ============================ Pass F — Atalho oficial (sempre devolve algo) ============================ */

/**
 * Quando todas as fontes acima retornam vazio, ainda devolvemos UM hit
 * por tribunal selecionado: um "atalho" para a página de busca pública
 * oficial daquele tribunal já com a query embutida. Não é uma ementa,
 * mas é um link verificável e útil para o advogado continuar a busca
 * manualmente. Marcado com `source: "portal-oficial"` para a UI
 * sinalizar adequadamente.
 */
function passOfficialPortalShortcut(
  query: string,
  selectedCourts: Tribunal[],
): JurisHit[] {
  if (selectedCourts.length === 0) return []
  const q = encodeURIComponent(query)

  const officialSearchUrl: Record<string, string> = {
    STF: `https://jurisprudencia.stf.jus.br/pages/search?queryString=${q}&base=acordaos`,
    STJ: `https://scon.stj.jus.br/SCON/pesquisar.jsp?b=ACOR&livre=${q}`,
    TST: `https://jurisprudencia.tst.jus.br/?queryString=${q}`,
  }

  return selectedCourts.slice(0, 4).map((t) => {
    const url =
      officialSearchUrl[t.code] ??
      (t.domain
        ? `https://www.google.com/search?q=site%3A${t.domain}+jurisprud%C3%AAncia+${q}`
        : `https://www.google.com/search?q=jurisprud%C3%AAncia+${t.code}+${q}`)
    return {
      id: shortIdFor(`shortcut::${t.code}::${query}`),
      court: t.code,
      courtLabel: `${t.code} · busca oficial`,
      title: `Buscar "${query}" no portal oficial ${t.code}`,
      snippet: t.label
        ? `Abre a busca pública do ${t.label} já preenchida com os termos. Use para verificar manualmente.`
        : "Abre a busca pública oficial deste tribunal já preenchida com os termos.",
      link: url,
      date: null,
      source: "portal-oficial",
    }
  })
}

/* ============================ Orquestração ============================ */

/**
 * Devolve uma versão "simplificada" da query: apenas as 3 palavras mais
 * longas (mais distintivas) da query normalizada. Usada como tentativa
 * #2 quando a query normalizada não devolve hits — termos longos têm
 * tipicamente IDF maior nos índices oficiais (Elasticsearch / Lucene).
 */
function simplifyQuery(normalized: string): string {
  const tokens = normalized.split(" ").filter(Boolean)
  if (tokens.length <= 3) return normalized
  return tokens
    .slice()
    .sort((a, b) => b.length - a.length)
    .slice(0, 3)
    .sort((a, b) => tokens.indexOf(a) - tokens.indexOf(b))
    .join(" ")
}

async function runAllPasses(
  effectiveQuery: string,
  selectedCourts: Tribunal[],
  cap: number,
): Promise<JurisHit[]> {
  // Todos os passes em paralelo. Cada um já é defensivo — nunca lança.
  const [p0, pA, pB, pC, pC2, pD, pDfree, pE] = await Promise.all([
    // Pass 0 — LexML (Senado · oficial · agrega TODOS os tribunais).
    // Esta é a fonte mais confiável e cobre o caso geral. Vem primeiro.
    passLexML(effectiveQuery, selectedCourts, cap).catch((err) => {
      console.log(
        "[v0] LexML erro:",
        err instanceof Error ? err.message : String(err),
      )
      return [] as JurisHit[]
    }),
    passDataJud(effectiveQuery, selectedCourts, cap).catch(
      () => [] as JurisHit[],
    ),
    passSTF(effectiveQuery, selectedCourts, cap).catch(
      () => [] as JurisHit[],
    ),
    passSTJ(effectiveQuery, selectedCourts, cap).catch(
      () => [] as JurisHit[],
    ),
    passTST(effectiveQuery, selectedCourts, cap).catch(
      () => [] as JurisHit[],
    ),
    passSerp(effectiveQuery, selectedCourts, cap).catch((err) => {
      console.log(
        "[v0] SERP erro:",
        err instanceof Error ? err.message : String(err),
      )
      return [] as JurisHit[]
    }),
    // Pass livre — REDE DE SEGURANÇA. SearXNG/Bing/DDG sem filtro
    // `site:`, pegando trechos de ementa de Conjur, Migalhas, OABs,
    // blogs especializados. Sempre roda, mesmo se outras fontes
    // deram hit.
    passSerpFree(effectiveQuery, selectedCourts, cap).catch(
      () => [] as JurisHit[],
    ),
    passJusBrasil(effectiveQuery, selectedCourts, cap).catch(
      () => [] as JurisHit[],
    ),
  ])

  console.log(
    "[v0] juris passes — LexML:",
    p0.length,
    "DataJud:",
    pA.length,
    "STF:",
    pB.length,
    "STJ:",
    pC.length,
    "TST:",
    pC2.length,
    "SERP-domain:",
    pD.length,
    "SERP-free:",
    pDfree.length,
    "JusBrasil:",
    pE.length,
  )

  return [...p0, ...pA, ...pB, ...pC, ...pC2, ...pD, ...pDfree, ...pE]
}

/* ============================ Cache do orquestrador ============================ */

interface OrchestratorCacheEntry {
  hits: JurisHit[]
  ts: number
}

const ORCHESTRATOR_CACHE_TTL_MS = 5 * 60 * 1000 // 5 min
const orchestratorCache = new Map<string, OrchestratorCacheEntry>()

function makeOrchestratorKey(
  query: string,
  tribunals: string[],
  max: number,
): string {
  const courts = [...tribunals].sort().join(",")
  return `${max}::${courts}::${query.toLowerCase().trim()}`
}

function readOrchestratorCache(key: string): JurisHit[] | null {
  const e = orchestratorCache.get(key)
  if (!e) return null
  if (Date.now() - e.ts > ORCHESTRATOR_CACHE_TTL_MS) {
    orchestratorCache.delete(key)
    return null
  }
  return e.hits
}

function writeOrchestratorCache(key: string, hits: JurisHit[]) {
  if (orchestratorCache.size >= 64) {
    let oldest: string | null = null
    let oldestTs = Infinity
    for (const [k, v] of orchestratorCache.entries()) {
      if (v.ts < oldestTs) {
        oldestTs = v.ts
        oldest = k
      }
    }
    if (oldest) orchestratorCache.delete(oldest)
  }
  orchestratorCache.set(key, { hits, ts: Date.now() })
}

export async function searchJurisprudence({
  query,
  tribunals,
  max = 8,
}: SearchJurisOptions): Promise<JurisHit[]> {
  const cap = Math.max(1, Math.min(12, max))
  const cleanRaw = query.trim().slice(0, 280)
  if (!cleanRaw) return []

  // Cache da combinação completa — se o usuário clicar "Buscar" duas vezes
  // seguidas com mesmos filtros, devolvemos imediatamente sem rate-limit.
  const cacheKey = makeOrchestratorKey(cleanRaw, tribunals, cap)
  const cached = readOrchestratorCache(cacheKey)
  if (cached && cached.length > 0) {
    console.log("[v0] juris cache HIT:", cleanRaw.slice(0, 60))
    return cached
  }

  const normalized = normalizeQuery(cleanRaw)
  const primary = normalized || cleanRaw

  const selectedCourts = tribunals
    .map((c) => TRIBUNAIS.find((t) => t.code === c.toUpperCase()))
    .filter((t): t is Tribunal => Boolean(t))

  console.log(
    "[v0] juris search start: raw=",
    cleanRaw.slice(0, 80),
    "| normalized=",
    primary.slice(0, 80),
    "| courts=",
    selectedCourts.map((t) => t.code).join(",") || "(todos)",
  )

  // Tentativa #1 — query normalizada
  let combined = await runAllPasses(primary, selectedCourts, cap)

  // Tentativa #2 — se vazio, tenta apenas os 3 termos mais distintivos.
  // Frequentemente o problema é query muito longa que reduz recall nas
  // fontes oficiais (Elasticsearch com `minimum_should_match` alto).
  if (combined.length === 0 && primary.split(" ").length > 3) {
    const simplified = simplifyQuery(primary)
    if (simplified && simplified !== primary) {
      console.log("[v0] juris retry com query simplificada:", simplified)
      combined = await runAllPasses(simplified, selectedCourts, cap)
    }
  }

  // Ranking — fontes oficiais primeiro:
  //  1) DataJud (CNJ · OFICIAL)
  //  2) STF/STJ/TST oficial
  //  3) Hits cujo tribunal detectado bate com a seleção do advogado
  //  4) SERP/JusBrasil (escolha pelo motor)
  const wanted = new Set(selectedCourts.map((t) => t.code))

  const officialRank = (s: string): number => {
    // LexML (Senado Federal · agrega todos os tribunais oficiais)
    if (s === "lexml-oficial") return 0
    // Cortes superiores oficiais (ementa real do portal)
    if (
      s === "stf-oficial" ||
      s === "stj-oficial" ||
      s === "tst-oficial"
    )
      return 1
    // CNJ DataJud (processos verificáveis)
    if (s === "datajud") return 2
    // SERP em domínio específico de tribunal selecionado
    if (
      s.startsWith("serp:") &&
      s !== "serp:ddg" &&
      s !== "serp:bing" &&
      s !== "serp:free"
    )
      return 3
    // SERP livre (Conjur, Migalhas, etc.)
    if (s === "serp:free") return 4
    // JusBrasil
    if (s === "jusbrasil") return 5
    return 6
  }

  const ranked = combined
    .reduce<JurisHit[]>((acc, h) => {
      if (acc.find((x) => x.link === h.link)) return acc
      acc.push(h)
      return acc
    }, [])
    .sort((a, b) => {
      const ao = officialRank(a.source)
      const bo = officialRank(b.source)
      if (ao !== bo) return ao - bo
      const aMatch = a.court && wanted.has(a.court) ? 0 : 1
      const bMatch = b.court && wanted.has(b.court) ? 0 : 1
      if (aMatch !== bMatch) return aMatch - bMatch
      const aDate = a.date ? 0 : 1
      const bDate = b.date ? 0 : 1
      return aDate - bDate
    })
    .slice(0, cap)

  console.log(
    "[v0] juris ranked:",
    ranked.length,
    "hits |",
    ranked.map((h) => `${h.court ?? "?"}:${h.source}`).join(","),
  )

  // Garantia última: se todas as fontes vieram vazias mesmo após o
  // retry simplificado, devolve atalhos para os portais oficiais (a UI
  // exibe esses atalhos em uma seção SEPARADA, deixando claro que NÃO
  // são ementas — são apenas links para busca manual).
  if (ranked.length === 0) {
    console.log("[v0] juris ZERO hits — devolvendo atalhos oficiais")
    return passOfficialPortalShortcut(cleanRaw, selectedCourts)
  }

  // Cache só quando há hits reais — evita "memorizar" estados ruins.
  writeOrchestratorCache(cacheKey, ranked)

  return ranked
}
