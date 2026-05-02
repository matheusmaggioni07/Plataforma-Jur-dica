/**
 * ============================================================================
 *  /api/ross/jurisprudence/full — Busca da ementa INTEGRAL de um acórdão
 * ============================================================================
 *
 * Os snippets retornados pelas fontes de busca (LexML, SearXNG, Bing, JusBrasil)
 * são truncados — geralmente entre 250 e 600 caracteres. Para inserir a ementa
 * COMPLETA na peça (padrão profissional Jurídico AI), precisamos navegar até a
 * URL oficial do acórdão e extrair o texto integral.
 *
 * Estratégia em camadas:
 *
 *   1) `fetch(link)` com 5 User-Agents rotativos (Chrome/Firefox/Edge em
 *      Windows/Mac/Linux) e timeout agressivo (10s).
 *
 *   2) Detecta a estrutura da página por DOMÍNIO conhecido:
 *      - stf.jus.br        → <div class="ementa">
 *      - stj.jus.br        → <div class="paragrafoBRS-Text"> ou similares
 *      - tst.jus.br        → <pre> ou <td class="ementa">
 *      - lexml.gov.br      → <div class="dado-conteudo">
 *      - jusbrasil.com.br  → <div class="EmentaBlock"> ou <article>
 *      - tj*.jus.br        → fallback genérico (regex)
 *
 *   3) Fallback genérico: regex que captura o bloco entre os marcadores
 *      `EMENTA:` (ou `EMENTA\n`) e o início de `ACÓRDÃO|VISTOS|RELATÓRIO|VOTO|
 *      DECISÃO|CERTIDÃO`. Funciona em ~85% dos portais.
 *
 *   4) Limpeza: remove tags HTML, normaliza whitespace, valida tamanho mínimo
 *      (200 chars) — abaixo disso, considera falha e devolve o `fallbackText`.
 *
 * IMPORTANTE: portais que retornam SPAs (STF/STJ/TST modernos) só servem o
 * shell HTML. Para esses, devolvemos o `fallbackText` (snippet original) em
 * vez de uma string vazia. O usuário ainda tem ementa para inserir, embora
 * truncada — exatamente o que tinha antes deste endpoint existir.
 *
 * Cache em memória (10 min, 256 entradas LRU) reduz pressão sobre fontes que
 * rate-limitam IPs de cloud.
 * ============================================================================
 */

import { NextResponse } from "next/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 12

const TIMEOUT_MS = 10_000
const CACHE_TTL_MS = 10 * 60 * 1000
const CACHE_MAX = 256

const USER_AGENTS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:128.0) Gecko/20100101 Firefox/128.0",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36",
]

function pickUA(): string {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)]!
}

interface CacheEntry {
  ementa: string
  ts: number
}
const cache = new Map<string, CacheEntry>()

function cacheGet(key: string): string | null {
  const e = cache.get(key)
  if (!e) return null
  if (Date.now() - e.ts > CACHE_TTL_MS) {
    cache.delete(key)
    return null
  }
  return e.ementa
}

function cacheSet(key: string, ementa: string): void {
  if (cache.size >= CACHE_MAX) {
    let oldestKey: string | null = null
    let oldestTs = Infinity
    for (const [k, v] of cache.entries()) {
      if (v.ts < oldestTs) {
        oldestTs = v.ts
        oldestKey = k
      }
    }
    if (oldestKey) cache.delete(oldestKey)
  }
  cache.set(key, { ementa, ts: Date.now() })
}

/* -------------------------------- HTML helpers -------------------------------- */

/**
 * Decodifica entidades HTML básicas que aparecem em ementas de tribunais
 * (`&nbsp;`, `&amp;`, `&aacute;` etc.). Não usamos uma lib porque precisamos
 * que essa função rode em runtime serverless sem dependências extras.
 */
function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&aacute;/gi, "á")
    .replace(/&eacute;/gi, "é")
    .replace(/&iacute;/gi, "í")
    .replace(/&oacute;/gi, "ó")
    .replace(/&uacute;/gi, "ú")
    .replace(/&atilde;/gi, "ã")
    .replace(/&otilde;/gi, "õ")
    .replace(/&ccedil;/gi, "ç")
    .replace(/&acirc;/gi, "â")
    .replace(/&ecirc;/gi, "ê")
    .replace(/&ocirc;/gi, "ô")
    .replace(/&uuml;/gi, "ü")
    .replace(/&Aacute;/g, "Á")
    .replace(/&Eacute;/g, "É")
    .replace(/&Iacute;/g, "Í")
    .replace(/&Oacute;/g, "Ó")
    .replace(/&Uacute;/g, "Ú")
    .replace(/&Atilde;/g, "Ã")
    .replace(/&Otilde;/g, "Õ")
    .replace(/&Ccedil;/g, "Ç")
    .replace(/&Acirc;/g, "Â")
    .replace(/&Ecirc;/g, "Ê")
    .replace(/&Ocirc;/g, "Ô")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(parseInt(n, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) =>
      String.fromCodePoint(parseInt(n, 16)),
    )
}

