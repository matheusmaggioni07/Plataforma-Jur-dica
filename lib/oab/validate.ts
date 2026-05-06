import "server-only"

/**
 * Specter · Validação da OAB
 * ----------------------------------------------------------------
 * O cadastro só aceita OAB registrada no Brasil. A fonte autoritativa
 * é o CNA — Cadastro Nacional dos Advogados (cna.oab.org.br),
 * mantido pelo Conselho Federal da OAB.
 *
 * Estratégia em duas camadas:
 *
 *   1. Validação estrutural rigorosa (UF válida do Brasil + número
 *      1-7 dígitos não-trivial). Bloqueia "000000", "111111", etc.
 *
 *   2. Verificação online no CNA, via POST em /Home/Search. Se o
 *      advogado existir, conseguimos parsear o nome e validar que
 *      a UF da inscrição confere com a informada.
 *
 * Comportamento:
 *   - Estrutural inválido          → bloqueia signup com erro claro.
 *   - CNA confirmou existência     → verified=true, name retornado.
 *   - CNA respondeu "não encontrado" com confiança → bloqueia.
 *   - CNA indisponível / timeout   → permite o cadastro com
 *     verified=false. O perfil fica pendente de verificação manual.
 *     Esse fallback é necessário porque o CNA é instável (captcha,
 *     downtime, mudança de schema) e a alternativa seria impedir
 *     advogados reais de criar conta quando a OAB cai.
 *
 * Toda a lógica está em server-only — esse módulo nunca pode ser
 * importado do client.
 */

const UFS = new Set([
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA",
  "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN",
  "RO", "RR", "RS", "SC", "SE", "SP", "TO",
])

export function isValidUF(uf: string): boolean {
  return UFS.has(uf.toUpperCase())
}

/**
 * Aceita 1-7 dígitos. Rejeita números obviamente inválidos
 * (todos os dígitos iguais — 000000, 111111, 9999999).
 *
 * O CNA aceita inscrições antigas com poucos dígitos (advogados
 * registrados nos anos 60/70 podem ter números curtos), por isso
 * o limite inferior é 1, não 4.
 */
export function isValidOABNumber(num: string): boolean {
  if (!/^[0-9]{1,7}$/.test(num)) return false
  if (/^(\d)\1+$/.test(num)) return false // 000000, 1111111, etc.
  return true
}

export type OABValidation =
  | {
      ok: true
      verified: boolean
      name?: string
      ufNormalized: string
      numberNormalized: string
    }
  | {
      ok: false
      reason: string
    }

/**
 * Tenta validar a OAB no CNA.
 *
 * @returns ok=true se for aceitável (mesmo que apenas estrutural).
 *          ok=false se for inválida estruturalmente OU se o CNA
 *          confirmou que a inscrição não existe.
 */
export async function validateOAB(input: {
  uf: string
  number: string
}): Promise<OABValidation> {
  const uf = input.uf.trim().toUpperCase()
  const number = input.number.trim().replace(/^0+/, "") // remove zeros à esquerda

  // -------- 1. Validação estrutural --------
  if (!isValidUF(uf)) {
    return {
      ok: false,
      reason: "UF inválida. Selecione uma seccional do Brasil.",
    }
  }
  if (!isValidOABNumber(number)) {
    return {
      ok: false,
      reason:
        "Número da OAB inválido. Informe apenas dígitos (sem pontos ou traços).",
    }
  }

  // -------- 2. Verificação online no CNA --------
  const online = await queryCNA({ uf, number })

  if (online.status === "found") {
    // O CNA pode devolver advogados de outra UF se a inscrição
    // foi transferida — confiamos no que ele retornou.
    return {
      ok: true,
      verified: true,
      name: online.name,
      ufNormalized: online.uf || uf,
      numberNormalized: number,
    }
  }

  if (online.status === "not_found") {
    return {
      ok: false,
      reason:
        "Não encontramos essa inscrição no Cadastro Nacional dos Advogados (OAB). Confira UF e número.",
    }
  }

  // status === "unavailable" — CNA fora do ar, captcha ou bloqueio.
  // Permitimos o cadastro como NÃO verificado para não bloquear
  // advogados reais quando a infraestrutura da OAB falha.
  console.log(
    `[v0] oab: CNA indisponível (${online.detail ?? "unknown"}), ` +
      `permitindo cadastro como verified=false para ${uf}-${number}`,
  )
  return {
    ok: true,
    verified: false,
    ufNormalized: uf,
    numberNormalized: number,
  }
}

