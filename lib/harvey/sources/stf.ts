/**
 * STF — Jurisprudência oficial via API JSON pública.
 *
 *  O Supremo Tribunal Federal disponibiliza um endpoint JSON público
 *  consumido pelo próprio site `jurisprudencia.stf.jus.br`. É a fonte
 *  mais confiável para acórdãos do STF — retorna ementa, processo,
 *  classe, relator e dataPublicacao para cada hit.
 *
 *  Endpoint:
 *    POST https://jurisprudencia.stf.jus.br/api/abnt-search/search
 *    Body: { queryString, sort, sortBy, operator, page, pageSize }
 *
 *  Não exige API key — é a mesma rota que o portal público chama no
 *  navegador do usuário.
 */

const TIMEOUT_MS = 12_000

interface StfApiHit {
  titulo?: string
  ementa?: string
  processoClasse?: string
  processoNumero?: string
  numero?: string
  dataPublicacao?: string
  dataJulgamento?: string
  relator?: string
  link?: string
  url?: string
  id?: string | number
}

interface StfApiResponse {
  items?: StfApiHit[]
  result?: { hits?: { hits?: { _source?: StfApiHit }[] } }
}

export interface StfHit {
  title: string
  snippet: string
  link: string
  numeroProcesso: string | null
  date: string | null
  source: "stf-oficial"
}

function isoToBr(iso: string | null | undefined): string | null {
  if (!iso) return null
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (m) return `${m[3]}/${m[2]}/${m[1]}`
  const m2 = iso.match(/^(\d{2})\/(\d{2})\/(\d{4})/)
  if (m2) return `${m2[1]}/${m2[2]}/${m2[3]}`
  return null
}

function buildLink(item: StfApiHit): string {
  // Prioridade: link explícito → URL → busca direta no portal público.
  if (item.link && item.link.startsWith("http")) return item.link
  if (item.url && item.url.startsWith("http")) return item.url
  const numero = (item.processoNumero ?? item.numero ?? "").toString()
  if (numero) {
    return `https://jurisprudencia.stf.jus.br/pages/search/${encodeURIComponent(
      numero,
    )}`
  }
  return "https://jurisprudencia.stf.jus.br/pages/search"
}

/**
 * Busca jurisprudência REAL no STF. Retorna `[]` em qualquer falha
 * (timeout, 4xx, 5xx, payload inesperado) — nunca lança.
 */
