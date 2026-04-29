/**
 * Lattes (CNPq) — Busca textual pública na Plataforma Lattes.
 *
 *  Fonte oficial e gratuita do CNPq. A "Busca Textual" é a interface
 *  pública que permite localizar pesquisadores e currículos por nome,
 *  sem login. A página retorna HTML com lista de currículos, cada um
 *  identificado por um ID que permite montar o link público
 *  (`https://buscatextual.cnpq.br/buscatextual/visualizacv.do?id=XXX`).
 *
 *  Endpoint: https://buscatextual.cnpq.br/buscatextual/busca.do
 *
 *  Cooldown defensivo: 60s em 403/429/503.
 */

const QUERY_TIMEOUT_MS = 10_000
const COOLDOWN_MS = 60_000

let cooldownUntil = 0
function isOnCooldown(): boolean {
  return Date.now() < cooldownUntil
}
function markCooldown() {
  cooldownUntil = Date.now() + COOLDOWN_MS
}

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
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
      },
    })
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

export interface LattesHit {
  title: string
  link: string
  snippet: string
  source: string
}

export type LattesStatus =
  | { ok: true; hits: LattesHit[] }
  | { ok: false; reason: "rate_limited" | "error" | "cooldown" }

/**
 * Busca pesquisadores na Plataforma Lattes pelo nome. Devolve até `max`
 * currículos com link direto para a visualização pública.
 *
 * O endpoint `busca.do` aceita parâmetros via query-string:
 *   metodo=buscar
 *   textoBusca={nome}
 *   buscarDoutores=true
 *   buscarDemais=true
 *   quantidade=10
 *   paginaAtual=1
 *
 * O HTML retornado contém chamadas JS no formato
 *   abreDetalhe('K1234567','NOME DO PESQUISADOR', ...)
 * de onde extraímos ID + nome para montar links públicos.
 */
export async function searchLattes(
  query: string,
  max = 6,
): Promise<LattesStatus> {
  if (isOnCooldown()) return { ok: false, reason: "cooldown" }

  const params = new URLSearchParams({
    metodo: "buscar",
    textoBusca: query,
    buscarDoutores: "true",
    buscarDemais: "true",
    quantidade: String(max),
    paginaAtual: "1",
  })

  const url = `https://buscatextual.cnpq.br/buscatextual/busca.do?${params.toString()}`
  const res = await fetchWithTimeout(url)
  if (!res) return { ok: false, reason: "error" }
  if (res.status === 403 || res.status === 429 || res.status === 503) {
    markCooldown()
    return { ok: false, reason: "rate_limited" }
  }
  if (!res.ok) return { ok: false, reason: "error" }

  let html = ""
  try {
    html = await res.text()
  } catch {
    return { ok: false, reason: "error" }
  }

  // Padrão típico no HTML do Lattes:
  //   <a href="javascript:abreDetalhe('K1234567','NOME', ..., ...)"
  //      ...>NOME COMPLETO</a>
  const detRegex =
    /abreDetalhe\(\s*'([A-Z0-9]+)'\s*,\s*'([^']+)'/g

  const out: LattesHit[] = []
  const seen = new Set<string>()
  let m: RegExpExecArray | null

  while ((m = detRegex.exec(html)) !== null && out.length < max) {
    const id = m[1]
    const name = decodeHtml(stripTags(m[2])).replace(/\s+/g, " ").trim()
    if (!id || !name || seen.has(id)) continue
    seen.add(id)

    out.push({
      title: `Currículo Lattes — ${name}`,
      link: `https://buscatextual.cnpq.br/buscatextual/visualizacv.do?id=${id}`,
      snippet:
        "Currículo público registrado na Plataforma Lattes do CNPq. Pode conter formação acadêmica, atuação profissional, produção bibliográfica e participação em bancas — utilizar como sinal forte de produção intelectual e áreas de especialidade.",
      source: "lattes.cnpq.br",
    })
  }

  return { ok: true, hits: out }
}
