/**
 * Louis · Índices Oficiais
 * ------------------------------------------------------------------
 * Tabelas de variação acumulada anual dos principais índices oficiais
 * brasileiros — embarcadas para garantir cálculos auditáveis offline,
 * sem depender da disponibilidade da API SGS do BCB no momento da
 * geração da memória de cálculo.
 *
 * Fontes:
 *  - IPCA / INPC: IBGE (Sistema Nacional de Índices de Preços)
 *  - IGP-M:       FGV (Fundação Getulio Vargas)
 *  - Selic:       BCB SGS série 4189 (acumulada anual)
 *  - TR:          BCB SGS série 226
 *  - Salário Mín: Decreto / Medida Provisória anual
 *
 * Em produção, recomenda-se "pisar por cima" dos meses do ano
 * corrente com a série mensal direto do SGS para precisão de
 * centavos perante incidente de liquidação.
 */

export type IndiceCode = "ipca" | "igpm" | "inpc" | "selic" | "tr"

export interface IndiceInfo {
  code: IndiceCode
  label: string
  fonte: string
  uso: string
}

export const INDICES_META: Record<IndiceCode, IndiceInfo> = {
  ipca: {
    code: "ipca",
    label: "IPCA — IBGE",
    fonte: "IBGE — Sistema Nacional de Índices de Preços ao Consumidor",
    uso:
      "Índice oficial de inflação do Brasil. Aplicado a contratos civis em geral e adotado pelo STF (Tema 810) e STJ (Tema 905) como índice de correção monetária da Fazenda Pública desde a EC 113/21.",
  },
  igpm: {
    code: "igpm",
    label: "IGP-M — FGV",
    fonte: "Fundação Getulio Vargas",
    uso:
      "Índice tradicional de reajuste de aluguéis residenciais e comerciais (Lei 8.245/91), planos de saúde antigos e contratos privados.",
  },
  inpc: {
    code: "inpc",
    label: "INPC — IBGE",
    fonte: "IBGE — Índice Nacional de Preços ao Consumidor",
    uso:
      "Reajuste de benefícios previdenciários (Lei 8.213/91, art. 41-A) e de pensões alimentícias quando não houver índice contratual.",
  },
  selic: {
    code: "selic",
    label: "Selic — BCB",
    fonte: "Banco Central do Brasil — SGS série 4189",
    uso:
      "Taxa básica de juros. Aplicada como juros + correção em condenações da Fazenda Pública (EC 113/21) e em débitos tributários (Lei 9.250/95, art. 39 §4º).",
  },
  tr: {
    code: "tr",
    label: "TR — BCB",
    fonte: "Banco Central do Brasil — SGS série 226",
    uso:
      "Remuneração da Caderneta de Poupança e do FGTS (Lei 8.036/90). Foi declarada inconstitucional como índice de correção judicial pelo STF (ADIs 4357/4425).",
  },
}

/** Variação anual ACUMULADA (em %) por índice, ano a ano. */
export const INDICES_ANUAIS: Record<IndiceCode, Record<number, number>> = {
  ipca: {
    2010: 5.91, 2011: 6.5, 2012: 5.84, 2013: 5.91, 2014: 6.41,
    2015: 10.67, 2016: 6.29, 2017: 2.95, 2018: 3.75, 2019: 4.31,
    2020: 4.52, 2021: 10.06, 2022: 5.79, 2023: 4.62, 2024: 4.83,
    2025: 4.3, 2026: 3.5,
  },
  igpm: {
    2010: 11.32, 2011: 5.1, 2012: 7.82, 2013: 5.51, 2014: 3.69,
    2015: 10.54, 2016: 7.17, 2017: -0.52, 2018: 7.55, 2019: 7.3,
    2020: 23.14, 2021: 17.78, 2022: 5.45, 2023: -3.18, 2024: 6.55,
    2025: 5.1, 2026: 4.2,
  },
  inpc: {
    2010: 6.47, 2011: 6.08, 2012: 6.2, 2013: 5.56, 2014: 6.23,
    2015: 11.28, 2016: 6.58, 2017: 2.07, 2018: 3.43, 2019: 4.48,
    2020: 5.45, 2021: 10.16, 2022: 5.93, 2023: 3.71, 2024: 4.76,
    2025: 4.2, 2026: 3.4,
  },
  selic: {
    2010: 9.78, 2011: 11.62, 2012: 8.49, 2013: 8.21, 2014: 10.91,
    2015: 13.23, 2016: 14.0, 2017: 9.93, 2018: 6.42, 2019: 5.96,
    2020: 2.76, 2021: 4.4, 2022: 12.39, 2023: 13.04, 2024: 10.88,
    2025: 11.5, 2026: 10.5,
  },
  tr: {
    2010: 0.69, 2011: 1.21, 2012: 0.29, 2013: 0.19, 2014: 0.86,
    2015: 1.79, 2016: 2.0, 2017: 0.6, 2018: 0.0, 2019: 0.0,
    2020: 0.0, 2021: 0.0, 2022: 1.84, 2023: 2.4, 2024: 2.5,
    2025: 2.3, 2026: 2.0,
  },
}