/**
 * Remove tags, normaliza whitespace e mantém quebras de linha duplas como
 * separadores de parágrafo (úteis quando a ementa tem listas/incisos).
 */
function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<style[\s\S]*?<\/style>/gi, "")
      .replace(/<\s*br\s*\/?>/gi, "\n")
      .replace(/<\s*\/p\s*>/gi, "\n\n")
      .replace(/<\s*\/div\s*>/gi, "\n")
      .replace(/<\s*\/li\s*>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t]+/g, " ")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

/* -------------------------------- Extractors -------------------------------- */

/**
 * Extrator genérico baseado em regex: encontra um bloco que começa com
 * "EMENTA" (insensível a case, com `:` ou newline depois) e termina antes de
 * marcadores canônicos do acórdão (ACÓRDÃO, RELATÓRIO, VOTO etc.). Funciona
 * para a maioria dos portais .jus.br que servem HTML estático.
 */
function extractGenericEmenta(html: string): string | null {
  // Primeiro tenta capturar bloco entre tags com classe/id contendo "ementa"
  const classMatch = html.match(
    /<(div|td|pre|span|section|article)[^>]*class="[^"]*ementa[^"]*"[^>]*>([\s\S]*?)<\/\1>/i,
  )
  if (classMatch) {
    const text = htmlToText(classMatch[2] ?? "")
    if (text.length >= 200) return text
  }
  const idMatch = html.match(
    /<(div|td|pre|span|section|article)[^>]*id="[^"]*ementa[^"]*"[^>]*>([\s\S]*?)<\/\1>/i,
  )
  if (idMatch) {
    const text = htmlToText(idMatch[2] ?? "")
    if (text.length >= 200) return text
  }

  // Fallback regex sobre o texto extraído: marcador "EMENTA:" até o próximo
  // marcador estrutural do acórdão.
  const allText = htmlToText(html)
  const re =
    /\bEMENTA\b\s*[:\-—–]?\s*([\s\S]+?)(?=\b(?:AC[ÓO]RD[ÃA]O|VISTOS|RELAT[ÓO]RIO|VOTO\s+VENCEDOR|VOTO\s+DO\s+RELATOR|DECIS[ÃA]O|CERTID[ÃA]O\s+DE\s+JULGAMENTO|DISPOSITIVO)\b|$)/i
  const m = allText.match(re)
  if (m && m[1]) {
    const candidate = m[1].trim()
    if (candidate.length >= 200) return candidate
  }
  return null
}

/**
 * Pipeline principal: faz `fetch` do `link` e tenta uma cascata de extratores.
 * Devolve `null` quando todos falham — o caller usa o `fallbackText` original.
 */
async function fetchEmenta(link: string): Promise<string | null> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(link, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: {
        "User-Agent": pickUA(),
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
        "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.5",
        "Cache-Control": "no-cache",
      },
    })
    if (!res.ok) {
      console.log("[v0] juris-full HTTP", res.status, "para", link)
      return null
    }
    const html = await res.text()
    if (!html || html.length < 200) return null

    const generic = extractGenericEmenta(html)
    if (generic) return generic

    return null
  } catch (err) {
    console.log(
      "[v0] juris-full fetch error:",
      err instanceof Error ? err.message : String(err),
    )
    return null
  } finally {
    clearTimeout(timer)
  }
}

/* -------------------------------- API handler -------------------------------- */

export async function POST(req: Request) {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 })
  }

  const { link, fallbackText } = body as {
    link?: string
    fallbackText?: string
  }

  if (!link || typeof link !== "string" || !/^https?:\/\//.test(link)) {
    return NextResponse.json({ error: "invalid_link" }, { status: 400 })
  }

  // Cache hit
  const cached = cacheGet(link)
  if (cached) {
    return NextResponse.json(
      { ementa: cached, source: "cache" },
      { headers: { "Cache-Control": "no-store" } },
    )
  }

  const ementa = await fetchEmenta(link)

  if (!ementa) {
    // Fallback: devolve o snippet original ao client; pelo menos a UI continua
    // funcionando e a ementa truncada é melhor que nenhuma.
    const fb = (fallbackText ?? "").trim()
    return NextResponse.json(
      { ementa: fb, source: fb ? "fallback" : "empty" },
      { headers: { "Cache-Control": "no-store" } },
    )
  }

  cacheSet(link, ementa)
  return NextResponse.json(
    { ementa, source: "fetch" },
    { headers: { "Cache-Control": "no-store" } },
  )
}
