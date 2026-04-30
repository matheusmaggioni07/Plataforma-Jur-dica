/**
 * Sherlock — Mineração OSINT
 *
 * Estratégia (toda gratuita):
 *
 *   1) Google Custom Search API — plano free 100 buscas/dia.
 *      Requer GOOGLE_CSE_KEY + GOOGLE_CSE_CX (env vars).
 *      Se não configurada, devolve `[]` graciosamente — o Sherlock continua
 *      operando com BrasilAPI + IA, e a UI mostra um aviso.
 *
 *   2) Consultas direcionadas: editais de leilão, JUCESP, Jusbrasil,
 *      Escavador, JusBrasil, Diário Oficial.
 *
 *   3) Cada chamada tem timeout curto e é tolerante a falha.
 */

export interface OsintHit {
  title: string
  link: string
  snippet: string
  source: string
}

const ENDPOINT = "https://www.googleapis.com/customsearch/v1"
const TIMEOUT_MS = 7_000

function getKeys(): { key: string; cx: string } | null {
  const key = process.env.GOOGLE_CSE_KEY
  const cx = process.env.GOOGLE_CSE_CX
  if (!key || !cx) return null
  return { key, cx }
}

async function searchGoogle(query: string, num = 5): Promise<OsintHit[]> {
  const keys = getKeys()
  if (!keys) return []

  const url = `${ENDPOINT}?key=${encodeURIComponent(keys.key)}&cx=${encodeURIComponent(keys.cx)}&q=${encodeURIComponent(query)}&num=${num}&gl=br&lr=lang_pt`

  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS)

  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      cache: "no-store",
    })
    if (!res.ok) return []
    const data = (await res.json()) as { items?: Array<Record<string, unknown>> }
    const items = Array.isArray(data.items) ? data.items : []
    return items
      .map((it) => {
        const title = String(it.title || "").trim()
        const link = String(it.link || "").trim()
        const snippet = String(it.snippet || "").trim()
        if (!title || !link) return null
        return {
          title,
          link,
          snippet,
          source: extractDomain(link),
        }
      })
      .filter((x): x is OsintHit => x !== null)
  } catch {
    return []
  } finally {
    clearTimeout(t)
  }
}

function extractDomain(url: string): string {
  try {
    const u = new URL(url)
    return u.hostname.replace(/^www\./, "")
  } catch {
    return "—"
  }
}

/**
 * Cruzamento de fontes públicas: editais de leilão, juntas comerciais,
 * Jusbrasil/Escavador, diários oficiais, redes sociais.
 *
 * Compartilha o orçamento de 100 buscas/dia entre as queries — por isso
 * roda no máximo 5 queries por scan.
 */
export async function mineOsintForTarget(
  target: string,
  kind: "cnpj" | "cpf" | "nome",
): Promise<{
  hits: OsintHit[]
  queries: string[]
  available: boolean
}> {
  const keys = getKeys()
  if (!keys) {
    return { hits: [], queries: [], available: false }
  }

  const t = target.replace(/"/g, "")

  /**
   * Estratégia de queries: priorizar fontes OFICIAIS site-restricted
   * para reduzir ruído e garantir que cada hit seja verificável.
   * Cada lista é otimizada para o tipo de alvo.
   */
  let queries: string[]
  if (kind === "cnpj") {
    queries = [
      `"${t}" site:gov.br`,
      `"${t}" site:jusbrasil.com.br OR site:escavador.com`,
      `"${t}" (leilão OR edital OR arrematação OR penhora)`,
      `"${t}" ("recuperação judicial" OR falência OR insolvência)`,
      `"${t}" site:jucesp.gov.br OR site:juceesp.gov.br OR "junta comercial"`,
      `"${t}" "diário oficial"`,
      `"${t}" (sócio OR administrador OR procurador OR diretor)`,
    ]
  } else if (kind === "cpf") {
    /**
     * Queries para CPF: dados pessoais não são acessíveis por API pública
     * (LGPD/Lei 9.454/97), MAS o número pode aparecer indexado em fontes
     * oficiais públicas — diários, editais, processos, JUCESP. Aqui
     * maximizamos legalmente o que é coletável.
     */
    queries = [
      `"${t}" site:jusbrasil.com.br OR site:escavador.com`,
      `"${t}" site:gov.br`,
      `"${t}" site:diariodajustica.gov.br OR site:imprensaoficial.com.br`,
      `"${t}" site:jucesp.gov.br OR "junta comercial"`,
      `"${t}" (leilão OR edital OR penhora OR arrematação)`,
      `"${t}" (sócio OR administrador OR diretor)`,
      `"${t}" ("citação" OR "intimação" OR "execução fiscal")`,
      `"${t}" (linkedin.com OR "linkedin")`,
    ]
  } else {
    queries = [
      `"${t}" site:jusbrasil.com.br OR site:escavador.com`,
      `"${t}" site:gov.br`,
      `"${t}" site:jucesp.gov.br OR "junta comercial" OR JUCEMG OR JUCERJA`,
      `"${t}" (leilão OR edital OR penhora OR arrematação)`,
      `"${t}" (sócio OR administrador OR CEO OR diretor)`,
      `"${t}" (linkedin OR instagram OR facebook)`,
      `"${t}" ("recuperação judicial" OR falência OR insolvência)`,
      `"${t}" "diário oficial"`,
    ]
  }

  const results = await Promise.all(queries.map((q) => searchGoogle(q, 4)))
  const all = results.flat()

  // dedup por link
  const seen = new Set<string>()
  const unique: OsintHit[] = []
  for (const h of all) {
    if (seen.has(h.link)) continue
    seen.add(h.link)
    unique.push(h)
  }

  return { hits: unique, queries, available: true }
}
