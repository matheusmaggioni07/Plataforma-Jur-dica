/**
 * Sherlock — BrasilAPI wrapper
 *
 * BrasilAPI é uma API pública gratuita (sem chave de autenticação) que
 * agrega dados de fontes oficiais brasileiras. Usamos para:
 *   - CNPJ + Quadro Societário (QSA)
 *   - Capital Social
 *   - Situação cadastral
 *   - CEP (para enriquecer endereços)
 *
 * Fallback: ReceitaWS (também sem chave) caso BrasilAPI esteja fora.
 *
 * Toda função é tolerante a falha — devolve `null` em vez de explodir,
 * pra que a UI do Sherlock consiga renderizar um relatório parcial.
 */

export interface SherlockSocio {
  nome: string
  qualificacao: string
  cpf_cnpj: string | null
  faixa_etaria: string | null
  data_entrada: string | null
}

export interface SherlockCnpjData {
  cnpj: string
  razao_social: string
  nome_fantasia: string | null
  situacao: string | null
  motivo_situacao: string | null
  data_situacao: string | null
  data_abertura: string | null
  porte: string | null
  natureza_juridica: string | null
  capital_social: number | null
  endereco: {
    logradouro: string | null
    numero: string | null
    complemento: string | null
    bairro: string | null
    municipio: string | null
    uf: string | null
    cep: string | null
  }
  email: string | null
  telefone: string | null
  cnae_principal: { codigo: string | null; descricao: string | null }
  cnaes_secundarios: Array<{ codigo: string; descricao: string }>
  qsa: SherlockSocio[]
  fonte: "brasilapi" | "receitaws" | "indisponivel"
}

const BRASILAPI_BASE = "https://brasilapi.com.br/api/cnpj/v1"
const RECEITAWS_BASE = "https://receitaws.com.br/v1/cnpj"
const FETCH_TIMEOUT_MS = 9_000

const onlyDigits = (s: string) => (s || "").replace(/\D+/g, "")

export function isCnpj(input: string): boolean {
  return onlyDigits(input).length === 14
}

export function isCpf(input: string): boolean {
  return onlyDigits(input).length === 11
}

export function maskCnpj(d: string): string {
  const x = onlyDigits(d).padStart(14, "0").slice(-14)
  return `${x.slice(0, 2)}.${x.slice(2, 5)}.${x.slice(5, 8)}/${x.slice(8, 12)}-${x.slice(12)}`
}

export function maskCpf(d: string): string {
  const x = onlyDigits(d).padStart(11, "0").slice(-11)
  return `${x.slice(0, 3)}.${x.slice(3, 6)}.${x.slice(6, 9)}-${x.slice(9)}`
}

/* ------------------------------------------------------------------ */
/*  Validação matemática de CPF (algoritmo oficial Receita Federal)    */
/* ------------------------------------------------------------------ */

/**
 * Valida CPF pelos dois dígitos verificadores (algoritmo módulo 11).
 * Espelha a regra oficial da Receita Federal — um CPF que falha aqui
 * NÃO existe na base, é matematicamente impossível de ter sido emitido.
 *
 * Rejeita também os CPFs "espelhados" (todos dígitos iguais), que são
 * sintáticamente válidos mas convencionalmente rejeitados em sistemas
 * brasileiros porque nunca foram emitidos para pessoas físicas reais.
 */
export function isValidCpf(raw: string): boolean {
  const d = onlyDigits(raw)
  if (d.length !== 11) return false
  if (/^(\d)\1+$/.test(d)) return false // 000.000.000-00, 111.111.111-11, etc.

  const calc = (slice: string, factor: number): number => {
    let sum = 0
    for (const ch of slice) {
      sum += Number(ch) * factor--
    }
    const mod = sum % 11
    return mod < 2 ? 0 : 11 - mod
  }

  const dv1 = calc(d.slice(0, 9), 10)
  if (dv1 !== Number(d[9])) return false
  const dv2 = calc(d.slice(0, 10), 11)
  return dv2 === Number(d[10])
}

/**
 * Mapeia o 9º dígito do CPF (antes dos verificadores) à região fiscal
 * de emissão original, conforme tabela pública da Receita Federal.
 * Não revela nada sensível — é metainformação aberta.
 */
const REGIAO_FISCAL_CPF: Record<string, string> = {
  "0": "RS",
  "1": "DF · GO · MS · MT · TO",
  "2": "AC · AM · AP · PA · RO · RR",
  "3": "CE · MA · PI",
  "4": "AL · PB · PE · RN",
  "5": "BA · SE",
  "6": "MG",
  "7": "ES · RJ",
  "8": "SP",
  "9": "PR · SC",
}

