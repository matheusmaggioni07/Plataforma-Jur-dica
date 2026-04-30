/**
 * Catálogo oficial de tribunais brasileiros para o Ross.
 *
 *  Cada tribunal tem:
 *   - `code`     → sigla canônica (ex.: "TJSP", "TRF3", "TST")
 *   - `label`    → rótulo de UI ("Tribunal de Justiça de São Paulo")
 *   - `group`    → grupo institucional (Superiores, Federais, etc.)
 *   - `datajud`  → alias da API pública DataJud do CNJ (quando existe)
 *   - `domain`   → domínio oficial para `site:` em buscas DDG/Google
 *
 *  As buscas de jurisprudência feitas em /api/ross/jurisprudence usam
 *  esses metadados para:
 *   1) decidir aliases DataJud a consultar;
 *   2) montar `site:tjsp.jus.br <termos>` em fallbacks de scraping.
 */

export type TribunalGroup =
  | "Superiores"
  | "Justiça Federal"
  | "Justiça Estadual"
  | "Justiça do Trabalho"
  | "Justiça Eleitoral"
  | "Justiça Militar"
  | "Tribunais de Contas"

export interface Tribunal {
  code: string
  label: string
  group: TribunalGroup
  /** Alias público da API DataJud (ex.: "api_publica_tjsp"). Null se não houver. */
  datajud: string | null
  /** Domínio oficial — usado em fallback de busca aberta. */
  domain: string | null
}

/* ============================ Cortes superiores ============================ */

const SUPERIORES: Tribunal[] = [
  {
    code: "STF",
    label: "Supremo Tribunal Federal",
    group: "Superiores",
    datajud: "api_publica_stf",
    domain: "stf.jus.br",
  },
  {
    code: "STJ",
    label: "Superior Tribunal de Justiça",
    group: "Superiores",
    datajud: "api_publica_stj",
    domain: "stj.jus.br",
  },
  {
    code: "TST",
    label: "Tribunal Superior do Trabalho",
    group: "Superiores",
    datajud: "api_publica_tst",
    domain: "tst.jus.br",
  },
  {
    code: "TSE",
    label: "Tribunal Superior Eleitoral",
    group: "Superiores",
    datajud: "api_publica_tse",
    domain: "tse.jus.br",
  },
  {
    code: "STM",
    label: "Superior Tribunal Militar",
    group: "Superiores",
    datajud: "api_publica_stm",
    domain: "stm.jus.br",
  },
]

/* ============================ Justiça Federal ============================ */

const TRFS: Tribunal[] = [
  { code: "TRF1", label: "TRF da 1ª Região (DF/AC/AP/AM/BA/GO/MA/MT/MG/PA/PI/RO/RR/TO)", group: "Justiça Federal", datajud: "api_publica_trf1", domain: "trf1.jus.br" },
  { code: "TRF2", label: "TRF da 2ª Região (RJ/ES)", group: "Justiça Federal", datajud: "api_publica_trf2", domain: "trf2.jus.br" },
  { code: "TRF3", label: "TRF da 3ª Região (SP/MS)", group: "Justiça Federal", datajud: "api_publica_trf3", domain: "trf3.jus.br" },
  { code: "TRF4", label: "TRF da 4ª Região (RS/SC/PR)", group: "Justiça Federal", datajud: "api_publica_trf4", domain: "trf4.jus.br" },
  { code: "TRF5", label: "TRF da 5ª Região (PE/AL/CE/PB/RN/SE)", group: "Justiça Federal", datajud: "api_publica_trf5", domain: "trf5.jus.br" },
  { code: "TRF6", label: "TRF da 6ª Região (MG)", group: "Justiça Federal", datajud: "api_publica_trf6", domain: "trf6.jus.br" },
  { code: "TNU", label: "Turma Nacional de Uniformização (JEFs)", group: "Justiça Federal", datajud: null, domain: "cjf.jus.br/cjf/corregedoria-da-justica-federal/turma-nacional-de-uniformizacao" },
]