/* -------------------------------------------------------------- */
/*  CNA — cliente HTTP                                             */
/* -------------------------------------------------------------- */

type CNAResult =
  | { status: "found"; name: string; uf?: string }
  | { status: "not_found" }
  | { status: "unavailable"; detail?: string }

const CNA_URL = "https://cna.oab.org.br/Home/Search"
const CNA_TIMEOUT_MS = 6_000

/**
 * Faz POST no endpoint /Home/Search do CNA com os campos do form
 * oficial (capturados via DevTools no fluxo público). A resposta
 * é JSON desde a última atualização do CNA — contém um array
 * `Data` com cada match.
 */
async function queryCNA(input: {
  uf: string
  number: string
}): Promise<CNAResult> {
  const body = new URLSearchParams({
    IsMobile: "false",
    NomeAdvo: "",
    Insc: input.number,
    Subs: "",
    Uf: input.uf,
    TipoInsc: "", // vazio = qualquer tipo (Advogado, Estagiário, Suplementar)
  })

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), CNA_TIMEOUT_MS)

  let res: Response
  try {
    res = await fetch(CNA_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
        Accept: "application/json, text/javascript, */*; q=0.01",
        "X-Requested-With": "XMLHttpRequest",
        // User-Agent realista. O CNA bloqueia user-agents vazios.
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
        Referer: "https://cna.oab.org.br/",
        Origin: "https://cna.oab.org.br",
      },
      body: body.toString(),
      signal: controller.signal,
      // O CNA usa Cloudflare; sem cache do Next.
      cache: "no-store",
    })
  } catch (err) {
    return {
      status: "unavailable",
      detail: err instanceof Error ? err.name : "fetch_error",
    }
  } finally {
    clearTimeout(timer)
  }

  if (!res.ok) {
    return { status: "unavailable", detail: `http_${res.status}` }
  }

  // O CNA pode devolver JSON OU HTML. Lemos como texto e tentamos
  // interpretar como JSON; se falhar, fazemos parse mínimo de HTML.
  const raw = await res.text()

  // -------- Tentativa JSON --------
  try {
    const parsed = JSON.parse(raw) as {
      Data?: Array<{
        Nome?: string
        Inscricao?: string
        UF?: string
        Tipo?: string
        Status?: string
      }>
    }
    if (parsed && Array.isArray(parsed.Data)) {
      const match = parsed.Data.find(
        (d) =>
          (d.Inscricao ?? "").replace(/\D/g, "") === input.number &&
          (d.UF ?? "").toUpperCase() === input.uf,
      )
      if (match) {
        return {
          status: "found",
          name: (match.Nome ?? "").trim(),
          uf: match.UF?.toUpperCase(),
        }
      }
      // Resposta válida sem matches → CNA confirma "não existe".
      if (parsed.Data.length === 0) {
        return { status: "not_found" }
      }
      // Veio gente, mas nenhum bateu UF/número → consideramos não-encontrado.
      return { status: "not_found" }
    }
  } catch {
    // não era JSON; segue p/ fallback HTML.
  }

  // -------- Fallback HTML --------
  // A interface antiga retorna HTML com "Nenhum resultado" ou cards
  // com data-name/data-insc. Procuramos qualquer evidência.
  const lower = raw.toLowerCase()
  if (
    lower.includes("nenhum resultado") ||
    lower.includes("não foi encontrado") ||
    lower.includes("nao foi encontrado")
  ) {
    return { status: "not_found" }
  }
  if (lower.includes("captcha") || lower.includes("recaptcha")) {
    return { status: "unavailable", detail: "captcha" }
  }
  // Se aparecer a inscrição literal no HTML, considera encontrado.
  if (raw.includes(input.number) && raw.toUpperCase().includes(input.uf)) {
    return { status: "found", name: "" }
  }
  return { status: "unavailable", detail: "unknown_format" }
}
