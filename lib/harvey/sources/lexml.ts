/**
 * Fonte LexML — Portal LexML.gov.br
 *
 * Portal oficial do Governo Federal Brasileiro que agrega jurisprudência
 * e legislação de TODOS os tribunais brasileiros (STF, STJ, TST, TSE,
 * STM, TRFs 1-6, todos os 27 TJs estaduais, TCU, TRTs). Mantido pelo
 * Senado Federal com participação institucional do Prodasen.
 *
 * Endpoint primário (HTML facetado, mais confiável que o SRU):
 *   GET https://www.lexml.gov.br/busca/search
 *     ?keyword=<termos>
 *     &f1-tipoDocumento=Jurisprud%C3%AAncia
 *     &sort=date
 *
 * Retorna lista de hits com:
 *   - título (classe + número de processo + tribunal)
 *   - ementa abreviada
 *   - data de julgamento/publicação
 *   - link permanente para o documento oficial (que redireciona pro
 *     portal do tribunal correspondente).
 *
 * Sem chave de API. Sem rate limit declarado (usado por bibliotecas
 * Python institucionais como `py-lexml-acervo`).
 */

const TIMEOUT_MS = 8000

export interface LexmlHit {
  title: string
  snippet: string
  link: string
  numeroProcesso: string | null
  date: string | null
  court: string | null
  source: "lexml-oficial"
}

const TRIBUNAL_KEYWORDS: Record<string, string> = {
  "Supremo Tribunal Federal": "STF",
  "Superior Tribunal de Justiça": "STJ",
  "Tribunal Superior do Trabalho": "TST",
  "Tribunal Superior Eleitoral": "TSE",
  "Superior Tribunal Militar": "STM",
  "Tribunal Regional Federal da 1": "TRF1",
  "Tribunal Regional Federal da 2": "TRF2",
  "Tribunal Regional Federal da 3": "TRF3",
  "Tribunal Regional Federal da 4": "TRF4",
  "Tribunal Regional Federal da 5": "TRF5",
  "Tribunal Regional Federal da 6": "TRF6",
}

const STATE_TJ: Record<string, string> = {
  "Acre": "TJAC",
  "Alagoas": "TJAL",
  "Amapá": "TJAP",
  "Amazonas": "TJAM",
  "Bahia": "TJBA",
  "Ceará": "TJCE",
  "Distrito Federal": "TJDFT",
  "Espírito Santo": "TJES",
  "Goiás": "TJGO",
  "Maranhão": "TJMA",
  "Mato Grosso": "TJMT",
  "Mato Grosso do Sul": "TJMS",
  "Minas Gerais": "TJMG",
  "Pará": "TJPA",
  "Paraíba": "TJPB",
  "Paraná": "TJPR",
  "Pernambuco": "TJPE",
  "Piauí": "TJPI",
  "Rio de Janeiro": "TJRJ",
  "Rio Grande do Norte": "TJRN",
  "Rio Grande do Sul": "TJRS",
  "Rondônia": "TJRO",
  "Roraima": "TJRR",
  "Santa Catarina": "TJSC",
  "São Paulo": "TJSP",
  "Sergipe": "TJSE",
  "Tocantins": "TJTO",
}

function decodeHtml(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&aacute;/g, "á")
    .replace(/&eacute;/g, "é")
    .replace(/&iacute;/g, "í")
    .replace(/&oacute;/g, "ó")
    .replace(/&uacute;/g, "ú")
    .replace(/&Aacute;/g, "Á")
    .replace(/&Eacute;/g, "É")
    .replace(/&Iacute;/g, "Í")
    .replace(/&Oacute;/g, "Ó")
    .replace(/&Uacute;/g, "Ú")
    .replace(/&atilde;/g, "ã")
    .replace(/&otilde;/g, "õ")
    .replace(/&Atilde;/g, "Ã")
    .replace(/&Otilde;/g, "Õ")
    .replace(/&ccedil;/g, "ç")
    .replace(/&Ccedil;/g, "Ç")
    .replace(/&acirc;/g, "â")
    .replace(/&ecirc;/g, "ê")
    .replace(/&ocirc;/g, "ô")
    .replace(/&Acirc;/g, "Â")
    .replace(/&Ecirc;/g, "Ê")
    .replace(/&Ocirc;/g, "Ô")
    .replace(/&agrave;/g, "à")
    .replace(/&Agrave;/g, "À")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n, 10)))
}

function stripTags(s: string): string {
  return s.replace(/<[^>]*>/g, "")
}

function extractBrDate(text: string): string | null {
  const m = text.match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/)
  return m ? `${m[1]}/${m[2]}/${m[3]}` : null
}

function detectCourt(text: string): string | null {
  for (const [keyword, code] of Object.entries(TRIBUNAL_KEYWORDS)) {
    if (text.includes(keyword)) return code
  }
  for (const [state, code] of Object.entries(STATE_TJ)) {
    // Padrões: "Tribunal de Justiça do Estado de São Paulo",
    // "Tribunal de Justiça de Minas Gerais", etc.
    if (
      text.includes(`Tribunal de Justiça de ${state}`) ||
      text.includes(`Tribunal de Justiça do Estado de ${state}`) ||
      text.includes(`Tribunal de Justiça do ${state}`) ||
      text.includes(`Tribunal de Justiça da ${state}`)
    ) {
      return code
    }
  }
  // Pega TRT por número
  const trt = text.match(/Tribunal Regional do Trabalho da (\d+)/)
  if (trt) return `TRT${trt[1]}`
  return null
}