/* ============================ Justiça Estadual ============================ */

const ESTADUAIS: Tribunal[] = [
  { code: "TJAC", label: "TJ Acre", group: "Justiça Estadual", datajud: "api_publica_tjac", domain: "tjac.jus.br" },
  { code: "TJAL", label: "TJ Alagoas", group: "Justiça Estadual", datajud: "api_publica_tjal", domain: "tjal.jus.br" },
  { code: "TJAM", label: "TJ Amazonas", group: "Justiça Estadual", datajud: "api_publica_tjam", domain: "tjam.jus.br" },
  { code: "TJAP", label: "TJ Amapá", group: "Justiça Estadual", datajud: "api_publica_tjap", domain: "tjap.jus.br" },
  { code: "TJBA", label: "TJ Bahia", group: "Justiça Estadual", datajud: "api_publica_tjba", domain: "tjba.jus.br" },
  { code: "TJCE", label: "TJ Ceará", group: "Justiça Estadual", datajud: "api_publica_tjce", domain: "tjce.jus.br" },
  { code: "TJDFT", label: "TJ DF e Territórios", group: "Justiça Estadual", datajud: "api_publica_tjdft", domain: "tjdft.jus.br" },
  { code: "TJES", label: "TJ Espírito Santo", group: "Justiça Estadual", datajud: "api_publica_tjes", domain: "tjes.jus.br" },
  { code: "TJGO", label: "TJ Goiás", group: "Justiça Estadual", datajud: "api_publica_tjgo", domain: "tjgo.jus.br" },
  { code: "TJMA", label: "TJ Maranhão", group: "Justiça Estadual", datajud: "api_publica_tjma", domain: "tjma.jus.br" },
  { code: "TJMG", label: "TJ Minas Gerais", group: "Justiça Estadual", datajud: "api_publica_tjmg", domain: "tjmg.jus.br" },
  { code: "TJMS", label: "TJ Mato Grosso do Sul", group: "Justiça Estadual", datajud: "api_publica_tjms", domain: "tjms.jus.br" },
  { code: "TJMT", label: "TJ Mato Grosso", group: "Justiça Estadual", datajud: "api_publica_tjmt", domain: "tjmt.jus.br" },
  { code: "TJPA", label: "TJ Pará", group: "Justiça Estadual", datajud: "api_publica_tjpa", domain: "tjpa.jus.br" },
  { code: "TJPB", label: "TJ Paraíba", group: "Justiça Estadual", datajud: "api_publica_tjpb", domain: "tjpb.jus.br" },
  { code: "TJPE", label: "TJ Pernambuco", group: "Justiça Estadual", datajud: "api_publica_tjpe", domain: "tjpe.jus.br" },
  { code: "TJPI", label: "TJ Piauí", group: "Justiça Estadual", datajud: "api_publica_tjpi", domain: "tjpi.jus.br" },
  { code: "TJPR", label: "TJ Paraná", group: "Justiça Estadual", datajud: "api_publica_tjpr", domain: "tjpr.jus.br" },
  { code: "TJRJ", label: "TJ Rio de Janeiro", group: "Justiça Estadual", datajud: "api_publica_tjrj", domain: "tjrj.jus.br" },
  { code: "TJRN", label: "TJ Rio Grande do Norte", group: "Justiça Estadual", datajud: "api_publica_tjrn", domain: "tjrn.jus.br" },
  { code: "TJRO", label: "TJ Rondônia", group: "Justiça Estadual", datajud: "api_publica_tjro", domain: "tjro.jus.br" },
  { code: "TJRR", label: "TJ Roraima", group: "Justiça Estadual", datajud: "api_publica_tjrr", domain: "tjrr.jus.br" },
  { code: "TJRS", label: "TJ Rio Grande do Sul", group: "Justiça Estadual", datajud: "api_publica_tjrs", domain: "tjrs.jus.br" },
  { code: "TJSC", label: "TJ Santa Catarina", group: "Justiça Estadual", datajud: "api_publica_tjsc", domain: "tjsc.jus.br" },
  { code: "TJSE", label: "TJ Sergipe", group: "Justiça Estadual", datajud: "api_publica_tjse", domain: "tjse.jus.br" },
  { code: "TJSP", label: "TJ São Paulo", group: "Justiça Estadual", datajud: "api_publica_tjsp", domain: "tjsp.jus.br" },
  { code: "TJTO", label: "TJ Tocantins", group: "Justiça Estadual", datajud: "api_publica_tjto", domain: "tjto.jus.br" },
]

