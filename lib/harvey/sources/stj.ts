/**
 * STJ — Jurisprudência oficial via SCON (Sistema Consultivo).
 *
 *  O Superior Tribunal de Justiça expõe um portal HTML público de busca:
 *    https://scon.stj.jus.br/SCON/pesquisar.jsp?b=ACOR&livre=<termos>
 *
 *  A página renderiza acórdãos completos com ementa, número de processo,
 *  relator, data de julgamento e link para o documento. Como não há
 *  API JSON oficial documentada, fazemos scraping defensivo da SERP
 *  pública usando regex tolerantes — nunca lançamos exceção.
 */

const TIMEOUT_MS = 12_000

export interface StjHit {
  title: string
  snippet: string
  link: string
  numeroProcesso: string | null
  date: string | null
  source: "stj-oficial"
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
    .replace(/&Aacute;/g, "Á")
    .replace(/&Eacute;/g, "É")
    .replace(/&Iacute;/g, "Í")
    .replace(/&Oacute;/g, "Ó")
    .replace(/&Uacute;/g, "Ú")
    .replace(/&Atilde;/g, "Ã")
    .replace(/&Otilde;/g, "Õ")
    .replace(/&Ccedil;/g, "Ç")
}

function stripTags(s: string): string {
  return s.replace(/<[^>]*>/g, "")
}

/** Extrai a primeira data dd/mm/aaaa de um trecho. */
function extractDate(text: string): string | null {
  const m = text.match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/)
  return m ? `${m[1]}/${m[2]}/${m[3]}` : null
}

/** Extrai o primeiro número CNJ formatado de um trecho. */
function extractCnjNumber(text: string): string | null {
  const m = text.match(
    /\b\d{7}-\d{2}\.\d{4}\.\d{1}\.\d{2}\.\d{4}\b|\b\d{4,}\.\d{2,}\b/,
  )
  return m ? m[0] : null
}

/**
 * Busca acórdãos REAIS no SCON do STJ. Retorna `[]` em qualquer falha.
 */
export async function searchSTJ(query: string, max = 5): Promise<StjHit[]> {
  const cleanQuery = query.trim().slice(0, 220)
  if (!cleanQuery) return []

  const url = `https://scon.stj.jus.br/SCON/pesquisar.jsp?b=ACOR&O=RR&l=${Math.min(
    20,
    Math.max(2, max),
  )}&livre=${encodeURIComponent(cleanQuery)}`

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
      console.log("[v0] STJ SCON status:", res.status)
      return []
    }

    let html = ""
    try {
      html = await res.text()
    } catch {
      return []
    }

    // Cada documento no SCON vem dentro de <div class="documento ..."> contendo
    // os campos "ProcessoTipo", "Relator", "DataJulgamento", "Ementa" etc.
    const docRegex = /<div[^>]*class="[^"]*documento[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<div[^>]*class="[^"]*paragrafoBranco/g

    const out: StjHit[] = []
    let match: RegExpExecArray | null
    while ((match = docRegex.exec(html)) !== null && out.length < max) {
      const block = match[1]
      const text = decodeHtml(stripTags(block)).replace(/\s+/g, " ").trim()
      if (!text) continue

      // Extrai número do processo (linha "ProcessoTipo - número" ou similar)
      const numero = extractCnjNumber(text)
      // Linha "Relator: Min. ..."
      const relMatch = text.match(/Relator[a]?:\s*([^|]+?)(?:\s{2,}|$)/i)
      const relator = relMatch ? relMatch[1].trim() : null
      // Linha "Data do Julgamento: dd/mm/aaaa"
      const date = extractDate(text)
      // Ementa = trecho mais longo logo após "Ementa:"
      const emMatch = text.match(/Ementa:\s*([^]{60,1200})/i)
      const ementa = emMatch
        ? emMatch[1].replace(/\s+/g, " ").trim().slice(0, 480)
        : ""

      const linkMatch = block.match(
        /<a[^>]*href="([^"]+)"[^>]*>(?:[^<]*detalhe|abrir|visualizar)/i,
      )
      const linkRel = linkMatch ? linkMatch[1] : null
      const link = linkRel
        ? linkRel.startsWith("http")
          ? linkRel
          : `https://scon.stj.jus.br${linkRel.startsWith("/") ? "" : "/"}${linkRel}`
        : url

      const titleParts: string[] = []
      // Tipo + número (ex.: "REsp 1.234.567/SP")
      const typeMatch = text.match(
        /\b(REsp|HC|MS|AgRg|AgInt|RHC|EREsp|RMS|CC|EAREsp|AREsp)\b\s*\S+/i,
      )
      if (typeMatch) titleParts.push(typeMatch[0])
      else if (numero) titleParts.push(`Processo ${numero}`)
      else titleParts.push("Acórdão STJ")

      const snippetParts: string[] = []
      if (relator) snippetParts.push(`Rel. ${relator}`)
      if (ementa) snippetParts.push(ementa)

      out.push({
        title: titleParts.join(" "),
        snippet: snippetParts.join(" · "),
        link,
        numeroProcesso: numero,
        date,
        source: "stj-oficial",
      })
    }

    // Fallback: se o regex acima não pegou nada (markup mudou), tenta
    // capturar pelo menos os <a class="abreDocumento" href="..."> de
    // cada bloco de resultado.
    if (out.length === 0) {
      const anchorRe =
        /<a[^>]*href="([^"]+)"[^>]*>(?:[^<]*?(REsp|HC|MS|AgRg|AgInt|RHC|EREsp|RMS|CC|EAREsp|AREsp)\s*[^<]*?)<\/a>/gi
      const seen = new Set<string>()
      let m2: RegExpExecArray | null
      while ((m2 = anchorRe.exec(html)) !== null && out.length < max) {
        const linkRel = m2[1]
        if (seen.has(linkRel)) continue
        seen.add(linkRel)
        const link = linkRel.startsWith("http")
          ? linkRel
          : `https://scon.stj.jus.br${
              linkRel.startsWith("/") ? "" : "/"
            }${linkRel}`
        const around = html.slice(
          Math.max(0, m2.index - 200),
          Math.min(html.length, m2.index + 1500),
        )
        const text = decodeHtml(stripTags(around)).replace(/\s+/g, " ").trim()
        const ementaMatch = text.match(/Ementa:\s*([^]{60,800})/i)
        out.push({
          title: m2[2].toUpperCase(),
          snippet: ementaMatch
            ? ementaMatch[1].slice(0, 360)
            : text.slice(0, 320),
          link,
          numeroProcesso: extractCnjNumber(text),
          date: extractDate(text),
          source: "stj-oficial",
        })
      }
    }

    return out
  } catch (err) {
    console.log(
      "[v0] STJ SCON erro:",
      err instanceof Error ? err.message : String(err),
    )
    return []
  } finally {
    clearTimeout(timer)
  }
}