export function regiaoFiscalDoCpf(raw: string): string | null {
  const d = onlyDigits(raw)
  if (d.length !== 11) return null
  return REGIAO_FISCAL_CPF[d[8]] ?? null
}

/**
 * Estrutura pública e LEGAL que conseguimos derivar de um CPF sem
 * violar a Lei 9.454/97 e a LGPD. Não há campo `nome`, `endereco` ou
 * `data_nascimento` — esses dependem de convênio formal com o SERPRO
 * (consulta CPF cadastral) ou com bureaus de crédito (Serasa/Boa Vista),
 * que são serviços pagos e contratuais, não APIs públicas.
 */
export interface SherlockCpfData {
  cpf: string
  valido: boolean
  regiao_fiscal: string | null
  aviso_legal: string
}

export function analisarCpf(raw: string): SherlockCpfData {
  const valido = isValidCpf(raw)
  return {
    cpf: maskCpf(raw),
    valido,
    regiao_fiscal: valido ? regiaoFiscalDoCpf(raw) : null,
    aviso_legal:
      "Por força da Lei 9.454/97 e da LGPD, dados pessoais vinculados a CPF (nome, endereço, situação cadastral, data de nascimento) só podem ser consultados mediante convênio formal com a Receita Federal/SERPRO ou com bureaus de crédito. O Sherlock executa apenas operações públicas e legais: validação matemática do CPF, inferência da região fiscal de origem e cruzamento OSINT em fontes abertas (diários oficiais, processos públicos, redes profissionais). Para vincular um CPF a um nome ou endereço com fé pública, requeira ofício judicial à Receita Federal nos autos.",
  }
}

async function fetchWithTimeout(url: string, ms = FETCH_TIMEOUT_MS): Promise<Response | null> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), ms)
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { Accept: "application/json", "User-Agent": "Specter-Sherlock/1.0" },
      cache: "no-store",
    })
    return res
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/** Tenta a BrasilAPI primeiro, depois ReceitaWS. Devolve null se ambas falharem. */
export async function lookupCnpj(rawCnpj: string): Promise<SherlockCnpjData | null> {
  const cnpj = onlyDigits(rawCnpj)
  if (cnpj.length !== 14) return null

  // 1) BrasilAPI
  const ba = await fetchWithTimeout(`${BRASILAPI_BASE}/${cnpj}`)
  if (ba && ba.ok) {
    try {
      const j = (await ba.json()) as Record<string, unknown>
      return mapBrasilApi(j, cnpj)
    } catch {
      // continua para fallback
    }
  }

  // 2) ReceitaWS (fallback)
  const rw = await fetchWithTimeout(`${RECEITAWS_BASE}/${cnpj}`)
  if (rw && rw.ok) {
    try {
      const j = (await rw.json()) as Record<string, unknown>
      if ((j.status as string) !== "ERROR") {
        return mapReceitaWs(j, cnpj)
      }
    } catch {
      // ignore
    }
  }

  return null
}

function asString(v: unknown): string | null {
  if (typeof v === "string" && v.trim()) return v.trim()
  if (typeof v === "number") return String(v)
  return null
}

function asNumber(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v
  if (typeof v === "string") {
    const n = Number(v.replace(/[^\d.-]/g, ""))
    return Number.isFinite(n) ? n : null
  }
  return null
}

function mapBrasilApi(d: Record<string, unknown>, cnpj: string): SherlockCnpjData {
  const qsa = Array.isArray(d.qsa) ? (d.qsa as Array<Record<string, unknown>>) : []
  const cnaes = Array.isArray(d.cnaes_secundarios)
    ? (d.cnaes_secundarios as Array<Record<string, unknown>>)
    : []

  return {
    cnpj: maskCnpj(cnpj),
    razao_social: asString(d.razao_social) || asString(d.nome_empresarial) || "—",
    nome_fantasia: asString(d.nome_fantasia),
    situacao: asString(d.descricao_situacao_cadastral) || asString(d.situacao_cadastral),
    motivo_situacao: asString(d.descricao_motivo_situacao_cadastral),
    data_situacao: asString(d.data_situacao_cadastral),
    data_abertura: asString(d.data_inicio_atividade) || asString(d.data_abertura),
    porte: asString(d.porte) || asString(d.descricao_porte),
    natureza_juridica: asString(d.descricao_natureza_juridica) || asString(d.natureza_juridica),
    capital_social: asNumber(d.capital_social),
    endereco: {
      logradouro: asString(d.logradouro) || asString(d.descricao_tipo_de_logradouro),
      numero: asString(d.numero),
      complemento: asString(d.complemento),
      bairro: asString(d.bairro),
      municipio: asString(d.municipio),
      uf: asString(d.uf),
      cep: asString(d.cep),
    },
    email: asString(d.email),
    telefone: asString(d.ddd_telefone_1) || asString(d.telefone),
    cnae_principal: {
      codigo: asString(d.cnae_fiscal),
      descricao: asString(d.cnae_fiscal_descricao),
    },
    cnaes_secundarios: cnaes.map((c) => ({
      codigo: asString(c.codigo) || "",
      descricao: asString(c.descricao) || "",
    })),
    qsa: qsa.map((s) => ({
      nome: asString(s.nome_socio) || asString(s.nome) || "—",
      qualificacao:
        asString(s.qualificacao_socio) ||
        asString(s.codigo_qualificacao_socio) ||
        "—",
      cpf_cnpj: asString(s.cnpj_cpf_do_socio) || asString(s.cpf_cnpj_socio),
      faixa_etaria: asString(s.faixa_etaria),
      data_entrada: asString(s.data_entrada_sociedade),
    })),
    fonte: "brasilapi",
  }
}

