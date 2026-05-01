/**
 * TST — Jurisprudência oficial via portal público.
 *
 *  O Tribunal Superior do Trabalho expõe um portal HTML público:
 *    https://jurisprudencia.tst.jus.br/?queryString=<termos>&base=acordao
 *
 *  Não há API JSON pública e estável documentada, então fazemos parsing
 *  defensivo do HTML. Cada documento de resultado tem ementa, número de
 *  processo (Ag-AIRR, RR, AIRR, ED-RR…), relator e data de julgamento.
 *
 *  Cobertura: TODA a Justiça do Trabalho (TST + TRTs em recursos).
 */

const TIMEOUT_MS = 12_000

export interface TstHit {
  title: string
  snippet: string
  link: string
  numeroProcesso: string | null
  date: string | null
  source: "tst-oficial"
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
    .replace(/&atilde;/g, "ã")
    .replace(/&otilde;/g, "õ")
    .replace(/&ccedil;/g, "ç")
}

function stripTags(s: string): string {
  return s.replace(/<[^>]*>/g, "")
}

function extractDate(text: string): string | null {
  const m = text.match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/)
  return m ? `${m[1]}/${m[2]}/${m[3]}` : null
}

function extractTstProcesso(text: string): string | null {
  // Formatos típicos do TST: "Ag-AIRR-1234-56.2020.5.04.0001",
  // "RR-100-23.2019.5.10.0007", "AIRR-12345/2020", etc.
  const m =
    text.match(
      /\b(?:Ag|ED|AIRR|AgInt|AIRR|RR|RO|ED-RR|Ag-AIRR|Ag-ED-AIRR|AgR-AIRR|TST-Ag)[\s-]+\d[\d.\-/]+/i,
    ) ?? text.match(/\b\d{4,7}-\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}\b/)
  return m ? m[0].replace(/\s+/g, " ").trim() : null
}

/**
 * Busca acórdãos REAIS no TST. Retorna `[]` em qualquer falha.
 */
export async function searchTST(query: string, max = 5): Promise<TstHit[]> {
  const cleanQuery = query.trim().slice(0, 220)
  if (!cleanQuery) return []

  const url = `https://jurisprudencia.tst.jus.br/?queryString=${encodeURIComponent(
    cleanQuery,
  )}&base=acordao&pesquisaSimplesIndex=true&radicalismo=false&pesquisaPartesNomes=false&page=1&pageSize=${Math.min(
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
      console.log("[v0] TST portal status:", res.status)
      return []
    }

    let html = ""
    try {
      html = await res.text()
    } catch {
      return []
    }

    // O portal renderiza cada hit em um <article> ou <li class="resultado-...">.
    // Capturamos blocos amplos e extraímos campos com regex tolerantes.
    const blocks: string[] = []
    const articleRe = /<article[^>]*>([\s\S]*?)<\/article>/g
    let m: RegExpExecArray | null
    while ((m = articleRe.exec(html)) !== null) blocks.push(m[1])

    if (blocks.length === 0) {
      const liRe =
        /<li[^>]*class="[^"]*(?:resultado|documento|item-resultado)[^"]*"[^>]*>([\s\S]*?)<\/li>/g
      while ((m = liRe.exec(html)) !== null) blocks.push(m[1])
    }

    const out: TstHit[] = []
    for (const block of blocks) {
      if (out.length >= max) break
      const text = decodeHtml(stripTags(block)).replace(/\s+/g, " ").trim()
      if (!text || text.length < 30) continue

      // Link: prefere <a> que aponte para `/consultaProcessual` ou
      // domínio oficial de inteiro teor.
      const linkMatch =
        block.match(
          /<a[^>]*href="([^"]+)"[^>]*>(?:[^<]*?(?:inteiro\s+teor|abrir|detalhe|visualizar)[^<]*?)<\/a>/i,
        ) ?? block.match(/<a[^>]*href="([^"]+)"[^>]*>/)
      const linkRel = linkMatch ? linkMatch[1] : null
      const link = linkRel
        ? linkRel.startsWith("http")
          ? linkRel
          : `https://jurisprudencia.tst.jus.br${
              linkRel.startsWith("/") ? "" : "/"
            }${linkRel}`
        : url

      const numero = extractTstProcesso(text)
      const date = extractDate(text)

      // Ementa: trecho mais longo após "Ementa" ou marcador equivalente.
      const ementaMatch =
        text.match(/Ementa:?\s*([^]{60,1000})/i) ??
        text.match(/Decisão:?\s*([^]{60,800})/i)
      const ementa = ementaMatch
        ? ementaMatch[1].replace(/\s+/g, " ").trim().slice(0, 480)
        : text.slice(0, 320)

      const relMatch = text.match(
        /(?:Relator[a]?|Ministro[a]?):\s*([^|]+?)(?:\s{2,}|Data|Órg|Publ|$)/i,
      )
      const relator = relMatch ? relMatch[1].trim() : null

      const titleParts: string[] = []
      if (numero) titleParts.push(numero)
      else titleParts.push("Acórdão TST")

      const snippetParts: string[] = []
      if (relator) snippetParts.push(`Rel. ${relator}`)
      if (ementa) snippetParts.push(ementa)

      out.push({
        title: titleParts.join(" "),
        snippet: snippetParts.join(" · "),
        link,
        numeroProcesso: numero,
        date,
        source: "tst-oficial",
      })
    }

    // Fallback: se não conseguiu extrair via blocos estruturados, capta
    // qualquer link que aponte para o domínio do TST e contenha número
    // de processo no anchor.
    if (out.length === 0) {
      const aRe =
        /<a[^>]*href="(https?:\/\/[^"]*tst\.jus\.br[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi
      const seen = new Set<string>()
      let mm: RegExpExecArray | null
      while ((mm = aRe.exec(html)) !== null && out.length < max) {
        const link = mm[1]
        if (seen.has(link)) continue
        seen.add(link)
        const anchor = decodeHtml(stripTags(mm[2])).replace(/\s+/g, " ").trim()
        if (anchor.length < 8) continue
        const numero = extractTstProcesso(anchor) ?? extractTstProcesso(link)
        out.push({
          title: numero ?? anchor.slice(0, 80),
          snippet: anchor.slice(0, 240),
          link,
          numeroProcesso: numero,
          date: extractDate(anchor),
          source: "tst-oficial",
        })
      }
    }

    return out
  } catch (err) {
    console.log(
      "[v0] TST portal erro:",
      err instanceof Error ? err.message : String(err),
    )
    return []
  } finally {
    clearTimeout(timer)
  }
}