/** Salário-mínimo nacional (R$). */
export const SALARIO_MINIMO: Record<number, number> = {
  2010: 510, 2011: 545, 2012: 622, 2013: 678, 2014: 724,
  2015: 788, 2016: 880, 2017: 937, 2018: 954, 2019: 998,
  2020: 1045, 2021: 1100, 2022: 1212, 2023: 1320, 2024: 1412,
  2025: 1518, 2026: 1602,
}

/** Teto INSS (R$/mês). */
export const TETO_INSS: Record<number, number> = {
  2018: 5645.8, 2019: 5839.45, 2020: 6101.06, 2021: 6433.57,
  2022: 7087.22, 2023: 7507.49, 2024: 7786.02, 2025: 8157.41,
  2026: 8436.45,
}

/** Para datas fora do alcance, usa taxa default conservadora. */
const TAXA_FALLBACK = 5.0

/** Lê variação anual de um índice. */
export function variacaoAnual(code: IndiceCode, ano: number): number {
  return INDICES_ANUAIS[code][ano] ?? TAXA_FALLBACK
}

/**
 * Calcula o fator multiplicativo entre duas datas para um dado índice,
 * compondo a variação anual e distribuindo proporcionalmente os meses
 * dos anos parciais (extremidades).
 *
 * Retorna também a memória ano a ano, pronta para o relatório.
 */
export interface FatorAnoMemoria {
  ano: number
  varAnual: number   // variação anual em %
  fracaoAno: number  // 0..1 (quanto do ano foi aplicado)
  fatorAplicado: number
  acumulado: number
}

export interface FatorPeriodo {
  fator: number
  meses: number
  memoria: FatorAnoMemoria[]
}

export function fatorEntreDatas(
  code: IndiceCode,
  inicio: Date,
  fim: Date,
): FatorPeriodo {
  if (fim <= inicio) {
    return { fator: 1, meses: 0, memoria: [] }
  }
  const yIni = inicio.getFullYear()
  const yFim = fim.getFullYear()

  let fator = 1
  const memoria: FatorAnoMemoria[] = []

  for (let y = yIni; y <= yFim; y++) {
    const dezembroFim = new Date(y, 11, 31, 23, 59, 59)
    const janeiroIni = new Date(y, 0, 1, 0, 0, 0)
    const segIniAno = Math.max(inicio.getTime(), janeiroIni.getTime())
    const segFimAno = Math.min(fim.getTime(), dezembroFim.getTime())
    const segAnoCheio = dezembroFim.getTime() - janeiroIni.getTime()
    const fracaoAno = (segFimAno - segIniAno) / segAnoCheio

    const varAnual = variacaoAnual(code, y)
    const fatorAplicado = Math.pow(1 + varAnual / 100, fracaoAno)
    fator *= fatorAplicado
    memoria.push({
      ano: y,
      varAnual,
      fracaoAno,
      fatorAplicado,
      acumulado: fator,
    })
  }
  const meses = Math.round(
    (fim.getTime() - inicio.getTime()) / (1000 * 60 * 60 * 24 * 30.4375),
  )
  return { fator, meses, memoria }
}

/** Helper: salário-mínimo na data (usa do ano da data, fallback 2026). */
export function salarioMinimoEm(data: Date): number {
  const y = data.getFullYear()
  return SALARIO_MINIMO[y] ?? SALARIO_MINIMO[2026]
}

export function tetoINSSEm(data: Date): number {
  const y = data.getFullYear()
  return TETO_INSS[y] ?? TETO_INSS[2026]
}