/* ============================ Justiça do Trabalho ============================ */

const TRTS: Tribunal[] = Array.from({ length: 24 }, (_, i) => i + 1).map(
  (n) => ({
    code: `TRT${n}`,
    label: `TRT ${n}ª Região`,
    group: "Justiça do Trabalho" as TribunalGroup,
    datajud: `api_publica_trt${n}`,
    domain: `trt${n}.jus.br`,
  }),
)

/* ============================ Justiça Militar ============================ */

const MILITARES: Tribunal[] = [
  { code: "TJMMG", label: "TJM Minas Gerais", group: "Justiça Militar", datajud: "api_publica_tjmmg", domain: "tjmmg.jus.br" },
  { code: "TJMRS", label: "TJM Rio Grande do Sul", group: "Justiça Militar", datajud: "api_publica_tjmrs", domain: "tjmrs.jus.br" },
  { code: "TJMSP", label: "TJM São Paulo", group: "Justiça Militar", datajud: "api_publica_tjmsp", domain: "tjmsp.jus.br" },
]

/* ============================ Tribunais de Contas ============================ */

const CONTAS: Tribunal[] = [
  { code: "TCU", label: "Tribunal de Contas da União", group: "Tribunais de Contas", datajud: null, domain: "tcu.gov.br" },
]

/* ============================ Catálogo final ============================ */

export const TRIBUNAIS: Tribunal[] = [
  ...SUPERIORES,
  ...TRFS,
  ...ESTADUAIS,
  ...TRTS,
  ...MILITARES,
  ...CONTAS,
]

export const TRIBUNAL_GROUPS: TribunalGroup[] = [
  "Superiores",
  "Justiça Federal",
  "Justiça Estadual",
  "Justiça do Trabalho",
  "Justiça Eleitoral",
  "Justiça Militar",
  "Tribunais de Contas",
]

export function getTribunalByCode(code: string): Tribunal | undefined {
  return TRIBUNAIS.find((t) => t.code === code.toUpperCase())
}

export function tribunaisByGroup(): { group: TribunalGroup; items: Tribunal[] }[] {
  return TRIBUNAL_GROUPS.map((group) => ({
    group,
    items: TRIBUNAIS.filter((t) => t.group === group),
  })).filter((g) => g.items.length > 0)
}

/**
 * Conjuntos pré-definidos de tribunais para facilitar a UX.
 * O usuário pode selecionar tudo de uma vez, depois desmarcar o que não quer.
 */
export const TRIBUNAL_PRESETS: { id: string; label: string; codes: string[] }[] = [
  {
    id: "superiores",
    label: "Apenas cortes superiores",
    codes: SUPERIORES.map((t) => t.code),
  },
  {
    id: "stf-stj",
    label: "STF + STJ",
    codes: ["STF", "STJ"],
  },
  {
    id: "trabalhista",
    label: "Justiça do Trabalho (TST + TRTs)",
    codes: ["TST", ...TRTS.map((t) => t.code)],
  },
  {
    id: "todos-tjs",
    label: "Todos os TJs estaduais",
    codes: ESTADUAIS.map((t) => t.code),
  },
  {
    id: "federal-completo",
    label: "Justiça Federal (TRFs + STJ + STF)",
    codes: ["STF", "STJ", ...TRFS.map((t) => t.code)],
  },
]