function mapReceitaWs(d: Record<string, unknown>, cnpj: string): SherlockCnpjData {
  const qsa = Array.isArray(d.qsa) ? (d.qsa as Array<Record<string, unknown>>) : []
  const atividades = Array.isArray(d.atividades_secundarias)
    ? (d.atividades_secundarias as Array<Record<string, unknown>>)
    : []
  const principal = Array.isArray(d.atividade_principal)
    ? ((d.atividade_principal as Array<Record<string, unknown>>)[0] ?? {})
    : ({} as Record<string, unknown>)

  return {
    cnpj: maskCnpj(cnpj),
    razao_social: asString(d.nome) || "—",
    nome_fantasia: asString(d.fantasia),
    situacao: asString(d.situacao),
    motivo_situacao: asString(d.motivo_situacao),
    data_situacao: asString(d.data_situacao),
    data_abertura: asString(d.abertura),
    porte: asString(d.porte),
    natureza_juridica: asString(d.natureza_juridica),
    capital_social: asNumber(d.capital_social),
    endereco: {
      logradouro: asString(d.logradouro),
      numero: asString(d.numero),
      complemento: asString(d.complemento),
      bairro: asString(d.bairro),
      municipio: asString(d.municipio),
      uf: asString(d.uf),
      cep: asString(d.cep),
    },
    email: asString(d.email),
    telefone: asString(d.telefone),
    cnae_principal: {
      codigo: asString(principal.code),
      descricao: asString(principal.text),
    },
    cnaes_secundarios: atividades.map((a) => ({
      codigo: asString(a.code) || "",
      descricao: asString(a.text) || "",
    })),
    qsa: qsa.map((s) => ({
      nome: asString(s.nome) || "—",
      qualificacao: asString(s.qual) || "—",
      cpf_cnpj: null,
      faixa_etaria: null,
      data_entrada: null,
    })),
    fonte: "receitaws",
  }
}

/* ------------------------------------------------------------------ */
/*  Análise heurística do QSA: detecta padrões de "laranja"            */
/* ------------------------------------------------------------------ */

export interface QsaInsight {
  total_socios: number
  pessoas_fisicas: number
  pessoas_juridicas: number
  alertas: string[]
}

export function analyzeQsa(qsa: SherlockSocio[]): QsaInsight {
  const total = qsa.length
  let pf = 0
  let pj = 0
  const alertas: string[] = []

  // sobrenomes para flag de parentesco simples
  const sobrenomes = new Map<string, number>()

  for (const s of qsa) {
    const cpfCnpj = onlyDigits(s.cpf_cnpj || "")
    if (cpfCnpj.length === 11) pf++
    else if (cpfCnpj.length === 14) pj++

    const partes = (s.nome || "").trim().split(/\s+/)
    if (partes.length >= 2) {
      const ultimo = partes[partes.length - 1]?.toUpperCase()
      if (ultimo && ultimo.length > 2) {
        sobrenomes.set(ultimo, (sobrenomes.get(ultimo) || 0) + 1)
      }
    }

    if (s.faixa_etaria === "0 a 12 anos" || s.faixa_etaria === "13 a 20 anos") {
      alertas.push(
        `Sócio menor/jovem detectado (${s.faixa_etaria}): ${s.nome}. Indício clássico de uso de "laranja" familiar.`,
      )
    }
  }

  for (const [sobrenome, count] of sobrenomes) {
    if (count >= 2) {
      alertas.push(
        `Repetição do sobrenome "${sobrenome}" em ${count} sócios — possível grupo familiar / parentesco de 1º grau.`,
      )
    }
  }

  if (total === 1) {
    alertas.push(
      "Empresa unipessoal — concentração total de risco no único sócio. Verifique blindagem patrimonial.",
    )
  }

  return { total_socios: total, pessoas_fisicas: pf, pessoas_juridicas: pj, alertas }
}