function extractProcessNumber(text: string): string | null {
  // CNJ pattern: NNNNNNN-DD.AAAA.J.TR.OOOO
  const cnj = text.match(/\b(\d{7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4})\b/)
  if (cnj) return cnj[1]
  // Common short patterns: HC 123456, RE 987654, REsp 1.234.567, ADI 7000
  const short = text.match(
    /\b(HC|RE|ARE|AI|MS|ADI|ADC|ADO|ADPF|RHC|MI|AC|CC|EXT|PET|RCL|SS|STA|REsp|AREsp|AgRg|AgInt|EDcl|RR|AIRR|AIRE)\s*([\d.\-/]+)/i,
  )
  if (short) return `${short[1].toUpperCase()} ${short[2]}`
  return null
}

/**
 * Busca jurisprudência no LexML via página HTML facetada.
 *
 * Por que HTML em vez do SRU XML? Testes mostraram que o endpoint
 * `/busca/search` retorna resultados consistentes mesmo para queries
 * complexas, enquanto o SRU exige construção de URN/CQL específicas
 * por tipo de documento e tribunal — frágil em produção.
 */
export async function searchLexML(
  query: string,
  max = 10,
  tribunalCode: string | null = null,
): Promise<LexmlHit[]> {
  const cleanQuery = query.trim().slice(0, 220)
  if (!cleanQuery) return []

  // Se um tribunal específico foi pedido, podemos filtrar por autoridade
  // através do parâmetro `f2`. Mas isso reduz recall — preferimos
  // buscar amplo e filtrar no cliente.
  const params = new URLSearchParams({
    keyword: cleanQuery,
    "f1-tipoDocumento": "Jurisprudência",
    sort: "date",
  })

  const url = `https://www.lexml.gov.br/busca/search?${params.toString()}`

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)

  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      cache: "no-store",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "pt-BR,pt;q=0.9",
      },
    })

    if (!res.ok) {
      console.log("[v0] LexML status:", res.status)
      return []
    }

    const html = await res.text()

    // Cada hit no LexML está em <div class="docHit"> ou <li class="docHit">.
    // Estrutura típica:
    //   <a class="docHit-link" href="/urn/urn:lex:..."><strong>Título</strong></a>
    //   <span class="docHit-summary">Ementa...</span>
    //   <span class="docHit-meta">Tribunal · Data</span>
    const hits: LexmlHit[] = []

    // Regex tolerante a múltiplas variantes do markup do LexML.
    const itemRe =
      /<(?:div|li)[^>]*class="[^"]*docHit[^"]*"[^>]*>([\s\S]*?)<\/(?:div|li)>/g
    let m: RegExpExecArray | null
    while ((m = itemRe.exec(html)) !== null && hits.length < max) {
      const block = m[1]
      const linkMatch = block.match(/<a[^>]*href="([^"]+)"[^>]*>/)
      const linkRel = linkMatch ? linkMatch[1] : null
      if (!linkRel) continue

      const link = linkRel.startsWith("http")
        ? linkRel
        : `https://www.lexml.gov.br${
            linkRel.startsWith("/") ? "" : "/"
          }${linkRel}`

      const text = decodeHtml(stripTags(block)).replace(/\s+/g, " ").trim()
      if (text.length < 20) continue

      const court = detectCourt(text)

      // Filtro por tribunal: se o caller pediu um tribunal específico,
      // só devolve hits desse tribunal.
      if (tribunalCode && court !== tribunalCode) continue

      const date = extractBrDate(text)
      const numero = extractProcessNumber(text)

      // Título: primeira linha "forte" (negrito) ou as primeiras 120 chars.
      const titleMatch =
        block.match(/<strong[^>]*>([\s\S]*?)<\/strong>/) ??
        block.match(/<h\d[^>]*>([\s\S]*?)<\/h\d>/)
      const title = titleMatch
        ? decodeHtml(stripTags(titleMatch[1])).replace(/\s+/g, " ").trim()
        : text.slice(0, 120)

      // Snippet: primeiras 360 chars do texto, removendo redundância
      // do título.
      const snippet = text
        .replace(title, "")
        .trim()
        .slice(0, 360)

      hits.push({
        title: title.slice(0, 240),
        snippet,
        link,
        numeroProcesso: numero,
        date,
        court,
        source: "lexml-oficial",
      })
    }

    // Fallback: se o regex de docHit falhou (markup mudou), tenta
    // qualquer <a> dentro de um item de resultado.
    if (hits.length === 0) {
      const altRe =
        /<a[^>]*href="(\/urn\/urn:lex:[^"]+)"[^>]*>([\s\S]*?)<\/a>/g
      let am: RegExpExecArray | null
      const seen = new Set<string>()
      while ((am = altRe.exec(html)) !== null && hits.length < max) {
        const linkRel = am[1]
        if (seen.has(linkRel)) continue
        seen.add(linkRel)
        const link = `https://www.lexml.gov.br${linkRel}`
        const title = decodeHtml(stripTags(am[2]))
          .replace(/\s+/g, " ")
          .trim()
        if (!title || title.length < 8) continue

        const idx = am.index
        const surrounding = html
          .slice(Math.max(0, idx - 40), Math.min(html.length, idx + 800))
        const text = decodeHtml(stripTags(surrounding))
          .replace(/\s+/g, " ")
          .trim()

        const court = detectCourt(text)
        if (tribunalCode && court !== tribunalCode) continue

        hits.push({
          title: title.slice(0, 240),
          snippet: text
            .replace(title, "")
            .trim()
            .slice(0, 360),
          link,
          numeroProcesso: extractProcessNumber(text),
          date: extractBrDate(text),
          court,
          source: "lexml-oficial",
        })
      }
    }

    console.log("[v0] LexML hits:", hits.length, "para", cleanQuery)
    return hits
  } catch (err) {
    console.log(
      "[v0] LexML erro:",
      err instanceof Error ? err.message : String(err),
    )
    return []
  } finally {
    clearTimeout(timer)
  }
}
