/**
 * Fonte SearXNG — meta-busca via instâncias públicas rotativas.
 *
 * SearXNG é um meta-buscador open source (fork do searx) que agrega
 * Google, Bing, Brave, DuckDuckGo, Yandex, Qwant e outros. Existem
 * dezenas de instâncias públicas com endpoint HTML estável.
 *
 * Estratégia: rotação automática — tentamos N instâncias na ordem,
 * usando a primeira que responder OK. Se uma cair (domínio fora do ar,
 * captcha, rate-limit), avançamos pra próxima sem propagar erro.
 *
 * Por que HTML e não JSON? A maioria das instâncias públicas desabilita
 * `format=json` para evitar abuso. O HTML é universalmente disponível.
 *
 * Por que não Bing/DDG diretos? Esses motores bloqueiam IPs de cloud
 * (Vercel, AWS, GCP) com captcha/429 quase sempre. SearXNG age como
 * proxy entre nós e o motor real.
 */

const TIMEOUT_MS = 7000

export interface SearxHit {
  title: string
  snippet: string
  link: string
  engine: string | null
}

/**
 * Lista curada de instâncias SearXNG públicas. Ordem ≈ confiabilidade
 * histórica (uptime + suporte a HTML scraping). Atualizada da
 * `searx.space` em 2026.
 */
const INSTANCES: string[] = [
  "https://searx.be",
  "https://searx.tiekoetter.com",
  "https://search.disroot.org",
  "https://searx.work",
  "https://search.inetol.net",
  "https://priv.au",
  "https://baresearch.org",
  "https://search.rhscz.eu",
  "https://opnxng.com",
]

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
    .replace(/&acirc;/g, "â")
    .replace(/&ecirc;/g, "ê")
    .replace(/&ocirc;/g, "ô")
    .replace(/&Aacute;/g, "Á")
    .replace(/&Eacute;/g, "É")
    .replace(/&Iacute;/g, "Í")
    .replace(/&Oacute;/g, "Ó")
    .replace(/&Atilde;/g, "Ã")
    .replace(/&Ccedil;/g, "Ç")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n, 10)))
}

function stripTags(s: string): string {
  return s.replace(/<[^>]*>/g, "")
}

async function fetchInstance(
  base: string,
  query: string,
): Promise<SearxHit[] | null> {
  const url = `${base}/search?q=${encodeURIComponent(query)}&language=pt-BR&safesearch=0`

  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)

  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      cache: "no-store",
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
      },
    })

    if (!res.ok) {
      console.log(`[v0] SearXNG ${base} status:`, res.status)
      return null
    }

    const html = await res.text()
    if (html.length < 500 || /captcha/i.test(html.slice(0, 4000))) {
      console.log(`[v0] SearXNG ${base} bloqueado/captcha`)
      return null
    }

    // SearXNG renderiza cada resultado em <article class="result"> com:
    //   <a class="url_header" href="REAL_URL">...
    //   <h3><a href="REAL_URL">Título</a></h3>
    //   <p class="content">Snippet</p>
    //   <div class="engines">Engine</div>
    const hits: SearxHit[] = []
    const articleRe =
      /<article[^>]*class="[^"]*result[^"]*"[^>]*>([\s\S]*?)<\/article>/g
    let m: RegExpExecArray | null
    while ((m = articleRe.exec(html)) !== null && hits.length < 30) {
      const block = m[1]

      const linkMatch =
        block.match(
          /<a[^>]*class="[^"]*url_header[^"]*"[^>]*href="([^"]+)"/,
        ) ??
        block.match(/<h3[^>]*>\s*<a[^>]*href="([^"]+)"/) ??
        block.match(/<a[^>]*href="(https?:\/\/[^"]+)"[^>]*>/)
      const link = linkMatch ? decodeHtml(linkMatch[1]) : null
      if (!link || !/^https?:\/\//.test(link)) continue

      const titleMatch =
        block.match(/<h3[^>]*>([\s\S]*?)<\/h3>/) ??
        block.match(/<a[^>]*class="[^"]*url_header[^"]*"[^>]*>([\s\S]*?)<\/a>/)
      const title = titleMatch
        ? decodeHtml(stripTags(titleMatch[1])).replace(/\s+/g, " ").trim()
        : ""

      const snippetMatch =
        block.match(/<p[^>]*class="[^"]*content[^"]*"[^>]*>([\s\S]*?)<\/p>/) ??
        block.match(/<p[^>]*>([\s\S]*?)<\/p>/)
      const snippet = snippetMatch
        ? decodeHtml(stripTags(snippetMatch[1])).replace(/\s+/g, " ").trim()
        : ""

      const engineMatch = block.match(
        /<div[^>]*class="[^"]*engines[^"]*"[^>]*>([\s\S]*?)<\/div>/,
      )
      const engine = engineMatch
        ? decodeHtml(stripTags(engineMatch[1])).replace(/\s+/g, " ").trim()
        : null

      if (title.length < 4 && snippet.length < 20) continue

      hits.push({ title: title || link, snippet, link, engine })
    }

    if (hits.length === 0) {
      console.log(`[v0] SearXNG ${base} sem hits parseados`)
      return null
    }

    console.log(`[v0] SearXNG ${base} hits:`, hits.length)
    return hits
  } catch (err) {
    console.log(
      `[v0] SearXNG ${base} erro:`,
      err instanceof Error ? err.message : String(err),
    )
    return null
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Busca via SearXNG com rotação automática de instâncias.
 *
 * Tenta cada instância em paralelo (não sequencial — paralelo é mais
 * rápido), usa a PRIMEIRA que retornar hits válidos. Se nenhuma
 * responder, devolve [].
 */
export async function searchSearx(
  query: string,
  max = 10,
): Promise<SearxHit[]> {
  const cleanQuery = query.trim().slice(0, 220)
  if (!cleanQuery) return []

  // Embaralha a ordem para distribuir carga entre instâncias e
  // diversificar resultados ao longo do tempo.
  const shuffled = [...INSTANCES].sort(() => Math.random() - 0.5)

  // Tenta as 4 primeiras em paralelo (race) — economiza tempo total.
  const candidates = shuffled.slice(0, 4)

  const results = await Promise.allSettled(
    candidates.map((base) => fetchInstance(base, cleanQuery)),
  )

  for (const r of results) {
    if (r.status === "fulfilled" && r.value && r.value.length > 0) {
      return r.value.slice(0, max)
    }
  }

  // Se as 4 primeiras falharam, tenta as próximas 3 sequencialmente
  // (com timeout total ainda baixo).
  for (const base of shuffled.slice(4, 7)) {
    const r = await fetchInstance(base, cleanQuery)
    if (r && r.length > 0) return r.slice(0, max)
  }

  return []
}