export async function searchSTF(query: string, max = 5): Promise<StfHit[]> {
  const cleanQuery = query.trim().slice(0, 220)
  if (!cleanQuery) return []

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)

  try {
    const res = await fetch(
      "https://jurisprudencia.stf.jus.br/api/abnt-search/search",
      {
        method: "POST",
        signal: ctrl.signal,
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/plain, */*",
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
          // O portal usa `pt-BR` e Accept padrão de browser; replicamos.
          "Accept-Language": "pt-BR,pt;q=0.9",
          Origin: "https://jurisprudencia.stf.jus.br",
          Referer: "https://jurisprudencia.stf.jus.br/pages/search",
        },
        body: JSON.stringify({
          queryString: cleanQuery,
          base: "acordaos",
          sort: "score",
          sortBy: "desc",
          operator: "E",
          page: 1,
          pageSize: Math.max(1, Math.min(20, max)),
          // Flags do form de busca avançada do portal — `pesquisa_inteiro_teor`
          // amplia o recall para também buscar dentro dos votos, não só ementa.
          pesquisa_inteiro_teor: false,
          sinonimo: true,
          plural: true,
          radicais: false,
          buscaExata: false,
        }),
      },
    )

    if (!res.ok) {
      console.log("[v0] STF API status:", res.status)
      return []
    }

    let json: StfApiResponse
    try {
      json = (await res.json()) as StfApiResponse
    } catch {
      return []
    }

    // O endpoint pode responder em dois formatos diferentes — `items`
    // direto ou aninhado em `result.hits.hits[]._source`.
    const rawItems: StfApiHit[] =
      json.items ??
      (json.result?.hits?.hits ?? [])
        .map((h) => h?._source)
        .filter((x): x is StfApiHit => Boolean(x))

    const apiHits = rawItems
      .slice(0, max)
      .map((it): StfHit | null => {
        const numero = (it.processoNumero ?? it.numero ?? "")
          .toString()
          .trim()
        const ementa = (it.ementa ?? "").toString().replace(/\s+/g, " ").trim()
        const titulo = (it.titulo ?? "").toString().replace(/\s+/g, " ").trim()
        const classe = (it.processoClasse ?? "").toString().trim()
        const relator = (it.relator ?? "").toString().trim()
        const date = isoToBr(it.dataPublicacao ?? it.dataJulgamento ?? null)

        // Pelo menos um identificador textual precisa estar presente.
        if (!ementa && !titulo && !numero) return null

        const titleParts: string[] = []
        if (classe) titleParts.push(classe)
        if (numero) titleParts.push(numero)
        if (titulo && titleParts.length === 0) titleParts.push(titulo)

        const title = titleParts.join(" — ") || "Acórdão STF"

        const snippetParts: string[] = []
        if (relator) snippetParts.push(`Rel. ${relator}`)
        if (ementa) snippetParts.push(ementa.slice(0, 320))

        return {
          title,
          snippet: snippetParts.join(" · "),
          link: buildLink(it),
          numeroProcesso: numero || null,
          date,
          source: "stf-oficial",
        }
      })
      .filter((x): x is StfHit => x !== null)

    if (apiHits.length > 0) return apiHits

    // Fallback: API JSON respondeu OK mas sem itens. Tenta o portal HTML.
    return await searchSTFviaHtml(cleanQuery, max)
  } catch (err) {
    console.log(
      "[v0] STF API erro:",
      err instanceof Error ? err.message : String(err),
    )
    // Fallback: API JSON falhou de vez. Tenta o portal HTML.
    return await searchSTFviaHtml(query, max).catch(() => [])
  } finally {
    clearTimeout(timer)
  }
}

/* ============================ Fallback HTML do portal STF ============================ */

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
    .replace(/&atilde;/g, "ã")
    .replace(/&otilde;/g, "õ")
    .replace(/&ccedil;/g, "ç")
}

function stripTags(s: string): string {
  return s.replace(/<[^>]*>/g, "")
}

function extractDateBr(text: string): string | null {
  const m = text.match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/)
  return m ? `${m[1]}/${m[2]}/${m[3]}` : null
}

/**
 * Fallback: parsing do HTML do portal público do STF quando a API JSON
 * falha. Endpoint:
 *   https://jurisprudencia.stf.jus.br/pages/search?queryString=...&base=acordaos
 *
 * Cada hit é um <article class="result-search ..."> contendo título do
 * acórdão (classe + número), relator, data e ementa abreviada.
 */
async function searchSTFviaHtml(
  query: string,
  max = 5,
): Promise<StfHit[]> {
  const cleanQuery = query.trim().slice(0, 220)
  if (!cleanQuery) return []
  const url = `https://jurisprudencia.stf.jus.br/pages/search?queryString=${encodeURIComponent(
    cleanQuery,
  )}&base=acordaos&pesquisa_inteiro_teor=false&sinonimo=true&plural=true&page=1&pageSize=${Math.min(
    20,
    Math.max(2, max),
  )}`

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
      console.log("[v0] STF HTML status:", res.status)
      return []
    }
    const html = await res.text()

    const out: StfHit[] = []
    const articleRe = /<article[^>]*>([\s\S]*?)<\/article>/g
    let m: RegExpExecArray | null
    while ((m = articleRe.exec(html)) !== null && out.length < max) {
      const block = m[1]
      const text = decodeHtml(stripTags(block)).replace(/\s+/g, " ").trim()
      if (text.length < 30) continue

      const linkMatch =
        block.match(
          /<a[^>]*href="([^"]+)"[^>]*>(?:[^<]*?(?:abrir|ver|inteiro|detalhe)[^<]*?)<\/a>/i,
        ) ?? block.match(/<a[^>]*href="([^"]+)"[^>]*>/)
      const linkRel = linkMatch ? linkMatch[1] : null
      const link = linkRel
        ? linkRel.startsWith("http")
          ? linkRel
          : `https://jurisprudencia.stf.jus.br${
              linkRel.startsWith("/") ? "" : "/"
            }${linkRel}`
        : url

      const numeroMatch = text.match(
        /\b(?:HC|RE|ARE|AI|MS|ADI|ADC|ADO|ADPF|RHC|MI|AC|CC|EXT|PET|RCL|SS|STA)\b\s*\S+/i,
      )
      const numero = numeroMatch ? numeroMatch[0] : null

      const date = extractDateBr(text)
      const ementaMatch =
        text.match(/Ementa:?\s*([^]{60,1000})/i) ??
        text.match(/Decisão:?\s*([^]{60,800})/i)
      const ementa = ementaMatch
        ? ementaMatch[1].replace(/\s+/g, " ").trim().slice(0, 480)
        : text.slice(0, 320)

      const relMatch = text.match(
        /(?:Relator[a]?|Min(?:istro)?\.?):\s*([^|]+?)(?:\s{2,}|Data|Public|$)/i,
      )
      const relator = relMatch ? relMatch[1].trim() : null

      const titleParts: string[] = []
      if (numero) titleParts.push(numero)
      else titleParts.push("Acórdão STF")

      const snippetParts: string[] = []
      if (relator) snippetParts.push(`Rel. ${relator}`)
      if (ementa) snippetParts.push(ementa)

      out.push({
        title: titleParts.join(" "),
        snippet: snippetParts.join(" · "),
        link,
        numeroProcesso: numero,
        date,
        source: "stf-oficial",
      })
    }

    console.log("[v0] STF HTML fallback:", out.length, "hits")
    return out
  } catch (err) {
    console.log(
      "[v0] STF HTML erro:",
      err instanceof Error ? err.message : String(err),
    )
    return []
  } finally {
    clearTimeout(timer)
  }
}
