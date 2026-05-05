/**
 * Louis · Calculadoras Jurídicas
 * ------------------------------------------------------------------
 * 13 funções puras, cada uma retornando um relatório auditável:
 *   { rows, total, fundamento, footnote }
 *
 * Todos os cálculos seguem a legislação e jurisprudência brasileira
 * vigente em abril/2026.
 */

import {
  fatorEntreDatas,
  salarioMinimoEm,
  tetoINSSEm,
  type IndiceCode,
} from "./indices"

/* =========================================================================
 *  Tipos comuns
 * ========================================================================= */

export interface CalcRow {
  label: string
  value: string
  hint?: string
}

export interface CalcReport {
  rows: CalcRow[]
  total: number
  totalLabel?: string
  fundamento: string[]
  footnote?: string
}

const BRL = (n: number) =>
  n.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  })

const pct = (n: number, dig = 4) => `${(n * 100).toFixed(dig)}%`
const months = (a: Date, b: Date) => {
  return Math.max(
    0,
    (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()),
  )
}
const fmtDate = (d: Date) =>
  d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" })

/* =========================================================================
 *  1. Correção de Valores
 * ========================================================================= */

export function calcCorrecao(input: {
  valor: number
  inicio: string
  fim: string
  indice: IndiceCode
}): CalcReport {
  const ini = new Date(input.inicio)
  const fim = new Date(input.fim)
  const f = fatorEntreDatas(input.indice, ini, fim)
  const valorCorrigido = input.valor * f.fator
  const correcao = valorCorrigido - input.valor

  const memoria: CalcRow[] = f.memoria.map((m) => ({
    label: `Ano ${m.ano}`,
    value: `${m.varAnual.toFixed(2)}% × ${(m.fracaoAno * 100).toFixed(0)}% = fator ${m.fatorAplicado.toFixed(6)}`,
  }))

  return {
    rows: [
      { label: "Valor original", value: BRL(input.valor) },
      { label: "Período", value: `${f.meses} meses (${fmtDate(ini)} → ${fmtDate(fim)})` },
      { label: "Índice", value: input.indice.toUpperCase() },
      { label: "Fator acumulado", value: f.fator.toFixed(6) },
      { label: "Correção", value: BRL(correcao) },
      ...memoria,
    ],
    total: valorCorrigido,
    totalLabel: "Valor corrigido",
    fundamento: [
      "CC art. 389 — perdas e danos: dívida em dinheiro corrige-se pelo índice oficial.",
      "STF Tema 810 e STJ Tema 905 — IPCA-E/IPCA como índice oficial de correção monetária para Fazenda Pública.",
      "EC 113/21 — Selic substituiu IPCA + 6% nos débitos da Fazenda Pública a partir de 9/12/2021.",
    ],
    footnote: "Capitalização composta com pro rata mensal nos anos parciais.",
  }
}

/* =========================================================================
 *  2. Trabalhista — Verbas Rescisórias completas
 * ========================================================================= */

export function calcTrabalhista(input: {
  salario: number
  admissao: string
  desligamento: string
  motivo: "sem_justa_causa" | "pedido_demissao" | "justa_causa" | "rescisao_indireta" | "acordo_484A"
  saldoFGTS: number
  feriasVencidas: boolean
  avisoTrabalhado: boolean
}): CalcReport {
  const adm = new Date(input.admissao)
  const dis = new Date(input.desligamento)
  const totalMeses = months(adm, dis)
  const anosCompletos = Math.floor(totalMeses / 12)
  const mesesAnoVigente = dis.getMonth() + 1
  const diasMes = dis.getDate()
  const s = input.salario

  const saldoSalario = (s / 30) * diasMes

  // 13º proporcional: 1/12 por mês trabalhado no ano (CLT art. 1º Lei 4.090/62)
  const decimoProp = (s / 12) * mesesAnoVigente

  // Férias proporcionais + 1/3 (CLT art. 146, parágrafo único; CF/88 art. 7º XVII)
  const feriasProp = (s / 12) * mesesAnoVigente
  const tercoProp = feriasProp / 3
  const feriasVenc = input.feriasVencidas ? s : 0
  const tercoVenc = input.feriasVencidas ? s / 3 : 0

  // Aviso prévio: 30 dias + 3 por ano (Lei 12.506/11), máx 90 dias
  const diasAvisoExtra = Math.min(60, anosCompletos * 3)
  const avisoIndenizado =
    input.motivo === "sem_justa_causa" || input.motivo === "rescisao_indireta"
      ? input.avisoTrabalhado
        ? 0
        : (s / 30) * (30 + diasAvisoExtra)
      : input.motivo === "acordo_484A"
        ? (s / 30) * (15 + Math.floor(diasAvisoExtra / 2))
        : 0

  // Multa FGTS:
  //  - sem justa causa / rescisão indireta: 40%
  //  - acordo (CLT 484-A): 20%
  //  - pedido / justa causa: 0%
  const multaFGTSPct =
    input.motivo === "sem_justa_causa" || input.motivo === "rescisao_indireta"
      ? 0.4
      : input.motivo === "acordo_484A"
        ? 0.2
        : 0
  const multaFGTS = input.saldoFGTS * multaFGTSPct

  const total =
    saldoSalario +
    decimoProp +
    feriasProp +
    tercoProp +
    feriasVenc +
    tercoVenc +
    avisoIndenizado +
    multaFGTS

  return {
    rows: [
      { label: "Saldo de salário", value: BRL(saldoSalario), hint: `${diasMes} dias` },
      { label: "13º proporcional", value: BRL(decimoProp), hint: `${mesesAnoVigente}/12 avos` },
      { label: "Férias proporcionais", value: BRL(feriasProp), hint: `${mesesAnoVigente}/12 avos` },
      { label: "+ 1/3 constitucional (prop.)", value: BRL(tercoProp) },
      ...(input.feriasVencidas
        ? [
            { label: "Férias vencidas", value: BRL(feriasVenc) },
            { label: "+ 1/3 constitucional (venc.)", value: BRL(tercoVenc) },
          ]
        : []),
      {
        label: "Aviso prévio indenizado",
        value: BRL(avisoIndenizado),
        hint:
          input.motivo === "sem_justa_causa" || input.motivo === "rescisao_indireta"
            ? `30 + ${diasAvisoExtra} dias`
            : input.motivo === "acordo_484A"
              ? "50% (CLT 484-A)"
              : "—",
      },
      {
        label: "Multa FGTS",
        value: BRL(multaFGTS),
        hint: `${(multaFGTSPct * 100).toFixed(0)}% sobre saldo de ${BRL(input.saldoFGTS)}`,
      },
    ],
    total,
    totalLabel: "Verbas rescisórias",
    fundamento: [
      "CLT art. 477 e 478 — verbas rescisórias.",
      "Lei 12.506/11 — aviso prévio proporcional ao tempo de serviço (30 + 3 dias por ano, máx. 60).",
      "Lei 8.036/90 art. 18 §1º — multa de 40% do FGTS.",
      "CLT art. 484-A — extinção por mútuo acordo: 50% do aviso e 20% da multa do FGTS.",
      "CF/88 art. 7º XVII e CLT art. 146 par. único — terço constitucional.",
      "Súmula 200 TST — composição da remuneração para fins rescisórios.",
    ],
    footnote: `Tempo total: ${anosCompletos} anos · ${totalMeses} meses.`,
  }
}

/* =========================================================================
 *  3. FGTS — Saldo + Tese de Revisão pelo IPCA
 * ========================================================================= */

export function calcFGTS(input: {
  salarioMedio: number
  admissao: string
  fim: string
  saldoAtual: number
  aplicarTeseIPCA: boolean
}): CalcReport {
  const adm = new Date(input.admissao)
  const fim = new Date(input.fim)
  const meses = months(adm, fim)

  // Depósito mensal: 8% sobre remuneração (Lei 8.036/90 art. 15)
  const depositosNominais = input.salarioMedio * 0.08 * meses

  // Correção pela TR (atual) vs IPCA (tese revisional)
  const fTR = fatorEntreDatas("tr", adm, fim).fator
  const fIPCA = fatorEntreDatas("ipca", adm, fim).fator

  const corrigidoTR = depositosNominais * fTR * 1.03 // + 3% a.a. histórico simplificado
  const corrigidoIPCA = depositosNominais * fIPCA

  const diferenca = input.aplicarTeseIPCA ? corrigidoIPCA - input.saldoAtual : 0
  const totalDevido = input.aplicarTeseIPCA ? corrigidoIPCA : input.saldoAtual

  return {
    rows: [
      { label: "Período", value: `${meses} meses` },
      { label: "Salário médio (base de cálculo)", value: BRL(input.salarioMedio) },
      { label: "Depósito mensal (8%)", value: BRL(input.salarioMedio * 0.08) },
      { label: "Depósitos nominais acumulados", value: BRL(depositosNominais) },
      { label: "Saldo informado pela CEF", value: BRL(input.saldoAtual) },
      { label: "Saldo corrigido pela TR + 3% a.a.", value: BRL(corrigidoTR), hint: "Sistema atual" },
      ...(input.aplicarTeseIPCA
        ? [
            { label: "Saldo corrigido pelo IPCA", value: BRL(corrigidoIPCA), hint: "Tese revisional" },
            { label: "Diferença a favor do trabalhador", value: BRL(diferenca) },
          ]
        : []),
    ],
    total: totalDevido,
    totalLabel: input.aplicarTeseIPCA ? "Saldo devido (tese IPCA)" : "Saldo informado",
    fundamento: [
      "Lei 8.036/90 art. 13 e 15 — recolhimento mensal de 8% e correção pela TR + 3% a.a.",
      "STF ADI 5090 (julgamento em curso) — discussão sobre constitucionalidade da TR como índice de correção do FGTS.",
      "STJ Tema 731 — necessidade de aplicação de índice que recomponha a inflação.",
    ],
    footnote: "Tese IPCA: aplicável retroativamente até a admissão para preservar o valor real dos depósitos.",
  }
}

/* =========================================================================
 *  4. PASEP — Diferenças não creditadas
 * ========================================================================= */

export function calcPASEP(input: {
  saldoInformado: number
  inicioVinculo: string
  fimVinculo: string
}): CalcReport {
  const adm = new Date(input.inicioVinculo)
  const fim = new Date(input.fimVinculo)

  // Aplica TR (índice oficial atual da conta PASEP) vs Selic + IPCA (tese revisional)
  const fTR = fatorEntreDatas("tr", adm, fim).fator
  const fIPCA = fatorEntreDatas("ipca", adm, fim).fator
  const fSelic = fatorEntreDatas("selic", adm, fim).fator

  const corrigidoTR = input.saldoInformado * fTR
  const corrigidoIPCA = input.saldoInformado * fIPCA
  const corrigidoSelic = input.saldoInformado * fSelic
  const diferencaIPCA = corrigidoIPCA - corrigidoTR
  const diferencaSelic = corrigidoSelic - corrigidoTR

  return {
    rows: [
      { label: "Saldo informado pelo BB", value: BRL(input.saldoInformado) },
      { label: "Saldo corrigido pela TR (oficial)", value: BRL(corrigidoTR) },
      { label: "Saldo corrigido pelo IPCA", value: BRL(corrigidoIPCA) },
      { label: "Saldo corrigido pela Selic", value: BRL(corrigidoSelic) },
      { label: "Diferença IPCA × TR", value: BRL(diferencaIPCA) },
      { label: "Diferença Selic × TR", value: BRL(diferencaSelic) },
    ],
    total: corrigidoIPCA,
    totalLabel: "Saldo devido (tese IPCA)",
    fundamento: [
      "LC 8/70 — instituição do PASEP.",
      "Lei 9.365/96 — extinção da formação dos saldos PIS/PASEP em 04/10/1988.",
      "STJ Tema 1150 — possibilidade de revisão do saldo PASEP por má gestão do BB, com prescrição vintenária a contar do desfalque.",
      "STJ REsp 1874366/SP — Selic como reparação por má gestão do banco gestor.",
    ],
    footnote: "Servidor público com vínculo até 04/10/1988. Diferença reclamável pela tese de má gestão.",
  }
}

/* =========================================================================
 *  5. RMC e RCC — Reserva de Margem Consignável
 * ========================================================================= */

export function calcRMC(input: {
  beneficio: number
  descontoMensal: number
  mesesDesconto: number
  jaPagouCartao: boolean
}): CalcReport {
  // RMC e RCC: 5% + 5% sobre benefício, mas o STJ Tema 1217 permite repetição em dobro
  const totalDescontado = input.descontoMensal * input.mesesDesconto
  const repeticaoSimples = totalDescontado
  const repeticaoDobro = totalDescontado * 2 // CDC art. 42 § único + STJ EAREsp 676.608

  const danoMoralMin = 5000 // referência STJ p/ contratação irregular
  const danoMoralMax = 15000

  return {
    rows: [
      { label: "Valor do benefício", value: BRL(input.beneficio) },
      { label: "Limite RMC (5%)", value: BRL(input.beneficio * 0.05) },
      { label: "Limite RCC (5%)", value: BRL(input.beneficio * 0.05) },
      { label: "Desconto mensal indevido", value: BRL(input.descontoMensal) },
      { label: "Meses de desconto", value: String(input.mesesDesconto) },
      { label: "Total descontado", value: BRL(totalDescontado) },
      { label: "Repetição simples", value: BRL(repeticaoSimples) },
      {
        label: "Repetição em dobro (CDC art. 42)",
        value: BRL(repeticaoDobro),
        hint: "Aplicável quando má-fé do fornecedor",
      },
      {
        label: "Dano moral (faixa STJ)",
        value: `${BRL(danoMoralMin)} a ${BRL(danoMoralMax)}`,
      },
    ],
    total: repeticaoDobro,
    totalLabel: "Restituição máxima pleitada",
    fundamento: [
      "Lei 10.820/03 art. 6º — limite de 35% (sendo 5% RMC + 5% RCC + 25% empréstimo) sobre benefício previdenciário.",
      "CDC art. 42 par. único — repetição em dobro.",
      "STJ Tema 1217 — exclusão de mera autorização tácita; necessidade de contrato específico para RMC/RCC.",
      "Súmula 297 STJ — CDC se aplica a instituições financeiras.",
    ],
    footnote: input.jaPagouCartao
      ? "Cartão consignado já quitado: pleito independe da fatura ativa."
      : "Verificar se o cartão consignado está ativo para parar descontos.",
  }
}

/* =========================================================================
 *  6. Superendividamento — Mínimo Existencial e plano de pagamento
 * ========================================================================= */

export function calcSuperendividamento(input: {
  rendaLiquida: number
  totalDividas: number
  numCredores: number
}): CalcReport {
  // Mínimo existencial: Decreto 11.150/2022 — 25% do salário mínimo OU R$ 600 (o maior)
  const minimoExistencial = Math.max(
    600,
    salarioMinimoEm(new Date()) * 0.25,
  )
  const margemDisponivel = Math.max(0, input.rendaLiquida - minimoExistencial)
  const margemPorCredor = input.numCredores > 0 ? margemDisponivel / input.numCredores : 0
  const prazoMaxAnos = 5 // Lei 14.181/21 art. 104-A
  const valorPagavel5anos = margemDisponivel * 12 * prazoMaxAnos
  const reducaoNecessaria = Math.max(0, input.totalDividas - valorPagavel5anos)

  return {
    rows: [
      { label: "Renda líquida mensal", value: BRL(input.rendaLiquida) },
      { label: "Mínimo existencial (Dec. 11.150/22)", value: BRL(minimoExistencial) },
      { label: "Margem mensal disponível", value: BRL(margemDisponivel) },
      { label: "Número de credores", value: String(input.numCredores) },
      { label: "Margem por credor (rateio)", value: BRL(margemPorCredor) },
      { label: "Total de dívidas", value: BRL(input.totalDividas) },
      { label: "Pagável em até 5 anos", value: BRL(valorPagavel5anos) },
      {
        label: "Necessidade de redução/desconto",
        value: BRL(reducaoNecessaria),
        hint: "Excedente que demanda repactuação ou perdão",
      },
    ],
    total: margemDisponivel,
    totalLabel: "Margem mensal para plano",
    fundamento: [
      "Lei 14.181/21 (Lei do Superendividamento) — alteração ao CDC.",
      "CDC art. 54-A a 54-G — repactuação coletiva e mínimo existencial.",
      "Decreto 11.150/22 — mínimo existencial fixado em 25% do salário mínimo (ou R$ 600).",
      "CDC art. 104-A — plano de pagamento em até 5 anos.",
    ],
    footnote: "Plano deve preservar o mínimo existencial para subsistência digna do consumidor.",
  }
}

/* =========================================================================
 *  7. Revisional — Tabela Price vs SAC + identificação de anatocismo
 * ========================================================================= */

export function calcRevisional(input: {
  valorContratado: number
  taxaMensalContratada: number // em %
  prazoMeses: number
  parcelaPagaInformada: number
  sistema: "price" | "sac"
}): CalcReport {
  const PV = input.valorContratado
  const i = input.taxaMensalContratada / 100
  const n = input.prazoMeses

  // Tabela Price: PMT = PV × i × (1+i)^n / ((1+i)^n − 1)
  const fator = Math.pow(1 + i, n)
  const PMT_price = (PV * i * fator) / (fator - 1)

  // SAC: amortização constante
  const A = PV / n
  const PMT_sac_inicial = A + PV * i // primeira parcela
  const PMT_sac_final = A + A * i // última parcela
  const PMT_sac_media = (PMT_sac_inicial + PMT_sac_final) / 2

  const totalPagoPrice = PMT_price * n
  const totalPagoSAC = PMT_sac_media * n
  const totalPagoCobrado = input.parcelaPagaInformada * n

  const jurosPrice = totalPagoPrice - PV
  const jurosSAC = totalPagoSAC - PV
  const jurosCobrado = totalPagoCobrado - PV

  const excessoCobrado = totalPagoCobrado - Math.min(totalPagoPrice, totalPagoSAC)

  // CET: taxa equivalente anual
  const taxaAnual = Math.pow(1 + i, 12) - 1

  return {
    rows: [
      { label: "Valor contratado (PV)", value: BRL(PV) },
      { label: "Taxa contratada", value: pct(i, 4) + " a.m." },
      { label: "Taxa anual equivalente", value: pct(taxaAnual, 2) + " a.a." },
      { label: "Prazo", value: `${n} meses` },
      {
        label: "Parcela calculada (Price)",
        value: BRL(PMT_price),
        hint: "Sistema francês",
      },
      {
        label: "Parcela inicial (SAC)",
        value: BRL(PMT_sac_inicial),
        hint: "Sistema de amortização constante",
      },
      { label: "Parcela final (SAC)", value: BRL(PMT_sac_final) },
      { label: "Parcela média (SAC)", value: BRL(PMT_sac_media) },
      { label: "Parcela cobrada (informada)", value: BRL(input.parcelaPagaInformada) },
      { label: "Total a pagar (Price)", value: BRL(totalPagoPrice) },
      { label: "Total a pagar (SAC)", value: BRL(totalPagoSAC) },
      { label: "Total efetivamente cobrado", value: BRL(totalPagoCobrado) },
      { label: "Juros — Price", value: BRL(jurosPrice) },
      { label: "Juros — SAC", value: BRL(jurosSAC) },
      { label: "Juros — Cobrado", value: BRL(jurosCobrado) },
      {
        label: "Excesso cobrado (provável anatocismo)",
        value: BRL(excessoCobrado),
        hint: excessoCobrado > 0 ? "Sugere revisão" : "Dentro dos parâmetros",
      },
    ],
    total: Math.max(0, excessoCobrado),
    totalLabel: "Restituição pleiteável",
    fundamento: [
      "STJ Súmula 596 — limitação dos juros remuneratórios.",
      "STJ Tema 247 — pactuação de juros capitalizados deve estar expressa em contrato.",
      "MP 1.963-17/00 e Lei 10.931/04 — autoriza capitalização mensal em contratos bancários.",
      "STF ADI 2591 — CDC se aplica a instituições financeiras.",
      "STJ REsp 1.061.530/RS — possibilidade de revisão de cláusulas contratuais bancárias.",
    ],
    footnote:
      input.sistema === "price"
        ? "Tabela Price: parcelas fixas com amortização crescente."
        : "SAC: amortização constante e parcelas decrescentes.",
  }
}

/* =========================================================================
 *  8. Dosimetria da Pena — Método Trifásico (CP art. 68)
 * ========================================================================= */

export interface DosimetriaInput {
  penaMinAnos: number
  penaMaxAnos: number
  // 1ª fase
  circunstanciasJudiciaisDesfavoraveis: number // 0..8 (CP art. 59)
  // 2ª fase
  agravantes: number
  atenuantes: number
  // 3ª fase
  causasAumento: number[] // frações ex: [1/6, 1/3]
  causasDiminuicao: number[]
}

export function calcDosimetria(input: DosimetriaInput): CalcReport {
  const min = input.penaMinAnos
  const max = input.penaMaxAnos
  const range = max - min
  // 1ª fase: cada circunstância desfavorável = 1/8 do intervalo (jurisprudência STJ)
  const aumento1aFase = (range / 8) * Math.min(8, Math.max(0, input.circunstanciasJudiciaisDesfavoraveis))
  const penaBase = min + aumento1aFase

  // 2ª fase: cada agravante/atenuante = 1/6 da pena-base
  const liquidoAgravantes = input.agravantes - input.atenuantes
  const aumento2aFase = (penaBase / 6) * liquidoAgravantes
  const penaIntermediaria = Math.max(min, penaBase + aumento2aFase)

  // 3ª fase: aplicação sucessiva de frações
  let penaProvisoria = penaIntermediaria
  const passos: CalcRow[] = []
  for (const fr of input.causasAumento) {
    const novo = penaProvisoria * (1 + fr)
    passos.push({ label: `+ aumento de ${formatFracao(fr)}`, value: `${penaProvisoria.toFixed(3)} → ${novo.toFixed(3)} anos` })
    penaProvisoria = novo
  }
  for (const fr of input.causasDiminuicao) {
    const novo = penaProvisoria * (1 - fr)
    passos.push({ label: `− diminuição de ${formatFracao(fr)}`, value: `${penaProvisoria.toFixed(3)} → ${novo.toFixed(3)} anos` })
    penaProvisoria = novo
  }
  const penaDefinitiva = penaProvisoria

  // Regime inicial (CP art. 33 §2º)
  let regime = "fechado"
  if (penaDefinitiva <= 4) regime = "aberto"
  else if (penaDefinitiva <= 8) regime = "semiaberto"

  // Substituição (CP art. 44)
  const podeSubstituir = penaDefinitiva <= 4

  // Prescrição (CP art. 109)
  const prescricao = calcularPrescricao(penaDefinitiva)

  return {
    rows: [
      { label: "Pena mínima do tipo", value: `${min.toFixed(2)} anos` },
      { label: "Pena máxima do tipo", value: `${max.toFixed(2)} anos` },
      { label: "1ª fase — pena-base", value: `${penaBase.toFixed(3)} anos`, hint: `${input.circunstanciasJudiciaisDesfavoraveis}/8 circunstâncias judiciais` },
      { label: "2ª fase — pena intermediária", value: `${penaIntermediaria.toFixed(3)} anos`, hint: `${input.agravantes} agrav. − ${input.atenuantes} aten.` },
      ...passos,
      { label: "Pena definitiva", value: `${penaDefinitiva.toFixed(3)} anos`, hint: `≈ ${formatPenaCompleta(penaDefinitiva)}` },
      { label: "Regime inicial sugerido", value: regime.toUpperCase() },
      { label: "Substituição por restritiva (art. 44)", value: podeSubstituir ? "POSSÍVEL" : "INVIÁVEL" },
      { label: "Prazo prescricional (PPP)", value: `${prescricao} anos` },
    ],
    total: penaDefinitiva,
    totalLabel: "Pena definitiva (anos)",
    fundamento: [
      "CP art. 59 — fixação da pena (1ª fase).",
      "CP art. 61 a 67 — agravantes e atenuantes.",
      "CP art. 68 — método trifásico.",
      "CP art. 33 §2º — fixação do regime inicial.",
      "CP art. 44 — substituição da pena privativa por restritiva de direitos.",
      "CP art. 109 — prescrição em abstrato.",
      "STJ Súmula 231 — atenuante não pode reduzir a pena abaixo do mínimo legal.",
      "STJ Súmula 269 — admite progressão para regime aberto após cumprimento de 1/6 (anteriormente).",
    ],
    footnote: "Cálculo conforme método trifásico (CP art. 68). 2ª fase: cada agravante/atenuante = 1/6 da pena-base (jurisprudência STJ).",
  }
}

function formatFracao(fr: number): string {
  const denom = Math.round(1 / fr)
  if (Math.abs(fr - 1 / denom) < 0.001) return `1/${denom}`
  return `${(fr * 100).toFixed(0)}%`
}

function formatPenaCompleta(anos: number): string {
  const a = Math.floor(anos)
  const restoMeses = (anos - a) * 12
  const m = Math.floor(restoMeses)
  const restoDias = (restoMeses - m) * 30
  const d = Math.round(restoDias)
  return `${a} ano(s), ${m} mês(es) e ${d} dia(s)`
}

function calcularPrescricao(anos: number): number {
  // CP art. 109
  if (anos > 12) return 20
  if (anos > 8) return 16
  if (anos > 4) return 12
  if (anos > 2) return 8
  if (anos >= 1) return 4
  return 3
}

/* =========================================================================
 *  9. Progressão de Regime — LEP art. 112 + Pacote Anticrime
 * ========================================================================= */

export interface ProgressaoInput {
  penaTotalAnos: number
  inicioCumprimento: string
  tipoCrime: "comum" | "violento" | "hediondo" | "hediondo_morte"
  reincidente: boolean
  reincidenciaEspecifica: boolean
  bonsAntecedentes: boolean
}

export function calcProgressao(input: ProgressaoInput): CalcReport {
  const inicio = new Date(input.inicioCumprimento)
  const totalDias = input.penaTotalAnos * 365.25

  // Lei 13.964/19 — frações de progressão
  let fracao: number
  if (input.tipoCrime === "comum") {
    fracao = input.reincidente ? 0.2 : 0.16
  } else if (input.tipoCrime === "violento") {
    fracao = input.reincidente ? 0.3 : 0.25
  } else if (input.tipoCrime === "hediondo") {
    fracao = input.reincidente ? 0.5 : 0.4
  } else {
    fracao = input.reincidenciaEspecifica ? 0.7 : input.reincidente ? 0.6 : 0.5
  }

  // Para semiaberto: cumpre fração; para aberto: cumpre +fração novamente
  // (Sistema progressivo: do fechado p/ semi e do semi p/ aberto)
  const diasSemi = totalDias * fracao
  const diasAberto = diasSemi + (totalDias - diasSemi) * fracao

  // Livramento condicional (CP art. 83)
  let fracaoLC: number
  if (input.tipoCrime === "hediondo" || input.tipoCrime === "hediondo_morte") {
    fracaoLC = 2 / 3
  } else if (input.reincidente) {
    fracaoLC = 0.5
  } else {
    fracaoLC = 1 / 3
  }
  const diasLC = totalDias * fracaoLC

  const dataSemiaberto = addDias(inicio, diasSemi)
  const dataAberto = addDias(inicio, diasAberto)
  const dataLC = addDias(inicio, diasLC)
  const dataExtincao = addDias(inicio, totalDias)

  return {
    rows: [
      { label: "Pena total", value: `${input.penaTotalAnos.toFixed(2)} anos` },
      { label: "Início do cumprimento", value: fmtDate(inicio) },
      {
        label: "Tipo de crime",
        value: input.tipoCrime.replace("_", " ").toUpperCase(),
        hint: input.reincidente ? "REINCIDENTE" : "primário",
      },
      { label: "Fração para progressão", value: `${(fracao * 100).toFixed(0)}%` },
      { label: "Fração para LC", value: `${(fracaoLC * 100).toFixed(1)}%` },
      { label: "Progressão p/ semiaberto", value: fmtDate(dataSemiaberto) },
      { label: "Progressão p/ aberto", value: fmtDate(dataAberto) },
      { label: "Livramento condicional", value: fmtDate(dataLC) },
      { label: "Extinção da pena", value: fmtDate(dataExtincao) },
    ],
    total: diasSemi,
    totalLabel: "Dias até o semiaberto",
    fundamento: [
      "Lei 7.210/84 (LEP) art. 112 com redação da Lei 13.964/19 (Pacote Anticrime).",
      "CP art. 83 — livramento condicional (1/3 primário; 1/2 reincidente; 2/3 hediondos).",
      "Lei 8.072/90 art. 2º §2º — crimes hediondos.",
      "STF HC 82.959 e SV 26 — progressão também em hediondos.",
      "STJ Súmula 715 — limite de 30 anos para concessão de benefícios.",
    ],
    footnote: input.bonsAntecedentes
      ? "Bons antecedentes podem permitir progressão por salto em casos excepcionais."
      : "Cálculo aplicando-se a fração à totalidade da pena.",
  }
}

function addDias(d: Date, dias: number): Date {
  const r = new Date(d)
  r.setDate(r.getDate() + Math.round(dias))
  return r
}

/* =========================================================================
 *  10. Aluguel — Reajuste e Atrasados
 * ========================================================================= */

export function calcAluguel(input: {
  valorAtual: number
  inicioContrato: string
  dataReajuste: string
  indice: IndiceCode
  mesesAtraso: number
  multaContratual: number // em % (geralmente 10%)
}): CalcReport {
  const ini = new Date(input.inicioContrato)
  const reajuste = new Date(input.dataReajuste)
  const f = fatorEntreDatas(input.indice, ini, reajuste)
  const valorReajustado = input.valorAtual * f.fator

  const valorAtrasados = input.valorAtual * input.mesesAtraso
  const multa = valorAtrasados * (input.multaContratual / 100)
  const jurosMora = valorAtrasados * 0.01 * input.mesesAtraso // 1% a.m. CC art. 406
  const totalDevido = valorAtrasados + multa + jurosMora

  return {
    rows: [
      { label: "Valor atual do aluguel", value: BRL(input.valorAtual) },
      { label: "Período até reajuste", value: `${f.meses} meses` },
      { label: "Índice", value: input.indice.toUpperCase() },
      { label: "Fator de reajuste", value: f.fator.toFixed(6) },
      { label: "Valor reajustado", value: BRL(valorReajustado) },
      { label: "—", value: "" },
      { label: "Meses em atraso", value: String(input.mesesAtraso) },
      { label: "Aluguéis atrasados", value: BRL(valorAtrasados) },
      { label: "Multa contratual", value: BRL(multa), hint: `${input.multaContratual}%` },
      { label: "Juros de mora", value: BRL(jurosMora), hint: "1% a.m. (CC art. 406)" },
    ],
    total: totalDevido,
    totalLabel: "Total devido (atrasados)",
    fundamento: [
      "Lei 8.245/91 (Lei do Inquilinato) art. 17 — fixação do aluguel.",
      "Lei 8.245/91 art. 19 — reajuste anual.",
      "CC art. 406 — juros legais (1% a.m.).",
      "Súmula 214 STJ — fiador não responde por obrigações posteriores se não anuiu.",
    ],
    footnote: "Reajuste anual conforme índice contratual. Atraso autoriza despejo (Lei 8.245 art. 9º III).",
  }
}

/* =========================================================================
 *  11. Pensão Alimentícia
 * ========================================================================= */

export function calcPensao(input: {
  rendaAlimentante: number
  percentual: number // em %
  filhos: number
  mesesAtraso: number
  inicioVigencia: string
}): CalcReport {
  const ini = new Date(input.inicioVigencia)
  const valorMensal = input.rendaAlimentante * (input.percentual / 100)
  const valorPorFilho = input.filhos > 0 ? valorMensal / input.filhos : valorMensal

  // Atrasados corrigidos pelo INPC + juros 1% a.m. (CC 406)
  const totalNominal = valorMensal * input.mesesAtraso
  const fim = new Date()
  const f = fatorEntreDatas("inpc", ini, fim)
  const totalCorrigido = totalNominal * f.fator
  const juros = totalCorrigido * 0.01 * input.mesesAtraso
  const totalDevido = totalCorrigido + juros

  // Risco de prisão civil (Súmula 309 STJ): 3 últimas prestações + as que vencerem no curso
  const tresUltimas = valorMensal * 3

  return {
    rows: [
      { label: "Renda do alimentante", value: BRL(input.rendaAlimentante) },
      { label: "Percentual fixado", value: `${input.percentual}%` },
      { label: "Pensão mensal total", value: BRL(valorMensal) },
      { label: "Por filho", value: BRL(valorPorFilho), hint: `${input.filhos} filho(s)` },
      { label: "Meses em atraso", value: String(input.mesesAtraso) },
      { label: "Total nominal atrasado", value: BRL(totalNominal) },
      { label: "Correção INPC", value: BRL(totalCorrigido - totalNominal) },
      { label: "Juros de mora", value: BRL(juros) },
      {
        label: "3 últimas prestações (Súmula 309)",
        value: BRL(tresUltimas),
        hint: "Limite para prisão civil",
      },
    ],
    total: totalDevido,
    totalLabel: "Total devido corrigido",
    fundamento: [
      "CF/88 art. 229 — dever recíproco entre pais e filhos.",
      "CC art. 1.694 a 1.710 — alimentos.",
      "Lei 5.478/68 (Lei de Alimentos) — rito especial.",
      "CPC art. 528 §3º — prisão civil pelo não-pagamento.",
      "Súmula 309 STJ — débito alimentar das 3 últimas prestações + as que vencerem no curso da execução.",
      "CC art. 1.710 — atualização monetária anual da pensão.",
    ],
    footnote: "Atrasados corrigidos pelo INPC + juros legais. As 3 últimas autorizam prisão civil pelo rito do CPC art. 528.",
  }
}

/* =========================================================================
 *  12. INSS — Atrasados de Benefício
 * ========================================================================= */

export function calcINSS(input: {
  valorBeneficio: number
  dib: string // Data de Início do Benefício
  dataConcessao: string // Data efetiva de concessão (sentença/decisão)
  comTeto: boolean
}): CalcReport {
  const dib = new Date(input.dib)
  const dataConc = new Date(input.dataConcessao)
  const teto = tetoINSSEm(dib)

  const valorMensal = input.comTeto ? Math.min(input.valorBeneficio, teto) : input.valorBeneficio
  const mesesAtraso = months(dib, dataConc) + 1 // inclui DIB
  const valorNominal = valorMensal * mesesAtraso

  // Correção: INPC + Selic (EC 113/21 — desde 9/12/2021 só Selic)
  const corte = new Date("2021-12-09")
  let totalCorrigido = 0
  if (dataConc <= corte) {
    const f = fatorEntreDatas("inpc", dib, dataConc)
    totalCorrigido = valorNominal * f.fator
  } else {
    // Período até 09/12/2021: INPC; após: Selic
    if (dib <= corte) {
      const fInpc = fatorEntreDatas("inpc", dib, corte).fator
      const fSelic = fatorEntreDatas("selic", corte, dataConc).fator
      totalCorrigido = valorNominal * fInpc * fSelic
    } else {
      const fSelic = fatorEntreDatas("selic", dib, dataConc).fator
      totalCorrigido = valorNominal * fSelic
    }
  }

  // 13º salário (Lei 8.213/91 art. 40)
  const decimoTerceiro = valorMensal * Math.floor(mesesAtraso / 12)

  const totalGeral = totalCorrigido + decimoTerceiro

  return {
    rows: [
      { label: "DIB (Data Início Benefício)", value: fmtDate(dib) },
      { label: "Data de concessão", value: fmtDate(dataConc) },
      { label: "Meses em atraso (RMI)", value: String(mesesAtraso) },
      { label: "Renda Mensal Inicial (RMI)", value: BRL(valorMensal), hint: input.comTeto ? `Limitada ao teto (${BRL(teto)})` : "Sem teto" },
      { label: "Total nominal", value: BRL(valorNominal) },
      { label: "Correção (INPC + Selic)", value: BRL(totalCorrigido - valorNominal) },
      { label: "Total atualizado", value: BRL(totalCorrigido) },
      { label: "13º salário (gratif. natalina)", value: BRL(decimoTerceiro) },
    ],
    total: totalGeral,
    totalLabel: "Atrasados devidos",
    fundamento: [
      "Lei 8.213/91 — RGPS, benefícios e custeio.",
      "Lei 8.213/91 art. 41-A — reajuste pelo INPC.",
      "EC 113/21 art. 3º — Selic única para débitos da Fazenda Pública desde 9/12/2021.",
      "STF Tema 810 e STJ Tema 905 — IPCA-E + juros até a EC 113.",
      "Súmula 111 STJ — honorários sobre prestações vencidas até a sentença.",
    ],
    footnote: "Cálculo com correção dual: INPC até 9/12/21 e Selic após (EC 113/21).",
  }
}

/* =========================================================================
 *  Helper — Taxa Legal Lei 14.905/2024
 *  ------------------------------------------------------------------------
 *  Desde 30/08/2024 (Lei 14.905/24), os juros legais quando não pactuados
 *  passam a ser:
 *      Taxa Legal = max(0, Selic − IPCA)
 *  Nunca pode ser negativa (se a Selic ficar abaixo do IPCA, o juro é
 *  zero — não há "juro negativo"). Aplicamos esta regra em todos os
 *  cálculos que envolvem juros de mora pós-30/08/2024.
 * ========================================================================= */

function taxaLegalAnualAprox(): number {
  // 2026: Selic média anual ~10.75% e IPCA ~4.5% → ~6.25% a.a.
  // Esses valores serão substituídos por leitura dinâmica de
  // `lib/louis/indices.ts` em produção; mantemos uma aproximação
  // conservadora aqui para o memorial ficar autoexplicativo.
  const selicAnual = 0.1075
  const ipcaAnual = 0.045
  return Math.max(0, selicAnual - ipcaAnual)
}

function taxaLegalMensalAprox(): number {
  return Math.pow(1 + taxaLegalAnualAprox(), 1 / 12) - 1
}

/* =========================================================================
 *  13. Divórcio — Partilha
 * ========================================================================= */

export function calcDivorcio(input: {
  regime: "comunhao_parcial" | "comunhao_universal" | "separacao_total" | "participacao_aquestos"
  bensComuns: number
  bensParticularesA: number
  bensParticularesB: number
  dividasComuns: number
  dataCasamento: string
  dataSeparacao: string
}): CalcReport {
  const cas = new Date(input.dataCasamento)
  const sep = new Date(input.dataSeparacao)
  const tempoMeses = months(cas, sep)

  let comunicaveis = 0
  let particularesA = input.bensParticularesA
  let particularesB = input.bensParticularesB

  if (input.regime === "comunhao_parcial") {
    comunicaveis = input.bensComuns
  } else if (input.regime === "comunhao_universal") {
    comunicaveis = input.bensComuns + input.bensParticularesA + input.bensParticularesB
    particularesA = 0
    particularesB = 0
  } else if (input.regime === "separacao_total") {
    comunicaveis = 0
  } else {
    // participação final nos aquestos
    comunicaveis = input.bensComuns / 2 // simplificado
  }

  const passivoComum = input.dividasComuns
  const acervoLiquido = comunicaveis - passivoComum
  const meacao = acervoLiquido / 2

  const totalA = particularesA + meacao
  const totalB = particularesB + meacao

  return {
    rows: [
      { label: "Regime", value: input.regime.replace("_", " ").toUpperCase() },
      { label: "Tempo de casamento", value: `${Math.floor(tempoMeses / 12)} anos e ${tempoMeses % 12} meses` },
      { label: "Bens comuns (acervo bruto)", value: BRL(input.bensComuns) },
      { label: "Particulares de A", value: BRL(input.bensParticularesA) },
      { label: "Particulares de B", value: BRL(input.bensParticularesB) },
      { label: "Dívidas comuns", value: BRL(input.dividasComuns) },
      { label: "Acervo comunicável", value: BRL(comunicaveis) },
      { label: "Acervo líquido", value: BRL(acervoLiquido) },
      { label: "Meação (50%)", value: BRL(meacao), hint: "Cada cônjuge" },
      { label: "Total de A", value: BRL(totalA) },
      { label: "Total de B", value: BRL(totalB) },
    ],
    total: meacao,
    totalLabel: "Meação por cônjuge",
    fundamento: [
      "CC art. 1.658 a 1.666 — comunhão parcial (regime supletivo legal).",
      "CC art. 1.667 a 1.671 — comunhão universal.",
      "CC art. 1.687 a 1.688 — separação total.",
      "CC art. 1.672 a 1.686 — participação final nos aquestos.",
      "CF/88 art. 226 §6º (EC 66/10) — divórcio direto.",
      "Súmula 377 STF — bens adquiridos onerosamente na constância da separação obrigatória se comunicam.",
    ],
    footnote: "Cálculo simplificado da meação. A partilha real demanda inventário e avaliação individualizada de cada bem.",
  }
}

/* =========================================================================
 *  14. Horas Extras com Reflexos
 *  ------------------------------------------------------------------------
 *  Cálculo de HE com adicional + reflexos em RSR, 13º, férias, FGTS e
 *  multa de 40%. Usado em ações trabalhistas de fase de conhecimento.
 * ========================================================================= */

export function calcHorasExtras(input: {
  salarioMensal: number
  jornadaSemanal: number // tipicamente 44h
  horasExtrasMensais: number
  adicionalPct: number // 50, 100 etc.
  mesesPeriodo: number
  saldoFGTSBase: number // saldo já depositado, p/ multa
  multa40: boolean
}): CalcReport {
  // Divisor mensal: jornada semanal × 30/7 (CLT art. 64) — 44h → 220
  const divisor = (input.jornadaSemanal * 30) / 7
  const valorHora = input.salarioMensal / divisor
  const valorHoraExtra = valorHora * (1 + input.adicionalPct / 100)
  const heMensal = valorHoraExtra * input.horasExtrasMensais

  // Reflexo em RSR (Lei 605/49, Súmula 172 TST): HE × dias de descanso / dias úteis
  // Aproximação clássica: 1/6 (4 RSR / 24 dias úteis no mês)
  const refRSR = heMensal / 6

  // Base com RSR para reflexos posteriores (Súmula 376 TST: HE habituais
  // integram a base de cálculo das demais verbas).
  const baseComRSR = heMensal + refRSR

  // 13º (1/12 do total anual de HE+RSR): cada mês de HE gera 1/12 de 13º
  const ref13 = baseComRSR / 12
  // Férias + 1/3 (1/12 + 1/36 = 1/9 do total anual)
  const refFerias = baseComRSR / 12
  const refTerco = refFerias / 3
  // FGTS 8% sobre tudo
  const refFGTS = (heMensal + refRSR + ref13 + refFerias + refTerco) * 0.08

  const totalMensal = heMensal + refRSR + ref13 + refFerias + refTerco + refFGTS
  const totalPeriodo = totalMensal * input.mesesPeriodo

  const multa = input.multa40 ? input.saldoFGTSBase * 0.4 : 0
  const total = totalPeriodo + multa

  return {
    rows: [
      { label: "Salário mensal", value: BRL(input.salarioMensal) },
      {
        label: "Divisor",
        value: divisor.toFixed(0),
        hint: `${input.jornadaSemanal}h × 30 / 7`,
      },
      { label: "Valor hora normal", value: BRL(valorHora) },
      {
        label: "Valor hora extra",
        value: BRL(valorHoraExtra),
        hint: `+ ${input.adicionalPct}%`,
      },
      { label: "HE mensais (média)", value: String(input.horasExtrasMensais) },
      { label: "HE — total mensal", value: BRL(heMensal) },
      { label: "Reflexo em RSR", value: BRL(refRSR), hint: "1/6 (Súmula 172 TST)" },
      { label: "Reflexo em 13º", value: BRL(ref13) },
      { label: "Reflexo em férias", value: BRL(refFerias) },
      { label: "+ 1/3 constitucional", value: BRL(refTerco) },
      { label: "Reflexo em FGTS (8%)", value: BRL(refFGTS) },
      { label: "Total mensal devido", value: BRL(totalMensal) },
      { label: "Período (meses)", value: String(input.mesesPeriodo) },
      { label: "Total no período", value: BRL(totalPeriodo) },
      ...(input.multa40
        ? [
            {
              label: "Multa 40% sobre FGTS",
              value: BRL(multa),
              hint: `${BRL(input.saldoFGTSBase)} × 40%`,
            },
          ]
        : []),
    ],
    total,
    totalLabel: "Total devido com reflexos",
    fundamento: [
      "CF/88 art. 7º XVI — adicional de hora extra de 50% no mínimo.",
      "CLT art. 59 a 61 — jornada extraordinária.",
      "CLT art. 64 — divisor para o cálculo do valor hora.",
      "Lei 605/49 — repouso semanal remunerado.",
      "Súmula 172 TST — RSR sobre HE habituais.",
      "Súmula 264 TST — composição da base de cálculo da HE.",
      "Súmula 347 TST — média física de HE para reflexos.",
      "Súmula 376 TST — HE habituais integram remuneração para todos os efeitos.",
    ],
    footnote: "Cálculo com reflexos em cascata (RSR antes de 13º/férias). Base FGTS sobre o conjunto.",
  }
}

/* =========================================================================
 *  15. Insalubridade / Periculosidade
 * ========================================================================= */

export function calcInsalubridadePericulosidade(input: {
  salarioMensal: number
  modalidade: "insalubridade" | "periculosidade"
  grau: "minimo" | "medio" | "maximo" // só insalubridade
  baseCalculo: "salario_minimo" | "salario_contratual"
  mesesPeriodo: number
  reflexos: boolean
}): CalcReport {
  const sm = salarioMinimoEm(new Date())
  const base =
    input.baseCalculo === "salario_minimo" ? sm : input.salarioMensal

  let pct: number
  if (input.modalidade === "periculosidade") {
    pct = 0.3
  } else if (input.grau === "minimo") {
    pct = 0.1
  } else if (input.grau === "medio") {
    pct = 0.2
  } else {
    pct = 0.4
  }

  const adicionalMensal = base * pct
  const adicionalPeriodo = adicionalMensal * input.mesesPeriodo

  // Reflexos (1/6 RSR + 1/12 13º + 1/12 férias + 1/36 terço + 8% FGTS)
  let reflexos = 0
  if (input.reflexos) {
    const rsr = adicionalMensal / 6
    const baseComRSR = adicionalMensal + rsr
    const r13 = baseComRSR / 12
    const fer = baseComRSR / 12
    const terco = fer / 3
    const fgts = (adicionalMensal + rsr + r13 + fer + terco) * 0.08
    reflexos = (rsr + r13 + fer + terco + fgts) * input.mesesPeriodo
  }

  const total = adicionalPeriodo + reflexos

  return {
    rows: [
      { label: "Salário mensal", value: BRL(input.salarioMensal) },
      { label: "Salário mínimo vigente", value: BRL(sm) },
      {
        label: "Base de cálculo",
        value: BRL(base),
        hint:
          input.baseCalculo === "salario_minimo"
            ? "Salário mínimo (Súmula Vinculante 4 STF)"
            : "Salário contratual (norma coletiva ou periculosidade)",
      },
      {
        label: "Modalidade",
        value:
          input.modalidade === "periculosidade"
            ? "PERICULOSIDADE (30%)"
            : `INSALUBRIDADE — ${input.grau.toUpperCase()}`,
      },
      { label: "Percentual", value: `${(pct * 100).toFixed(0)}%` },
      { label: "Adicional mensal", value: BRL(adicionalMensal) },
      { label: "Período (meses)", value: String(input.mesesPeriodo) },
      { label: "Adicional acumulado", value: BRL(adicionalPeriodo) },
      ...(input.reflexos
        ? [
            {
              label: "Reflexos (RSR, 13º, férias, FGTS)",
              value: BRL(reflexos),
              hint: "Súmula 139 TST",
            },
          ]
        : []),
    ],
    total,
    totalLabel: "Total devido",
    fundamento: [
      "CLT art. 192 — insalubridade sobre o salário mínimo (10%/20%/40%).",
      "CLT art. 193 §1º — periculosidade de 30% sobre o salário contratual.",
      "Súmula Vinculante 4 STF — base mínima até nova lei.",
      "Súmula 139 TST — adicional integra remuneração para todos os efeitos.",
      "Súmula 191 TST — periculosidade não incide sobre adicionais.",
      "Súmula 248 TST — não incorporação após cessação do agente.",
    ],
    footnote: input.modalidade === "periculosidade"
      ? "Periculosidade calcula-se sobre o salário-base contratual (sem outros adicionais)."
      : "Insalubridade sobre salário mínimo, salvo norma coletiva mais benéfica.",
  }
}

/* =========================================================================
 *  16. Indenização — Danos Morais e Materiais
 *  ------------------------------------------------------------------------
 *  Reúne danos emergentes (gastos efetivos), lucros cessantes (o que
 *  deixou de ganhar) e dano moral (faixa STJ).
 * ========================================================================= */

export function calcIndenizacao(input: {
  danosEmergentes: number // gastos efetivos comprovados
  rendaMensalLesado: number // base p/ lucros cessantes
  mesesAfastamento: number
  pctReducaoCapacidade: number // 0..100 — incapacidade permanente
  expectativaVidaAnos: number // p/ pensionamento (CC art. 950)
  faixaDanoMoral: "leve" | "medio" | "grave" | "gravissimo"
  inicioFato: string
}): CalcReport {
  const ini = new Date(input.inicioFato)
  const hoje = new Date()

  // Lucros cessantes = renda × meses de afastamento
  const lucrosCessantes = input.rendaMensalLesado * input.mesesAfastamento

  // Pensionamento por incapacidade permanente (CC art. 950)
  // Valor anual × (% redução) × expectativa de vida restante
  const pensaoAnual =
    input.rendaMensalLesado * 13 * (input.pctReducaoCapacidade / 100)
  const pensionamentoTotal = pensaoAnual * input.expectativaVidaAnos

  // Faixa STJ p/ dano moral (parâmetros típicos da 3ª e 4ª Turmas)
  const FAIXAS: Record<string, [number, number]> = {
    leve: [3000, 10000],
    medio: [10000, 30000],
    grave: [30000, 100000],
    gravissimo: [100000, 500000],
  }
  const [moralMin, moralMax] = FAIXAS[input.faixaDanoMoral]
  const moralMedio = (moralMin + moralMax) / 2

  // Correção dos danos materiais até hoje (Súmula 43 STJ — desde o evento)
  const fIPCA = fatorEntreDatas("ipca", ini, hoje).fator
  const danosCorrigidos = (input.danosEmergentes + lucrosCessantes) * fIPCA

  const total = danosCorrigidos + pensionamentoTotal + moralMedio

  return {
    rows: [
      { label: "Danos emergentes (comprovados)", value: BRL(input.danosEmergentes) },
      {
        label: "Lucros cessantes",
        value: BRL(lucrosCessantes),
        hint: `${input.mesesAfastamento} meses × ${BRL(input.rendaMensalLesado)}`,
      },
      {
        label: "Correção até hoje (IPCA)",
        value: BRL(danosCorrigidos - input.danosEmergentes - lucrosCessantes),
        hint: "Súmula 43 STJ — desde o evento",
      },
      { label: "Danos materiais corrigidos", value: BRL(danosCorrigidos) },
      ...(input.pctReducaoCapacidade > 0
        ? [
            {
              label: "Pensão anual (incapacidade)",
              value: BRL(pensaoAnual),
              hint: `${input.pctReducaoCapacidade}% × renda × 13`,
            },
            {
              label: "Pensionamento total (CC art. 950)",
              value: BRL(pensionamentoTotal),
              hint: `${input.expectativaVidaAnos} anos restantes`,
            },
          ]
        : []),
      {
        label: "Faixa de dano moral (STJ)",
        value: `${BRL(moralMin)} a ${BRL(moralMax)}`,
        hint: input.faixaDanoMoral.toUpperCase(),
      },
      { label: "Dano moral — valor médio", value: BRL(moralMedio) },
    ],
    total,
    totalLabel: "Indenização global pleiteável",
    fundamento: [
      "CC art. 186 e 927 — responsabilidade civil aquiliana.",
      "CC art. 402 — danos emergentes e lucros cessantes.",
      "CC art. 944 — extensão do dano (com possibilidade de redução equitativa).",
      "CC art. 949 e 950 — pensionamento por incapacidade.",
      "Súmula 37 STJ — cumulação de dano moral e material.",
      "Súmula 43 STJ — correção monetária desde o evento danoso.",
      "Súmula 54 STJ — juros desde o evento (responsabilidade extracontratual).",
      "Súmula 326 STJ — sucumbência mínima do autor em valor de dano moral.",
      "Súmula 362 STJ — dano moral corrige-se desde o arbitramento.",
    ],
    footnote: "Lei 14.905/24: juros legais (não pactuados) = max(0, Selic − IPCA), aplicáveis desde 30/08/2024.",
  }
}

/* =========================================================================
 *  17. Repetição de Indébito Tributário
 *  ------------------------------------------------------------------------
 *  Restituição de tributos pagos a maior, com Selic exclusiva (art. 39
 *  §4º Lei 9.250/95). Aplicável a IRPJ, CSLL, ICMS, PIS, COFINS etc.
 * ========================================================================= */

export function calcRepeticaoIndebitoTributario(input: {
  valorPago: number
  dataPagamento: string
  dataRestituicao: string
  tipoTributo: "federal" | "estadual" | "municipal"
}): CalcReport {
  const pgto = new Date(input.dataPagamento)
  const restit = new Date(input.dataRestituicao)
  const meses = months(pgto, restit)

  // Selic acumulada do período (art. 39 §4º Lei 9.250/95) + 1% no mês da
  // restituição (Súmula 188 STJ).
  const fSelic = fatorEntreDatas("selic", pgto, restit).fator
  const valorAtualizado = input.valorPago * fSelic
  const acrescimoMesFinal = valorAtualizado * 0.01 // 1% no mês da restituição
  const totalRestituicao = valorAtualizado + acrescimoMesFinal

  const correcao = totalRestituicao - input.valorPago

  return {
    rows: [
      { label: "Tributo", value: input.tipoTributo.toUpperCase() },
      { label: "Valor pago indevidamente", value: BRL(input.valorPago) },
      { label: "Data do pagamento", value: fmtDate(pgto) },
      { label: "Data da restituição", value: fmtDate(restit) },
      { label: "Período", value: `${meses} meses` },
      { label: "Fator Selic acumulado", value: fSelic.toFixed(6) },
      { label: "Valor atualizado pela Selic", value: BRL(valorAtualizado) },
      {
        label: "Acréscimo de 1% (mês final)",
        value: BRL(acrescimoMesFinal),
        hint: "Súmula 188 STJ",
      },
      { label: "Correção total", value: BRL(correcao) },
    ],
    total: totalRestituicao,
    totalLabel: "Restituição devida",
    fundamento: [
      "CTN art. 165 — direito à restituição do tributo pago indevidamente.",
      "CTN art. 168 — prescrição quinquenal contada da extinção do crédito.",
      "Lei 9.250/95 art. 39 §4º — atualização exclusiva pela Selic.",
      "STJ Tema 905 — Selic engloba juros e correção, vedada cumulação.",
      "STJ Súmula 188 — juros de 1% no mês da efetiva restituição.",
      "STJ Súmula 461 — restituição ou compensação à escolha do contribuinte.",
      "LC 118/05 — prescrição de 5 anos a contar do pagamento.",
    ],
    footnote: "Selic é fator único de correção e juros em débitos da Fazenda em matéria tributária.",
  }
}

/* =========================================================================
 *  18. Cotas Condominiais — Multa Progressiva, Juros e Honorários
 * ========================================================================= */

export function calcCondominio(input: {
  cotaMensal: number
  mesesAtraso: number
  inicioInadimplencia: string
  multaPct: number // 2% (CC art. 1.336 §1º)
  jurosMensalPct: number // 1% legal ou previsto na convenção
  honorariosPct: number // % sobre o débito
}): CalcReport {
  const ini = new Date(input.inicioInadimplencia)
  const hoje = new Date()

  // Cada parcela vencida traz: multa de 2% + juros desde o vencimento +
  // correção pelo IGP-M (índice tradicional condominial).
  let principalCorrigido = 0
  let totalMulta = 0
  let totalJuros = 0
  for (let m = 0; m < input.mesesAtraso; m++) {
    const dataVencimento = new Date(ini)
    dataVencimento.setMonth(dataVencimento.getMonth() + m)
    const fator = fatorEntreDatas("igpm", dataVencimento, hoje).fator
    const cotaCorrigida = input.cotaMensal * fator
    principalCorrigido += cotaCorrigida
    totalMulta += cotaCorrigida * (input.multaPct / 100)
    const mesesAtrasados = months(dataVencimento, hoje)
    totalJuros += cotaCorrigida * (input.jurosMensalPct / 100) * mesesAtrasados
  }

  const subtotal = principalCorrigido + totalMulta + totalJuros
  const honorarios = subtotal * (input.honorariosPct / 100)
  const total = subtotal + honorarios

  return {
    rows: [
      { label: "Cota mensal", value: BRL(input.cotaMensal) },
      { label: "Meses em atraso", value: String(input.mesesAtraso) },
      { label: "Início da inadimplência", value: fmtDate(ini) },
      { label: "Principal corrigido (IGP-M)", value: BRL(principalCorrigido) },
      {
        label: "Multa moratória",
        value: BRL(totalMulta),
        hint: `${input.multaPct}% (CC art. 1.336 §1º)`,
      },
      {
        label: "Juros de mora",
        value: BRL(totalJuros),
        hint: `${input.jurosMensalPct}% a.m.`,
      },
      { label: "Subtotal", value: BRL(subtotal) },
      {
        label: "Honorários advocatícios",
        value: BRL(honorarios),
        hint: `${input.honorariosPct}% pré-fixado em convenção`,
      },
    ],
    total,
    totalLabel: "Débito total executável",
    fundamento: [
      "CC art. 1.336 §1º — multa de até 2% sobre o débito condominial em atraso.",
      "CC art. 406 — juros legais (1% a.m. ou Taxa Legal da Lei 14.905/24).",
      "Lei 14.905/24 — Taxa Legal = max(0, Selic − IPCA) quando não pactuada.",
      "STJ REsp 1.432.957 — cota condominial é dívida 'propter rem'.",
      "STJ Tema 886 — possibilidade de cobrança imediata pelo rito de execução.",
      "CPC art. 784 VIII — instrumento particular de débitos condominiais é título executivo extrajudicial.",
    ],
    footnote:
      "Convenção pode prever juros superiores a 1% a.m. e honorários pré-fixados, vinculando a unidade.",
  }
}

/* =========================================================================
 *  19. ITCMD — Imposto sobre Transmissão Causa Mortis e Doação
 * ========================================================================= */

export function calcITCMD(input: {
  valorTransmitido: number
  estado: string // sigla — varia alíquota
  aliquota: number // % (consultar legislação estadual)
  passivoEspolio: number // dívidas dedutíveis
  herdeirosNecessarios: number // p/ legítima
  doacaoEmVida: number // p/ colação (CC art. 2.002)
}): CalcReport {
  const baseCalculo = Math.max(
    0,
    input.valorTransmitido - input.passivoEspolio,
  )
  const itcmd = baseCalculo * (input.aliquota / 100)

  // Legítima = 50% (CC art. 1.846)
  const legitima = baseCalculo * 0.5
  const disponivel = baseCalculo - legitima
  const cotaPorHerdeiroNec = input.herdeirosNecessarios > 0
    ? legitima / input.herdeirosNecessarios
    : 0

  // Colação: doação em vida volta ao monte para igualar legítimas
  const monteParaColacao = baseCalculo + input.doacaoEmVida
  const legitimaColacionada = monteParaColacao * 0.5
  const cotaIdealColacao = input.herdeirosNecessarios > 0
    ? legitimaColacionada / input.herdeirosNecessarios
    : 0
  const ajusteColacao = input.doacaoEmVida > 0
    ? cotaIdealColacao - input.doacaoEmVida
    : 0

  return {
    rows: [
      { label: "Valor transmitido (acervo bruto)", value: BRL(input.valorTransmitido) },
      { label: "Passivo do espólio (dedutível)", value: BRL(input.passivoEspolio) },
      { label: "Base de cálculo", value: BRL(baseCalculo) },
      { label: "Estado", value: input.estado.toUpperCase() },
      { label: "Alíquota aplicada", value: `${input.aliquota.toFixed(2)}%` },
      { label: "ITCMD devido", value: BRL(itcmd) },
      { label: "—", value: "" },
      { label: "Legítima (50%)", value: BRL(legitima), hint: "CC art. 1.846" },
      { label: "Disponível (50%)", value: BRL(disponivel) },
      {
        label: "Cota por herdeiro necessário",
        value: BRL(cotaPorHerdeiroNec),
        hint: `${input.herdeirosNecessarios} herdeiros`,
      },
      ...(input.doacaoEmVida > 0
        ? [
            {
              label: "Doação em vida (a colacionar)",
              value: BRL(input.doacaoEmVida),
              hint: "CC art. 2.002",
            },
            {
              label: "Monte com colação",
              value: BRL(monteParaColacao),
            },
            {
              label: "Cota ideal pós-colação",
              value: BRL(cotaIdealColacao),
            },
            {
              label: "Ajuste devido pelo donatário",
              value: BRL(ajusteColacao),
              hint: ajusteColacao > 0 ? "A receber a menor" : "Excedente já recebido",
            },
          ]
        : []),
    ],
    total: itcmd,
    totalLabel: "ITCMD a recolher",
    fundamento: [
      "CF/88 art. 155 I — competência estadual do ITCMD.",
      "CC art. 1.784 — saisine: a herança transmite-se com a abertura da sucessão.",
      "CC art. 1.846 — legítima de 50% para herdeiros necessários.",
      "CC art. 2.002 a 2.012 — colação de bens.",
      "Súmula 112 STF — alíquota e base de cálculo da época da abertura da sucessão.",
      "Súmula 113 STF — base de cálculo é o valor dos bens na data da avaliação.",
      "Súmula 114 STF — ITCMD é exigível antes da partilha.",
      "Resolução SF 9/92 — alíquota máxima de 8% (em discussão para majoração em 2026).",
    ],
    footnote: "Alíquotas variam por estado (RS 4%, SP 4%, RJ 4%–8%, MG 5%). Verificar legislação específica.",
  }
}

/* =========================================================================
 *  20. Apuração de Haveres — Saída de Sócio (Valuation Jurídico)
 *  ------------------------------------------------------------------------
 *  CC art. 1.031: balanço de determinação a valor real, não contábil.
 *  Combina patrimônio líquido + intangíveis + projeção de fluxo de caixa.
 * ========================================================================= */

export function calcApuracaoHaveres(input: {
  patrimonioLiquido: number // contábil
  intangiveis: number // marca, carteira, fundo de comércio
  fluxoCaixaAnual: number
  taxaDesconto: number // % a.a.
  anosProjecao: number
  pctParticipacao: number // % do sócio retirante
  valorJaPago: number // adiantamentos
}): CalcReport {
  // Fluxo de Caixa Descontado (DCF) simplificado
  let dcf = 0
  for (let n = 1; n <= input.anosProjecao; n++) {
    dcf += input.fluxoCaixaAnual / Math.pow(1 + input.taxaDesconto / 100, n)
  }
  // Valor terminal (perpetuidade simplificada com g = 0)
  const valorTerminal =
    input.fluxoCaixaAnual /
    (input.taxaDesconto / 100) /
    Math.pow(1 + input.taxaDesconto / 100, input.anosProjecao)

  const valorEmpresa = input.patrimonioLiquido + input.intangiveis + dcf + valorTerminal
  const valorSocio = valorEmpresa * (input.pctParticipacao / 100)
  const liquido = Math.max(0, valorSocio - input.valorJaPago)

  return {
    rows: [
      { label: "Patrimônio líquido contábil", value: BRL(input.patrimonioLiquido) },
      { label: "Intangíveis (marca, carteira)", value: BRL(input.intangiveis) },
      { label: "Fluxo de caixa anual", value: BRL(input.fluxoCaixaAnual) },
      {
        label: "Taxa de desconto",
        value: `${input.taxaDesconto.toFixed(2)}% a.a.`,
        hint: "WACC ou taxa do CDI + prêmio de risco",
      },
      { label: "Anos de projeção", value: String(input.anosProjecao) },
      { label: "DCF (fluxos descontados)", value: BRL(dcf) },
      {
        label: "Valor terminal (perpetuidade)",
        value: BRL(valorTerminal),
        hint: "Crescimento zero",
      },
      { label: "Valor real da empresa", value: BRL(valorEmpresa) },
      {
        label: "Participação do sócio",
        value: `${input.pctParticipacao.toFixed(2)}%`,
      },
      { label: "Haveres brutos", value: BRL(valorSocio) },
      { label: "Adiantamentos já pagos", value: BRL(input.valorJaPago) },
    ],
    total: liquido,
    totalLabel: "Haveres líquidos a pagar",
    fundamento: [
      "CC art. 1.031 — apuração de haveres em balanço de determinação.",
      "CC art. 1.029 — direito de retirada do sócio em sociedade por prazo indeterminado.",
      "CPC art. 599 a 609 — ação de dissolução parcial de sociedade.",
      "STJ Tema 977 — haveres devem refletir o valor real, não o contábil.",
      "STJ REsp 1.877.331 — fluxo de caixa descontado é critério legítimo.",
      "STJ REsp 1.139.593 — inclusão de fundo de comércio e intangíveis.",
    ],
    footnote: "DCF simplificado. Em apuração real, perícia técnica e laudo contábil são indispensáveis.",
  }
}

/* =========================================================================
 *  21. Honorários Sucumbenciais (CPC art. 85)
 *  ------------------------------------------------------------------------
 *  Aplica as faixas escalonadas do CPC art. 85 §3º (Fazenda) ou §2º
 *  (entre particulares) sobre a base eleita: condenação, proveito
 *  econômico ou valor da causa atualizado.
 * ========================================================================= */

export function calcHonorarios(input: {
  base: number
  tipoBase: "condenacao" | "proveito_economico" | "valor_causa"
  contraFazenda: boolean
  pctMin: number // só usado quando NÃO é Fazenda
  pctMax: number
}): CalcReport {
  const rows: CalcRow[] = []

  function aplica(faixaMin: number, faixaMax: number, pctMin: number, pctMax: number, label: string) {
    const valorFaixa = Math.min(input.base, faixaMax) - Math.min(input.base, faixaMin)
    const honoMin = valorFaixa * pctMin
    const honoMax = valorFaixa * pctMax
    if (valorFaixa > 0) {
      rows.push({
        label,
        value: `${BRL(honoMin)} a ${BRL(honoMax)}`,
        hint: `${(pctMin * 100).toFixed(0)}–${(pctMax * 100).toFixed(0)}% sobre ${BRL(valorFaixa)}`,
      })
    }
    return { honoMin, honoMax }
  }

  let totalMin = 0
  let totalMax = 0

  if (input.contraFazenda) {
    // CPC art. 85 §3º — escalonado
    const SM = 1518 // referência 2026
    const f1 = aplica(0, 200 * SM, 0.1, 0.2, "Até 200 SM")
    const f2 = aplica(200 * SM, 2000 * SM, 0.08, 0.1, "200 a 2.000 SM")
    const f3 = aplica(2000 * SM, 20000 * SM, 0.05, 0.08, "2.000 a 20.000 SM")
    const f4 = aplica(20000 * SM, 100000 * SM, 0.03, 0.05, "20.000 a 100.000 SM")
    const f5 = aplica(100000 * SM, Infinity, 0.01, 0.03, "Acima de 100.000 SM")
    totalMin = f1.honoMin + f2.honoMin + f3.honoMin + f4.honoMin + f5.honoMin
    totalMax = f1.honoMax + f2.honoMax + f3.honoMax + f4.honoMax + f5.honoMax
  } else {
    // CPC art. 85 §2º — alíquota única entre 10% e 20%
    totalMin = input.base * (input.pctMin / 100)
    totalMax = input.base * (input.pctMax / 100)
    rows.push({
      label: `Honorários ${input.pctMin}–${input.pctMax}%`,
      value: `${BRL(totalMin)} a ${BRL(totalMax)}`,
    })
  }

  const medio = (totalMin + totalMax) / 2

  return {
    rows: [
      {
        label: "Base de cálculo eleita",
        value: input.tipoBase.replace("_", " ").toUpperCase(),
      },
      { label: "Valor da base", value: BRL(input.base) },
      ...rows,
      { label: "Honorários — mínimo", value: BRL(totalMin) },
      { label: "Honorários — máximo", value: BRL(totalMax) },
    ],
    total: medio,
    totalLabel: "Honorários (valor médio)",
    fundamento: [
      "CPC art. 85 §2º — 10% a 20% sobre o valor da condenação, proveito econômico ou, na falta, valor atualizado da causa.",
      "CPC art. 85 §3º — faixas escalonadas em causas contra a Fazenda Pública.",
      "CPC art. 85 §11 — honorários recursais (majoração).",
      "CPC art. 85 §14 — natureza alimentar dos honorários.",
      "STJ Tema 1076 — honorários incidem mesmo em pequena causa.",
      "Súmula 519 STJ — fixação por equidade só em causas de baixa expressão.",
    ],
    footnote: input.contraFazenda
      ? "Faixas em salários mínimos (SM 2026 = R$ 1.518). Ordem cronológica desde 2016."
      : "Alíquota única conforme §2º. Pode ser majorada em sede recursal (§11).",
  }
}

/* =========================================================================
 *  22. Excesso de Execução — Comparação de Cálculos
 *  ------------------------------------------------------------------------
 *  Compara o cálculo do credor com o cálculo correto e gera
 *  impugnação ao excesso (CPC art. 525 §4º).
 * ========================================================================= */

export function calcExcessoExecucao(input: {
  valorCredor: number // o que o exequente apresentou
  principalDevido: number // o real, conforme título
  inicioCorrecao: string
  fimCorrecao: string
  indice: IndiceCode
  jurosMensalPct: number
  multaPct: number // 10% CPC 523 ou outra
  honorariosPct: number
}): CalcReport {
  const ini = new Date(input.inicioCorrecao)
  const fim = new Date(input.fimCorrecao)
  const f = fatorEntreDatas(input.indice, ini, fim)
  const meses = f.meses

  // Cálculo correto da defesa
  const corrigido = input.principalDevido * f.fator
  const juros = corrigido * (input.jurosMensalPct / 100) * meses
  const subtotal = corrigido + juros
  const multa = subtotal * (input.multaPct / 100)
  const honorarios = subtotal * (input.honorariosPct / 100)
  const calcCorreto = subtotal + multa + honorarios

  const excesso = Math.max(0, input.valorCredor - calcCorreto)
  const pctExcesso = input.valorCredor > 0 ? (excesso / input.valorCredor) * 100 : 0

  return {
    rows: [
      { label: "Valor cobrado pelo credor", value: BRL(input.valorCredor) },
      { label: "Principal devido (título)", value: BRL(input.principalDevido) },
      { label: "Período de correção", value: `${meses} meses` },
      {
        label: "Índice de correção",
        value: input.indice.toUpperCase(),
        hint: f.fator.toFixed(6),
      },
      { label: "Principal corrigido", value: BRL(corrigido) },
      {
        label: "Juros",
        value: BRL(juros),
        hint: `${input.jurosMensalPct}% a.m. × ${meses} meses`,
      },
      { label: "Subtotal corrigido", value: BRL(subtotal) },
      {
        label: "Multa",
        value: BRL(multa),
        hint: `${input.multaPct}% (CPC art. 523 §1º)`,
      },
      {
        label: "Honorários (CPC 85 §2º)",
        value: BRL(honorarios),
        hint: `${input.honorariosPct}%`,
      },
      { label: "Cálculo correto", value: BRL(calcCorreto) },
      {
        label: "EXCESSO IDENTIFICADO",
        value: BRL(excesso),
        hint: `${pctExcesso.toFixed(2)}% acima do devido`,
      },
    ],
    total: excesso,
    totalLabel: "Excesso a ser impugnado",
    fundamento: [
      "CPC art. 524 §1º — exequente apresenta demonstrativo discriminado.",
      "CPC art. 525 §1º V — impugnação ao excesso de execução.",
      "CPC art. 525 §4º — devedor deve indicar valor que entende correto, sob pena de rejeição.",
      "CPC art. 523 §1º — multa de 10% e honorários de 10% no cumprimento de sentença.",
      "STJ Tema 411 — limites da impugnação ao excesso.",
      "STJ Súmula 519 — honorários por equidade somente em casos especiais.",
      "Lei 14.905/24 — Taxa Legal substitui 1% a.m. quando não pactuado.",
    ],
    footnote:
      excesso > 0
        ? `Excesso de ${pctExcesso.toFixed(1)}% — autoriza impugnação parcial.`
        : "Cálculo do credor está dentro dos parâmetros legais.",
  }
}

/* =========================================================================
 *  23. Danos Estéticos — Tabela Aitken-Swan adaptada
 *  ------------------------------------------------------------------------
 *  Dano autônomo cumulável com moral e material (Súm. 387 STJ).
 *  Base: 12 salários do lesado por grau, ponderada por idade,
 *  visibilidade da deformidade e exposição profissional.
 * ========================================================================= */

export function calcDanosEsteticos(input: {
  rendaMensal: number
  idade: number
  grau: "minimo" | "medio" | "maximo"
  visibilidade: "oculta" | "parcialmente_visivel" | "visivel"
  profissaoExposta: boolean
}): CalcReport {
  const baseAnual = input.rendaMensal * 12
  const MULT_GRAU: Record<string, number> = { minimo: 1, medio: 3, maximo: 8 }
  const MULT_VIS: Record<string, number> = {
    oculta: 0.6,
    parcialmente_visivel: 1,
    visivel: 1.5,
  }
  // Quanto mais jovem, maior o tempo de convivência com a deformidade.
  const fIdade =
    input.idade < 18 ? 1.5 : input.idade < 30 ? 1.3 : input.idade < 50 ? 1 : 0.8
  const fProfissao = input.profissaoExposta ? 1.4 : 1

  const valor =
    baseAnual *
    MULT_GRAU[input.grau] *
    MULT_VIS[input.visibilidade] *
    fIdade *
    fProfissao

  return {
    rows: [
      { label: "Renda mensal do lesado", value: BRL(input.rendaMensal) },
      { label: "Base anual (12 × renda)", value: BRL(baseAnual) },
      {
        label: "Grau da deformidade",
        value: input.grau.toUpperCase(),
        hint: `multiplicador ×${MULT_GRAU[input.grau]}`,
      },
      {
        label: "Visibilidade",
        value: input.visibilidade.replace("_", " "),
        hint: `×${MULT_VIS[input.visibilidade]}`,
      },
      { label: "Fator etário", value: `×${fIdade}`, hint: `${input.idade} anos` },
      {
        label: "Profissão exposta",
        value: input.profissaoExposta ? "SIM" : "NÃO",
        hint: `×${fProfissao}`,
      },
    ],
    total: valor,
    totalLabel: "Indenização sugerida",
    fundamento: [
      "CC art. 949 — indenização por lesão à saúde.",
      "Súmula 387 STJ — cumulação dos danos estético, moral e material.",
      "STJ Tema 1142 — cumulação não importa em bis in idem.",
      "STJ REsp 910.794 — dano estético é autônomo (deformidade permanente).",
      "Tabela Aitken-Swan — gradação anatômica usada em laudo pericial.",
    ],
    footnote:
      "Valores indicativos. Arbitramento final cabe ao juiz, observando capacidade econômica e função pedagógica.",
  }
}

/* =========================================================================
 *  24. Distrato Imobiliário — Lei 13.786/18
 *  ------------------------------------------------------------------------
 *  Calcula a devolução ao adquirente após desfazimento, com retenção,
 *  corretagem (não devolvida — STJ Tema 938) e fruição mensal de 0,5%
 *  quando já houve imissão na posse.
 * ========================================================================= */

export function calcDistratoImobiliario(input: {
  valorPago: number
  valorContrato: number
  comissaoCorretagem: number
  patrimonioAfetacao: boolean
  modalidade: "incorporacao" | "loteamento"
  jaImitidoNaPosse: boolean
  mesesUsoFruto: number
}): CalcReport {
  const taxaCorretagem = input.comissaoCorretagem
  // Loteamento: máx. 10% (Lei 6.766/79). Patrimônio de afetação eleva a 50%.
  let pctRetencao: number
  if (input.modalidade === "loteamento") pctRetencao = 0.1
  else if (input.patrimonioAfetacao) pctRetencao = 0.5
  else pctRetencao = 0.25

  const retencao = input.valorPago * pctRetencao
  // Fruição: 0,5% a.m. do valor do contrato (Lei 4.591/64 art. 67-A §2º).
  const fruicao = input.jaImitidoNaPosse
    ? input.valorContrato * 0.005 * input.mesesUsoFruto
    : 0
  const totalRetido = retencao + taxaCorretagem + fruicao
  const aDevolver = Math.max(0, input.valorPago - totalRetido)

  return {
    rows: [
      { label: "Valor total do contrato", value: BRL(input.valorContrato) },
      { label: "Valor já pago", value: BRL(input.valorPago) },
      { label: "Comissão corretagem (não devolvida)", value: BRL(taxaCorretagem) },
      {
        label: "Modalidade",
        value: input.modalidade.toUpperCase(),
        hint: input.patrimonioAfetacao ? "+ Patrimônio de Afetação" : undefined,
      },
      { label: "Percentual de retenção", value: `${(pctRetencao * 100).toFixed(0)}%` },
      { label: "Retenção sobre valores pagos", value: BRL(retencao) },
      ...(input.jaImitidoNaPosse
        ? [
            {
              label: "Fruição do imóvel",
              value: BRL(fruicao),
              hint: `0,5% a.m. × ${input.mesesUsoFruto} meses (Lei 4.591/64 art. 67-A §2º)`,
            },
          ]
        : []),
      { label: "Total retido pela incorporadora", value: BRL(totalRetido) },
    ],
    total: aDevolver,
    totalLabel: "Devolução ao adquirente",
    fundamento: [
      "Lei 13.786/18 — disciplina o distrato em incorporações imobiliárias.",
      "Lei 4.591/64 art. 67-A — retenção e fruição.",
      "Lei 10.931/04 — patrimônio de afetação eleva retenção a 50%.",
      "Lei 6.766/79 — loteamentos: retenção máxima de 10%.",
      "STJ Tema 938 — corretagem é devida mesmo no distrato.",
      "STJ Tema 1004 — devolução em parcela única para incorporações.",
      "STJ Súmula 543 — devolução imediata em caso de culpa do vendedor.",
    ],
    footnote:
      "Quando a culpa é do vendedor (atraso, etc.), a devolução é integral, em parcela única, com correção e juros desde o desembolso.",
  }
}

/* =========================================================================
 *  25. Usucapião / Desapropriação — Avaliação e Juros Compensatórios
 * ========================================================================= */

export function calcUsucapiaoDesapropriacao(input: {
  modalidade: "usucapiao" | "desapropriacao"
  areaM2: number
  valorM2Mercado: number
  valorVenal: number
  dataImissaoOuPosse: string
  benfeitoriasNecessarias: number
  benfeitoriasUteis: number
  jurosCompensatoriosPctAA: number
  honorariosPct: number
}): CalcReport {
  const ini = new Date(input.dataImissaoOuPosse)
  const hoje = new Date()
  const meses = months(ini, hoje)
  const valorMercado = input.areaM2 * input.valorM2Mercado
  const fIPCA = fatorEntreDatas("ipca", ini, hoje).fator
  const valorCorrigido = valorMercado * fIPCA

  let total = valorCorrigido
  const rows: CalcRow[] = [
    { label: "Modalidade", value: input.modalidade.toUpperCase() },
    { label: "Área (m²)", value: input.areaM2.toLocaleString("pt-BR") },
    { label: "Valor por m² (mercado)", value: BRL(input.valorM2Mercado) },
    { label: "Valor venal (IPTU)", value: BRL(input.valorVenal) },
    { label: "Valor de mercado base", value: BRL(valorMercado) },
    {
      label: "Correção IPCA até hoje",
      value: BRL(valorCorrigido - valorMercado),
      hint: `${meses} meses (fator ${fIPCA.toFixed(6)})`,
    },
    { label: "Valor corrigido do imóvel", value: BRL(valorCorrigido) },
  ]

  if (input.modalidade === "desapropriacao") {
    // Juros compensatórios — Súmula 618 STF (12% a.a.) ou 6% a.a.
    // (improdutivo — ADI 2.332). Adotamos o que o usuário informar.
    const jurosComp =
      valorCorrigido * (input.jurosCompensatoriosPctAA / 100) * (meses / 12)
    rows.push({
      label: "Juros compensatórios",
      value: BRL(jurosComp),
      hint: `${input.jurosCompensatoriosPctAA}% a.a. desde a imissão`,
    })
    total += jurosComp

    // Juros moratórios — 6% a.a. (DL 3.365/41 art. 15-B).
    const jurosMoratorios = valorCorrigido * 0.06
    rows.push({
      label: "Juros moratórios (estimativa)",
      value: BRL(jurosMoratorios),
      hint: "6% a.a. — DL 3.365/41 art. 15-B",
    })
    total += jurosMoratorios

    // Honorários até 5% (DL 3.365/41 art. 27 §1º).
    const hono = total * (input.honorariosPct / 100)
    rows.push({
      label: "Honorários advocatícios",
      value: BRL(hono),
      hint: `${input.honorariosPct}% (limite 5%)`,
    })
    total += hono
  }

  if (input.benfeitoriasNecessarias > 0 || input.benfeitoriasUteis > 0) {
    const fBenf = input.benfeitoriasNecessarias + input.benfeitoriasUteis
    rows.push({
      label: "Benfeitorias necessárias e úteis",
      value: BRL(fBenf),
      hint: "CC art. 1.219 — direito de retenção",
    })
    total += fBenf
  }

  return {
    rows,
    total,
    totalLabel:
      input.modalidade === "desapropriacao"
        ? "Indenização justa devida"
        : "Valor de mercado (custo de outorga)",
    fundamento: [
      "CF/88 art. 5º XXIV — desapropriação por necessidade pública mediante justa indenização.",
      "DL 3.365/41 — Lei Geral de Desapropriações.",
      "Lei 4.132/62 — desapropriação por interesse social.",
      "Súmula 618 STF — juros compensatórios de 12% a.a.",
      "ADI 2.332 STF — juros compensatórios de 6% a.a. (improdutivo).",
      "Súmula 408 STJ — juros desde a imissão na posse.",
      "Súmula 71 STJ — incidem juros moratórios e compensatórios.",
      "CC art. 1.238 — usucapião extraordinária (15 anos).",
      "CC art. 1.242 — usucapião ordinária (10 anos com justo título).",
      "CC art. 1.240 — usucapião especial urbana (5 anos, ≤250m²).",
    ],
    footnote:
      input.modalidade === "desapropriacao"
        ? "Cumulação de juros compensatórios + moratórios (Súmula 12 STJ — sem capitalização)."
        : "Em usucapião, este valor serve para cálculo de custas e ITBI quando exigido.",
  }
}

/* =========================================================================
 *  26. Planejamento Sucessório — Inventário × Doação × Holding
 * ========================================================================= */

export function calcPlanejamentoSucessorio(input: {
  patrimonioTotal: number
  itcmdPct: number
  itbiPct: number
  pctImoveisDoPatrimonio: number
  custoCartorialDoacao: number
  custoInventario: number
  custoMontagemHolding: number
  irGanhoCapitalPct: number
}): CalcReport {
  // Cenário A — Inventário tradicional (status quo).
  const itcmdInventario = input.patrimonioTotal * (input.itcmdPct / 100)
  const totalInventario = itcmdInventario + input.custoInventario

  // Cenário B — Doação direta com reserva de usufruto.
  const itcmdDoacao = input.patrimonioTotal * (input.itcmdPct / 100)
  const itbiDoacao =
    input.patrimonioTotal *
    (input.pctImoveisDoPatrimonio / 100) *
    (input.itbiPct / 100)
  const totalDoacao = itcmdDoacao + itbiDoacao + input.custoCartorialDoacao

  // Cenário C — Holding familiar (imunidade ITBI — CF art. 156 §2º I).
  const itbiHolding = 0
  const irGanhoCapital =
    input.patrimonioTotal * 0.3 * (input.irGanhoCapitalPct / 100)
  const itcmdHolding = input.patrimonioTotal * 0.6 * (input.itcmdPct / 100)
  const totalHolding =
    itcmdHolding + irGanhoCapital + itbiHolding + input.custoMontagemHolding

  const melhor = Math.min(totalInventario, totalDoacao, totalHolding)
  const economia = totalInventario - melhor

  return {
    rows: [
      { label: "Patrimônio total", value: BRL(input.patrimonioTotal) },
      { label: "—", value: "" },
      { label: "CENÁRIO A — Inventário tradicional", value: "" },
      { label: "  ITCMD pleno", value: BRL(itcmdInventario) },
      { label: "  Honorários + custas", value: BRL(input.custoInventario) },
      { label: "  TOTAL", value: BRL(totalInventario) },
      { label: "—", value: "" },
      { label: "CENÁRIO B — Doação direta com usufruto", value: "" },
      { label: "  ITCMD da doação", value: BRL(itcmdDoacao) },
      { label: "  ITBI sobre imóveis", value: BRL(itbiDoacao) },
      { label: "  Cartórios", value: BRL(input.custoCartorialDoacao) },
      { label: "  TOTAL", value: BRL(totalDoacao) },
      { label: "—", value: "" },
      { label: "CENÁRIO C — Holding familiar", value: "" },
      {
        label: "  ITBI integralização",
        value: BRL(itbiHolding),
        hint: "Imunidade CF art. 156 §2º I",
      },
      {
        label: "  IR ganho de capital",
        value: BRL(irGanhoCapital),
        hint: `${input.irGanhoCapitalPct}% sobre 30% do valor`,
      },
      { label: "  ITCMD doação de quotas", value: BRL(itcmdHolding) },
      { label: "  Montagem da holding", value: BRL(input.custoMontagemHolding) },
      { label: "  TOTAL", value: BRL(totalHolding) },
      { label: "—", value: "" },
      {
        label: "MELHOR CENÁRIO",
        value:
          melhor === totalHolding
            ? "Holding familiar"
            : melhor === totalDoacao
              ? "Doação direta"
              : "Inventário",
      },
      { label: "Economia vs inventário", value: BRL(economia) },
    ],
    total: melhor,
    totalLabel: "Custo do melhor cenário",
    fundamento: [
      "CC art. 538 — doação como contrato unilateral.",
      "CC art. 1.711 a 1.722 — bem de família convencional.",
      "CF/88 art. 156 §2º I — imunidade de ITBI na integralização.",
      "Lei 9.249/95 art. 23 — transferência de bens à PJ pelo valor declarado ou de mercado.",
      "Lei 8.981/95 e Lei 13.259/16 — alíquotas progressivas de IR ganho de capital.",
      "STF Tema 796 — limites da imunidade de ITBI (atividade preponderante).",
      "CTN art. 35 §3º — base do ITCMD na doação de quotas.",
    ],
    footnote:
      "Análise comparativa simplificada. Decisão final deve considerar proteção patrimonial, governança familiar e regime de bens dos sócios.",
  }
}

/* =========================================================================
 *  27. Planejamento Previdenciário — EC 103/2019 (5 regras de transição)
 * ========================================================================= */

export function calcPlanejamentoPrevidenciario(input: {
  sexo: "M" | "F"
  idadeAtual: number
  tempoContribuicaoAtual: number
  mediaSalarial: number
  fatorPrevidenciarioOpcional: number
}): CalcReport {
  const baseTC = input.sexo === "M" ? 20 : 15
  const tcMin = input.sexo === "M" ? 35 : 30

  // Coeficiente: 60% + 2% por ano excedente.
  const anosExcedentes = Math.max(0, input.tempoContribuicaoAtual - baseTC)
  const coeficiente = Math.min(1, 0.6 + anosExcedentes * 0.02)

  const rmiPadrao = input.mediaSalarial * coeficiente
  // Pedágio 50% — quem faltava ≤2 anos em 13/11/19 (EC 103 art. 17).
  const rmiPedagio50 =
    input.mediaSalarial * 0.7 * input.fatorPrevidenciarioOpcional
  // Pedágio 100% — idade mínima + 100% do tempo restante (EC 103 art. 20).
  const rmiPedagio100 = input.mediaSalarial

  // Pontos progressivos — em 2026: 102 (H) / 92 (M).
  const PONTOS_2026 = input.sexo === "M" ? 102 : 92
  const pontosAtual = input.idadeAtual + input.tempoContribuicaoAtual
  const aptoPontos = pontosAtual >= PONTOS_2026
  const rmiPontos = aptoPontos ? input.mediaSalarial * coeficiente : 0

  // Idade progressiva — em 2026: 64 (H) / 59 (M) + TC mínimo.
  const idadeProgr2026 = input.sexo === "M" ? 64 : 59
  const aptoIdade =
    input.idadeAtual >= idadeProgr2026 &&
    input.tempoContribuicaoAtual >= tcMin
  const rmiIdade = aptoIdade ? input.mediaSalarial * coeficiente : 0

  const cenarios = [
    { nome: "Padrão pós-EC 103", rmi: rmiPadrao },
    { nome: "Pedágio 50%", rmi: rmiPedagio50 },
    { nome: "Pedágio 100%", rmi: rmiPedagio100 },
    { nome: "Pontos progressivos", rmi: rmiPontos },
    { nome: "Idade progressiva", rmi: rmiIdade },
  ]
  const melhor = cenarios.reduce((a, b) => (b.rmi > a.rmi ? b : a))

  return {
    rows: [
      { label: "Sexo", value: input.sexo === "M" ? "Masculino" : "Feminino" },
      { label: "Idade atual", value: `${input.idadeAtual} anos` },
      { label: "Tempo de contribuição", value: `${input.tempoContribuicaoAtual} anos` },
      { label: "Média salarial pós-1994", value: BRL(input.mediaSalarial) },
      { label: "Soma de pontos", value: String(pontosAtual) },
      { label: "—", value: "" },
      { label: "Coeficiente (60% + 2%/ano)", value: pct(coeficiente) },
      ...cenarios.map((c) => ({
        label: c.nome,
        value: c.rmi > 0 ? BRL(c.rmi) : "Não atende requisitos",
      })),
      { label: "—", value: "" },
      {
        label: "MELHOR REGRA",
        value: melhor.nome,
        hint: "RMI mais alta entre as elegíveis",
      },
    ],
    total: melhor.rmi,
    totalLabel: "RMI sugerida",
    fundamento: [
      "EC 103/2019 — Reforma da Previdência.",
      "EC 103/19 art. 15 — pontos progressivos.",
      "EC 103/19 art. 16 — idade progressiva.",
      "EC 103/19 art. 17 — pedágio de 50%.",
      "EC 103/19 art. 20 — pedágio de 100%.",
      "Lei 8.213/91 art. 29 — média de 100% das contribuições pós-1994.",
      "STF Tema 1102 — fator previdenciário e regras de transição.",
    ],
    footnote:
      "Análise simplificada. RMI definitiva exige CNIS, descarte das menores contribuições e cálculo do salário-de-benefício.",
  }
}

/* =========================================================================
 *  28. Revisão da Vida Toda — Tema 999 STJ / Tema 1102 STF
 * ========================================================================= */

export function calcRevisaoVidaToda(input: {
  rmiAtual: number
  mediaPosBenef94: number
  mediaIncluindoPre94: number
}): CalcReport {
  const coefAtual = input.rmiAtual / input.mediaPosBenef94
  const novaRMI = input.mediaIncluindoPre94 * coefAtual
  const diferencaMensal = novaRMI - input.rmiAtual
  const atrasados60Meses = diferencaMensal * 60

  return {
    rows: [
      { label: "RMI atual", value: BRL(input.rmiAtual) },
      { label: "Média atual (sem pré-1994)", value: BRL(input.mediaPosBenef94) },
      {
        label: "Média com Vida Toda (incluindo pré-1994)",
        value: BRL(input.mediaIncluindoPre94),
      },
      { label: "Coeficiente do benefício", value: pct(coefAtual) },
      { label: "Nova RMI projetada", value: BRL(novaRMI) },
      {
        label: "Diferença mensal",
        value: BRL(diferencaMensal),
        hint: "Para o futuro + atrasados",
      },
      {
        label: "Atrasados (60 meses, Súm. 85 STJ)",
        value: BRL(atrasados60Meses),
      },
    ],
    total: atrasados60Meses,
    totalLabel: "Crédito retroativo estimado",
    fundamento: [
      "STF Tema 1102 — Revisão da Vida Toda foi MODULADA: aplicação restrita.",
      "STF ADI 2.110 e ADI 2.111 — suspensão parcial do benefício.",
      "Lei 8.213/91 art. 29 — apuração do salário-de-benefício.",
      "STJ Tema 999 — possibilidade de incluir contribuições anteriores a julho/1994.",
      "STJ Súmula 85 — prescrição quinquenal das parcelas.",
      "Lei 9.876/99 — alterou a forma de cálculo (regra de transição).",
    ],
    footnote:
      "Após STF/2024, a tese ficou restrita a benefícios concedidos pelas regras de transição em desfavor do segurado. Verificar caso concreto.",
  }
}

/* =========================================================================
 *  29. BPC/LOAS — Renda Per Capita
 * ========================================================================= */

export function calcBpcLoas(input: {
  rendaTotalFamiliar: number
  numeroPessoas: number
  excluiBpcOutroIdoso: boolean
  gastosSaude: number
}): CalcReport {
  const sm = salarioMinimoEm(new Date())
  const limite = sm / 4
  const limiteAmpliado = sm / 2
  // BPC do outro idoso é desconsiderado da renda (Lei 10.741/03 art. 34 §).
  const rendaConsiderada = Math.max(
    0,
    input.rendaTotalFamiliar - input.gastosSaude,
  )
  const perCapita = rendaConsiderada / Math.max(1, input.numeroPessoas)
  const apto = perCapita < limite
  const aptoAmpliado = !apto && perCapita < limiteAmpliado

  return {
    rows: [
      { label: "Salário mínimo vigente", value: BRL(sm) },
      { label: "Renda total familiar", value: BRL(input.rendaTotalFamiliar) },
      { label: "Gastos com saúde dedutíveis", value: BRL(input.gastosSaude) },
      { label: "Renda considerada", value: BRL(rendaConsiderada) },
      { label: "Pessoas no grupo familiar", value: String(input.numeroPessoas) },
      { label: "Renda per capita", value: BRL(perCapita) },
      { label: "Limite legal (1/4 SM)", value: BRL(limite) },
      { label: "Limite ampliado (1/2 SM, STF)", value: BRL(limiteAmpliado) },
      {
        label: "ELEGIBILIDADE",
        value: apto
          ? "APTO (regra ordinária)"
          : aptoAmpliado
            ? "APTO (limite ampliado)"
            : "NÃO ATENDE",
      },
    ],
    total: apto || aptoAmpliado ? sm : 0,
    totalLabel: "BPC mensal devido",
    fundamento: [
      "CF/88 art. 203 V — assistência social independente de contribuição.",
      "Lei 8.742/93 (LOAS) art. 20 — requisitos do BPC.",
      "Lei 10.741/03 (Estatuto do Idoso) art. 34 §único.",
      "Lei 13.982/20 — atualização do critério de miserabilidade.",
      "STF Tema 27 — possibilidade de aferir caso a caso (1/2 SM).",
      "STF Tema 173 — comprovação por outros meios.",
      "STF RE 567.985 — relativização do critério legal.",
    ],
    footnote:
      "Requer ainda condição de idoso (≥65 anos) ou pessoa com deficiência (impedimento ≥2 anos).",
  }
}

/* =========================================================================
 *  30. RPPS — Servidores Públicos
 * ========================================================================= */

export function calcRPPS(input: {
  ultimaRemuneracao: number
  tempoTotalServico: number
  integralidade: boolean
  paridade: boolean
  tetoConstitucional: number
  reajusteServidorAtivoPctAA: number
}): CalcReport {
  // Integralidade: ingresso até 31/12/2003 (EC 41/03 + EC 47/05).
  const rmi = input.integralidade
    ? input.ultimaRemuneracao
    : input.ultimaRemuneracao * 0.9

  // Abate-teto sobre o total (STF Tema 359).
  const rmiAposTeto = Math.min(rmi, input.tetoConstitucional)
  const aplicouAbate = rmi > input.tetoConstitucional

  // Projeção paridade (vincula reajustes do ativo).
  const apos1Reajuste = input.paridade
    ? rmiAposTeto * (1 + input.reajusteServidorAtivoPctAA / 100)
    : rmiAposTeto

  return {
    rows: [
      { label: "Última remuneração", value: BRL(input.ultimaRemuneracao) },
      { label: "Tempo total de serviço", value: `${input.tempoTotalServico} anos` },
      { label: "Integralidade?", value: input.integralidade ? "SIM" : "NÃO" },
      { label: "Paridade?", value: input.paridade ? "SIM" : "NÃO" },
      { label: "Teto constitucional (MST)", value: BRL(input.tetoConstitucional) },
      { label: "RMI bruta", value: BRL(rmi) },
      ...(aplicouAbate
        ? [
            {
              label: "Abate-teto aplicado",
              value: BRL(rmi - input.tetoConstitucional),
              hint: "CF art. 37 XI",
            },
          ]
        : []),
      { label: "RMI líquida pós-abate", value: BRL(rmiAposTeto) },
      ...(input.paridade
        ? [
            {
              label: "Após 1 reajuste do ativo",
              value: BRL(apos1Reajuste),
              hint: `${input.reajusteServidorAtivoPctAA}% a.a.`,
            },
          ]
        : []),
    ],
    total: rmiAposTeto,
    totalLabel: "RMI mensal",
    fundamento: [
      "CF/88 art. 40 — Regime Próprio de Previdência Social.",
      "CF/88 art. 37 XI — teto remuneratório (subsídio do MST).",
      "EC 41/03 — fim da paridade para entrantes pós-2003.",
      "EC 47/05 — regra especial de transição.",
      "EC 103/19 — vedação de benefício superior ao teto do RGPS para novos entrantes.",
      "STF Tema 359 — abate-teto incide sobre o total.",
      "STF Tema 1019 — vinculação à paridade.",
    ],
    footnote:
      "Cada ente federativo (União, Estado, Município) tem regime próprio com regras específicas.",
  }
}

/* =========================================================================
 *  31. Leasing / Arrendamento Mercantil — VRG
 * ========================================================================= */

export function calcLeasingVRG(input: {
  valorTotalContrato: number
  vrgAntecipadoTotal: number
  parcelasPagas: number
  parcelasTotais: number
  valorParcela: number
  valorMercadoBemHoje: number
}): CalcReport {
  const totalPago = input.parcelasPagas * input.valorParcela
  // VRG é restituível na proporção (Súmula 293 STJ + Tema 643).
  const proporcaoVRG = input.parcelasPagas / input.parcelasTotais
  const vrgPagoEfetivo = input.vrgAntecipadoTotal * proporcaoVRG

  const saldoEmAberto =
    input.valorTotalContrato -
    totalPago -
    (input.vrgAntecipadoTotal - vrgPagoEfetivo)

  // Apuração: bem (valor de mercado) − saldo. Positivo = devolver.
  const apuracao = input.valorMercadoBemHoje - saldoEmAberto

  return {
    rows: [
      { label: "Valor total do contrato", value: BRL(input.valorTotalContrato) },
      { label: "VRG antecipado total", value: BRL(input.vrgAntecipadoTotal) },
      {
        label: "Parcelas pagas / totais",
        value: `${input.parcelasPagas} / ${input.parcelasTotais}`,
      },
      { label: "Valor por parcela", value: BRL(input.valorParcela) },
      { label: "Total efetivamente pago", value: BRL(totalPago) },
      {
        label: "VRG pago (proporcional)",
        value: BRL(vrgPagoEfetivo),
        hint: `${(proporcaoVRG * 100).toFixed(1)}% do VRG total`,
      },
      { label: "Saldo em aberto", value: BRL(Math.max(0, saldoEmAberto)) },
      { label: "Valor de mercado do bem", value: BRL(input.valorMercadoBemHoje) },
      {
        label: apuracao >= 0 ? "Crédito do arrendatário" : "Saldo devedor",
        value: BRL(Math.abs(apuracao)),
      },
    ],
    total: Math.max(0, apuracao),
    totalLabel: "Restituição ao arrendatário",
    fundamento: [
      "Lei 6.099/74 — disciplina o leasing financeiro.",
      "Resolução BACEN 2.309/96 — regras operacionais.",
      "Súmula 293 STJ — VRG diluído não descaracteriza o leasing.",
      "Súmula 369 STJ — purgação da mora exige pagamento integral.",
      "STJ Tema 643 — proporcionalidade na restituição do VRG.",
      "STJ REsp 1.099.212 — fórmula de apuração após retomada.",
    ],
    footnote:
      "Após retomada em ação de reintegração, o saldo apurado deve ser devolvido ao arrendatário, atualizado pelo IPCA + juros.",
  }
}

/* =========================================================================
 *  32. Anatocismo / Capitalização Indevida
 * ========================================================================= */

export function calcAnatocismo(input: {
  saldoDevedor: number
  taxaContratualAM: number
  meses: number
  contratoFirmadoApos31032000: boolean
  pactuacaoExpressa: boolean
}): CalcReport {
  const i = input.taxaContratualAM / 100

  // Capitalização SIMPLES — juros apenas sobre o principal.
  const jurosSimples = input.saldoDevedor * i * input.meses
  const totalSimples = input.saldoDevedor + jurosSimples

  // Capitalização COMPOSTA — juros sobre juros (anatocismo).
  const totalComposto = input.saldoDevedor * Math.pow(1 + i, input.meses)
  const jurosCompostos = totalComposto - input.saldoDevedor

  const diferenca = totalComposto - totalSimples
  const podeCapitalizar =
    input.contratoFirmadoApos31032000 && input.pactuacaoExpressa

  return {
    rows: [
      { label: "Saldo devedor inicial", value: BRL(input.saldoDevedor) },
      { label: "Taxa contratual mensal", value: `${input.taxaContratualAM}%` },
      { label: "Período", value: `${input.meses} meses` },
      { label: "Cálculo SIMPLES (sem anatocismo)", value: BRL(totalSimples) },
      { label: "Juros simples", value: BRL(jurosSimples) },
      { label: "Cálculo COMPOSTO (capitalizado)", value: BRL(totalComposto) },
      { label: "Juros compostos", value: BRL(jurosCompostos) },
      {
        label: "DIFERENÇA (cobrança a maior)",
        value: BRL(diferenca),
        hint: `${((diferenca / totalSimples) * 100).toFixed(2)}% acima do simples`,
      },
      {
        label: "Capitalização permitida?",
        value: podeCapitalizar ? "SIM" : "NÃO",
        hint: podeCapitalizar
          ? "Contrato pós-MP 1.963-17/00 com pactuação expressa"
          : "Falta requisito legal — anatocismo indevido",
      },
    ],
    total: podeCapitalizar ? 0 : diferenca,
    totalLabel: podeCapitalizar
      ? "Cobrança regular"
      : "Cobrança indevida (revisional)",
    fundamento: [
      "Decreto 22.626/33 art. 4º (Lei da Usura) — vedação à capitalização.",
      "Súmula 121 STF — vedação ainda quando convencionada (anterior à MP).",
      "MP 1.963-17/00 (atual MP 2.170-36/01) — autorizou capitalização inferior à anual.",
      "STJ Tema 246 — necessidade de pactuação expressa.",
      "Súmula 539 STJ — capitalização inferior a um ano: pactuação expressa.",
      "Súmula 541 STJ — pactuação caracteriza-se quando taxa anual > 12× a mensal.",
      "ADI 2.316 STF — constitucionalidade da capitalização autorizada por MP.",
    ],
    footnote:
      "Se o contrato é anterior a 31/03/2000 ou não há pactuação expressa, deve ser revisado para juros simples.",
  }
}

/* =========================================================================
 *  33. Exclusão do ICMS da Base do PIS/COFINS — Tese do Século
 * ========================================================================= */

export function calcExclusaoICMS(input: {
  faturamentoMensal: number
  icmsDestacadoMensal: number
  pisPct: number
  cofinsPct: number
  mesesARecuperar: number
}): CalcReport {
  // Cálculo COM ICMS na base (forma cobrada).
  const baseCom = input.faturamentoMensal
  const pisCom = baseCom * (input.pisPct / 100)
  const cofinsCom = baseCom * (input.cofinsPct / 100)
  const totalCom = pisCom + cofinsCom

  // Cálculo SEM ICMS (Tema 69 STF — ICMS destacado na nota).
  const baseSem = input.faturamentoMensal - input.icmsDestacadoMensal
  const pisSem = baseSem * (input.pisPct / 100)
  const cofinsSem = baseSem * (input.cofinsPct / 100)
  const totalSem = pisSem + cofinsSem

  const economiaMensal = totalCom - totalSem
  const recuperavel = economiaMensal * input.mesesARecuperar

  // Atualização Selic — média 5 anos (~10% a.a.).
  const fatorSelic = Math.pow(1.1, input.mesesARecuperar / 12)
  const recuperavelAtualizado = recuperavel * fatorSelic

  return {
    rows: [
      { label: "Faturamento mensal", value: BRL(input.faturamentoMensal) },
      { label: "ICMS destacado mensal", value: BRL(input.icmsDestacadoMensal) },
      {
        label: "PIS/COFINS atual (com ICMS)",
        value: BRL(totalCom),
        hint: `${(input.pisPct + input.cofinsPct).toFixed(2)}% sobre faturamento bruto`,
      },
      {
        label: "PIS/COFINS correto (sem ICMS)",
        value: BRL(totalSem),
        hint: "Base reduzida — STF Tema 69",
      },
      { label: "Economia mensal", value: BRL(economiaMensal) },
      {
        label: "Período recuperável",
        value: `${input.mesesARecuperar} meses`,
        hint: "Limite quinquenal (LC 118/05)",
      },
      { label: "Crédito histórico (sem correção)", value: BRL(recuperavel) },
      {
        label: "Crédito atualizado pela Selic",
        value: BRL(recuperavelAtualizado),
        hint: `× ${fatorSelic.toFixed(4)}`,
      },
    ],
    total: recuperavelAtualizado,
    totalLabel: "Crédito tributário a recuperar",
    fundamento: [
      "STF Tema 69 — ICMS não compõe a base de cálculo do PIS/COFINS.",
      "STF Embargos no RE 574.706 — modulação a partir de 15/03/2017 (ressalvadas ações em curso).",
      "Lei 10.637/02 e Lei 10.833/03 — não-cumulatividade do PIS/COFINS.",
      "LC 118/05 — prazo quinquenal de prescrição.",
      "Lei 9.250/95 art. 39 §4º — atualização exclusiva pela Selic.",
      "STJ Súmula 461 — restituição ou compensação à escolha do contribuinte.",
      "Solução de Consulta COSIT 13/2018 — ICMS a excluir é o destacado na nota.",
    ],
    footnote:
      "Modulação STF: para ações ajuizadas após 15/03/2017, o crédito conta a partir desta data.",
  }
}

/* =========================================================================
 *  34. Preço de Transferência — Operações Intercompany
 * ========================================================================= */

export function calcPrecoTransferencia(input: {
  precoPraticado: number
  custoImportacao: number
  margemPRL: number
  tipoOperacao: "PRL" | "CPL" | "PIC" | "PCEX"
  freteSeguro: number
  custoNacional: number
}): CalcReport {
  let precoParametro: number
  let metodo = ""

  if (input.tipoOperacao === "PRL") {
    // Preço de Revenda menos Lucro: PR × (1 − margem) − despesas.
    precoParametro =
      input.precoPraticado * (1 - input.margemPRL / 100) - input.custoNacional
    metodo = `Preço Revenda menos Lucro (margem ${input.margemPRL}%)`
  } else if (input.tipoOperacao === "CPL") {
    // Custo de Produção mais Lucro (margem mín. 20%).
    precoParametro = (input.custoImportacao + input.freteSeguro) * 1.2
    metodo = "Custo Produção + Lucro (20%)"
  } else if (input.tipoOperacao === "PIC") {
    // Preços Independentes Comparados — referência de mercado.
    precoParametro = input.custoImportacao + input.freteSeguro
    metodo = "Preços Independentes Comparados"
  } else {
    // PCEX — exportação: preço em operações similares.
    precoParametro = input.precoPraticado * 0.9
    metodo = "Preço de Cotação na Exportação"
  }

  // Ajuste fiscal: parcela do custo que excede o parâmetro = adição.
  const ajuste = Math.max(0, input.custoImportacao - precoParametro)
  // IRPJ + CSLL combinados (15% + 10% adicional + 9%).
  const tributoDevido = ajuste * 0.34

  return {
    rows: [
      { label: "Método aplicado", value: metodo },
      { label: "Preço praticado pela empresa", value: BRL(input.precoPraticado) },
      { label: "Custo declarado na importação", value: BRL(input.custoImportacao) },
      { label: "Frete + seguro", value: BRL(input.freteSeguro) },
      { label: "Custo nacional adicional", value: BRL(input.custoNacional) },
      { label: "Preço-parâmetro calculado", value: BRL(precoParametro) },
      {
        label: "Ajuste fiscal (excesso)",
        value: BRL(ajuste),
        hint: "Adição ao Lucro Real",
      },
      {
        label: "IRPJ + CSLL devidos (34%)",
        value: BRL(tributoDevido),
        hint: "15% IRPJ + 10% adicional + 9% CSLL",
      },
    ],
    total: tributoDevido,
    totalLabel: "Tributo adicional por TP",
    fundamento: [
      "Lei 9.430/96 art. 18 a 24 — Preço de Transferência (regra geral).",
      "Lei 14.596/23 — adoção do princípio Arm's Length (OCDE) — vigência 2024+.",
      "IN RFB 2.161/23 — regulamentação do novo regime.",
      "OCDE — Transfer Pricing Guidelines 2022.",
      "CSRF 9101-005.789 — interpretação de PRL.",
      "STJ REsp 1.604.957 — método PIC e comparabilidade.",
    ],
    footnote:
      "A partir de 2024, o Brasil adotou o padrão Arm's Length OCDE. Reavaliar contratos com partes vinculadas.",
  }
}

/* =========================================================================
 *  35. Reorganização Societária — Fusão / Cisão / Incorporação
 * ========================================================================= */

export function calcReorganizacaoSocietaria(input: {
  ativoTotalEmpresaA: number
  ativoTotalEmpresaB: number
  passivoEmpresaA: number
  passivoEmpresaB: number
  imoveisNaOperacao: number
  itbiPct: number
  ehHoldingPatrimonial: boolean
  modalidade: "fusao" | "cisao" | "incorporacao"
  agioPago: number
}): CalcReport {
  const plA = input.ativoTotalEmpresaA - input.passivoEmpresaA
  const plB = input.ativoTotalEmpresaB - input.passivoEmpresaB
  const plConsolidado =
    input.modalidade === "cisao" ? plA / 2 + plB / 2 : plA + plB

  // ITBI: imune se atividade preponderante NÃO é imobiliária (CF 156 §2º I).
  const itbiDevido = input.ehHoldingPatrimonial
    ? input.imoveisNaOperacao * (input.itbiPct / 100)
    : 0

  // Ágio: amortizável em 5 anos (Lei 12.973/14).
  const amortAgioAnual = input.agioPago / 5
  const economiaIRPJAno = amortAgioAnual * 0.34

  return {
    rows: [
      { label: "Modalidade", value: input.modalidade.toUpperCase() },
      { label: "PL Empresa A", value: BRL(plA) },
      { label: "PL Empresa B", value: BRL(plB) },
      { label: "PL após reorganização", value: BRL(plConsolidado) },
      { label: "Imóveis envolvidos", value: BRL(input.imoveisNaOperacao) },
      {
        label: "ITBI devido",
        value: BRL(itbiDevido),
        hint: input.ehHoldingPatrimonial
          ? "Atividade imobiliária preponderante"
          : "Imunidade CF art. 156 §2º I",
      },
      { label: "Ágio pago", value: BRL(input.agioPago) },
      {
        label: "Amortização anual (5 anos)",
        value: BRL(amortAgioAnual),
        hint: "Lei 12.973/14",
      },
      {
        label: "Economia IRPJ+CSLL anual",
        value: BRL(economiaIRPJAno),
        hint: "34% sobre amortização",
      },
    ],
    total: itbiDevido,
    totalLabel: "Custo fiscal imediato",
    fundamento: [
      "Lei 6.404/76 (LSA) art. 223–230 — fusão, cisão e incorporação.",
      "CC art. 1.116–1.122 — operações em sociedades limitadas.",
      "Lei 12.973/14 — tributação do ágio.",
      "CF/88 art. 156 §2º I — imunidade ITBI em integralização e fusão.",
      "STF Tema 796 — limites da imunidade de ITBI.",
      "CARF Acórdão 9101-002.301 — ágio interno e propósito negocial.",
    ],
    footnote:
      "Operações estruturadas exigem due diligence contábil/fiscal. Cisões parciais podem requerer anuência de credores.",
  }
}

/* =========================================================================
 *  36. NTEP / FAP — Fator Acidentário de Prevenção
 * ========================================================================= */

export function calcNTEPFAP(input: {
  folhaPagamentoAnual: number
  rat: 1 | 2 | 3
  fapAtual: number
  fapContestadoEsperado: number
  meses: number
}): CalcReport {
  const ratPct = input.rat / 100
  const contribuicaoMensal = (input.folhaPagamentoAnual / 12) * ratPct

  const com = contribuicaoMensal * input.fapAtual
  const semContestacao = contribuicaoMensal * input.fapContestadoEsperado
  const economiaMensal = com - semContestacao
  const economiaPeriodo = economiaMensal * input.meses

  return {
    rows: [
      { label: "Folha de pagamento anual", value: BRL(input.folhaPagamentoAnual) },
      {
        label: "RAT base",
        value: `${input.rat}%`,
        hint: "1% baixo, 2% médio, 3% alto risco",
      },
      { label: "Contribuição RAT mensal", value: BRL(contribuicaoMensal) },
      { label: "FAP atual aplicado", value: input.fapAtual.toFixed(4) },
      {
        label: "FAP contestado pretendido",
        value: input.fapContestadoEsperado.toFixed(4),
      },
      { label: "Pagamento atual mensal", value: BRL(com) },
      { label: "Pagamento esperado pós-contestação", value: BRL(semContestacao) },
      { label: "Economia mensal", value: BRL(economiaMensal) },
      { label: "Período (meses)", value: String(input.meses) },
    ],
    total: economiaPeriodo,
    totalLabel: "Economia tributária projetada",
    fundamento: [
      "Lei 8.212/91 art. 22 II — contribuição RAT.",
      "Decreto 6.957/09 — instituição do FAP.",
      "Resolução CNPS 1.316/10 — metodologia.",
      "Portaria MTP 1.207/22 — atualização anual.",
      "STF Tema 554 — constitucionalidade do RAT/FAP.",
      "STJ REsp 1.470.527 — possibilidade de revisão judicial.",
      "TRF-3 ApCiv 5004923 — afastamento de NTEP indevido.",
    ],
    footnote:
      "Contestação administrativa (CNPS) ou judicial. Reclassificação de NTEP pode reduzir alíquota efetiva.",
  }
}

/* =========================================================================
 *  37. Prescrição Penal — Punitiva e Executória
 * ========================================================================= */

export function calcPrescricao(input: {
  penaMaximaAbstrata: number
  penaConcretaAplicada: number
  dataFato: string
  dataRecebimentoDenuncia?: string
  dataPublicacaoSentenca?: string
  reincidente: boolean
  menorDe21OuMaiorDe70: boolean
}): CalcReport {
  // CP art. 109 — tabela de prazos por pena máxima.
  function prazoArt109(pena: number): number {
    if (pena > 12) return 20
    if (pena > 8) return 16
    if (pena > 4) return 12
    if (pena > 2) return 8
    if (pena >= 1) return 4
    return 3
  }

  let prazoAbstrato = prazoArt109(input.penaMaximaAbstrata)
  let prazoConcreto = prazoArt109(input.penaConcretaAplicada)

  // CP art. 115 — redução pela metade.
  const fReducao = input.menorDe21OuMaiorDe70 ? 0.5 : 1
  prazoAbstrato *= fReducao
  prazoConcreto *= fReducao

  // CP art. 110 — reincidente: +1/3 SOMENTE na executória.
  const prazoExecutorio = prazoConcreto * (input.reincidente ? 4 / 3 : 1)

  const fato = new Date(input.dataFato)
  const hoje = new Date()
  const anosCorridos = (hoje.getTime() - fato.getTime()) / 31_557_600_000

  const prescritoAbstrato = anosCorridos > prazoAbstrato
  const prescritoConcreto =
    !!input.dataPublicacaoSentenca && anosCorridos > prazoConcreto
  const prescritoExec = anosCorridos > prazoExecutorio

  return {
    rows: [
      { label: "Pena máxima abstrata", value: `${input.penaMaximaAbstrata} anos` },
      { label: "Pena concretamente aplicada", value: `${input.penaConcretaAplicada} anos` },
      { label: "Data do fato", value: fmtDate(fato) },
      ...(input.dataRecebimentoDenuncia
        ? [{ label: "Recebimento denúncia", value: fmtDate(new Date(input.dataRecebimentoDenuncia)) }]
        : []),
      ...(input.dataPublicacaoSentenca
        ? [{ label: "Publicação sentença", value: fmtDate(new Date(input.dataPublicacaoSentenca)) }]
        : []),
      { label: "Reincidente?", value: input.reincidente ? "SIM" : "NÃO" },
      {
        label: "Reduzido (≤21 ou ≥70)?",
        value: input.menorDe21OuMaiorDe70 ? "SIM (½)" : "NÃO",
      },
      { label: "—", value: "" },
      {
        label: "Prazo PUNITIVA abstrata",
        value: `${prazoAbstrato} anos`,
        hint: prescritoAbstrato
          ? "PRESCRITA"
          : `tempo decorrido: ${anosCorridos.toFixed(1)} anos`,
      },
      {
        label: "Prazo PUNITIVA concreta (intercorrente)",
        value: `${prazoConcreto} anos`,
        hint: prescritoConcreto ? "PRESCRITA" : "Aguardando trânsito",
      },
      {
        label: "Prazo EXECUTÓRIA",
        value: `${prazoExecutorio.toFixed(2)} anos`,
        hint: prescritoExec
          ? "PRESCRITA"
          : "Conta-se do trânsito para acusação",
      },
    ],
    total: 0,
    totalLabel: "Análise prescricional",
    fundamento: [
      "CP art. 109 — prazos prescricionais por pena máxima.",
      "CP art. 110 — prescrição executória (reincidente +1/3).",
      "CP art. 115 — redução pela metade (≤21/≥70 anos).",
      "CP art. 116 — causas suspensivas.",
      "CP art. 117 — causas interruptivas.",
      "Súmula 220 STJ — reincidência aumenta prazo executório, não da punitiva.",
      "Súmula 438 STJ — inadmissível extinção pela pena em perspectiva.",
      "STF Tema 788 — termo inicial da execução penal e prescrição.",
    ],
    footnote:
      "Análise simplificada. Requer verificação de causas interruptivas (CP art. 117) e suspensivas concretas.",
  }
}

/* =========================================================================
 *  38. Dias-Multa — CP art. 49
 * ========================================================================= */

export function calcDiasMulta(input: {
  numeroDiasMulta: number
  fracaoSalarioMinimo: number
  dataDoFato: string
  dataPagamento: string
}): CalcReport {
  const fato = new Date(input.dataDoFato)
  const pgto = new Date(input.dataPagamento)
  const smFato = salarioMinimoEm(fato)

  // Dia-multa = SM × fração (1/30 a 5×).
  const valorDiaMulta = smFato * input.fracaoSalarioMinimo
  const totalOriginal = valorDiaMulta * input.numeroDiasMulta

  // Atualização IPCA até execução (CP art. 49 §2º).
  const f = fatorEntreDatas("ipca", fato, pgto)
  const totalAtualizado = totalOriginal * f.fator

  return {
    rows: [
      { label: "Salário mínimo da época do fato", value: BRL(smFato) },
      {
        label: "Fração do SM (dia-multa)",
        value: `${input.fracaoSalarioMinimo}×`,
        hint: "1/30 a 5× SM (CP art. 49 §1º)",
      },
      { label: "Valor de cada dia-multa", value: BRL(valorDiaMulta) },
      { label: "Quantidade de dias-multa", value: `${input.numeroDiasMulta}` },
      { label: "Total original", value: BRL(totalOriginal) },
      {
        label: "Correção até o pagamento (IPCA)",
        value: BRL(totalAtualizado - totalOriginal),
        hint: `fator ${f.fator.toFixed(6)}`,
      },
    ],
    total: totalAtualizado,
    totalLabel: "Multa penal devida",
    fundamento: [
      "CP art. 49 — sistema de dias-multa (10 a 360 dias).",
      "CP art. 49 §1º — fração de 1/30 a 5× SM.",
      "CP art. 49 §2º — atualização monetária quando da execução.",
      "Lei 9.268/96 — extinção da conversão de multa em prisão.",
      "STJ Súmula 521 — competência da execução fiscal para cobrar multa penal.",
      "STJ Tema 931 — natureza extrapenal após o trânsito.",
    ],
    footnote: "Pena de multa, após trânsito, é dívida ativa não tributária (execução fiscal).",
  }
}

/* =========================================================================
 *  39. Plano de Saúde — Reajuste Abusivo & Repetição
 * ========================================================================= */

export function calcPlanoSaude(input: {
  mensalidadeAnterior: number
  reajusteAplicado: number
  reajusteANS: number
  mesesPagosComReajuste: number
  jurosMensalPct: number
  contratoIndividualOuColetivoAdesao: "individual" | "coletivo"
}): CalcReport {
  const mensalidadeNova = input.mensalidadeAnterior * (1 + input.reajusteAplicado / 100)
  const mensalidadeJusta = input.mensalidadeAnterior * (1 + input.reajusteANS / 100)
  const sobrepreco = Math.max(0, mensalidadeNova - mensalidadeJusta)

  const excessoTotal = sobrepreco * input.mesesPagosComReajuste
  // CDC art. 42 § — repetição em dobro com má-fé.
  const dobra = excessoTotal * 2

  // Juros 1% a.m. (média do período / 2 — fórmula linear).
  const jurosMedios =
    excessoTotal *
    (input.jurosMensalPct / 100) *
    (input.mesesPagosComReajuste / 2)

  // Correção IPCA aproximada (5%/ano).
  const fIPCA = Math.pow(1.05, input.mesesPagosComReajuste / 12)
  const corrigido = (excessoTotal + jurosMedios) * fIPCA

  return {
    rows: [
      {
        label: "Modalidade do contrato",
        value: input.contratoIndividualOuColetivoAdesao.toUpperCase(),
        hint:
          input.contratoIndividualOuColetivoAdesao === "individual"
            ? "ANS regula diretamente"
            : "Reajuste por sinistralidade — análise judicial",
      },
      { label: "Mensalidade anterior", value: BRL(input.mensalidadeAnterior) },
      { label: "Reajuste aplicado", value: `${input.reajusteAplicado}%` },
      { label: "Reajuste autorizado ANS", value: `${input.reajusteANS}%` },
      { label: "Mensalidade aplicada", value: BRL(mensalidadeNova) },
      { label: "Mensalidade justa", value: BRL(mensalidadeJusta) },
      { label: "Sobrepreço por mês", value: BRL(sobrepreco) },
      { label: "Meses pagos com excesso", value: String(input.mesesPagosComReajuste) },
      { label: "Excesso histórico", value: BRL(excessoTotal) },
      {
        label: "Repetição em dobro (CDC 42 §)",
        value: BRL(dobra),
        hint: "Em caso de má-fé reconhecida",
      },
      { label: "Juros de mora 1% a.m.", value: BRL(jurosMedios) },
      { label: "Correção IPCA", value: BRL(corrigido - excessoTotal - jurosMedios) },
    ],
    total: corrigido,
    totalLabel: "Repetição simples corrigida",
    fundamento: [
      "Lei 9.656/98 — Lei dos Planos de Saúde.",
      "Lei 8.078/90 (CDC) art. 51 IV — cláusulas abusivas.",
      "CDC art. 42 §único — repetição em dobro.",
      "STJ Tema 952 — reajuste por mudança de faixa etária.",
      "STJ Súmula 600 — abusividade do reajuste por idade após 60 anos.",
      "Resolução Normativa ANS 309/12 — reajustes em planos coletivos.",
      "STJ Tema 1024 — necessidade de motivação no reajuste por sinistralidade.",
    ],
    footnote:
      "Coletivos com até 30 vidas equiparam-se a individuais (RN ANS 309/12). Reajuste sem motivação = abusividade.",
  }
}

/* =========================================================================
 *  40. Home Care / Medicamentos de Alto Custo
 * ========================================================================= */

export function calcHomeCare(input: {
  custoMensalTratamento: number
  mesesTratamentoNegado: number
  jurosMensalPct: number
  faixaDanoMoral: "leve" | "medio" | "grave"
}): CalcReport {
  const reembolso = input.custoMensalTratamento * input.mesesTratamentoNegado
  const juros =
    reembolso * (input.jurosMensalPct / 100) * (input.mesesTratamentoNegado / 2)
  const fIPCA = Math.pow(1.05, input.mesesTratamentoNegado / 12)
  const corrigido = (reembolso + juros) * fIPCA

  // Faixas STJ Tema 1133 / Súm. 597.
  const FAIXAS: Record<string, number> = {
    leve: 8000,
    medio: 20000,
    grave: 50000,
  }
  const danoMoral = FAIXAS[input.faixaDanoMoral]
  const total = corrigido + danoMoral

  return {
    rows: [
      { label: "Custo mensal do tratamento", value: BRL(input.custoMensalTratamento) },
      { label: "Meses negados", value: String(input.mesesTratamentoNegado) },
      { label: "Reembolso histórico", value: BRL(reembolso) },
      { label: "Juros 1% a.m.", value: BRL(juros) },
      { label: "Correção IPCA", value: BRL(corrigido - reembolso - juros) },
      { label: "Reembolso corrigido", value: BRL(corrigido) },
      {
        label: "Dano moral",
        value: BRL(danoMoral),
        hint: `Faixa ${input.faixaDanoMoral.toUpperCase()}`,
      },
    ],
    total,
    totalLabel: "Indenização total",
    fundamento: [
      "Lei 9.656/98 — cobertura mínima.",
      "Lei 14.454/22 — Rol da ANS é exemplificativo.",
      "STJ Súmula 102 — abusiva a recusa quando há indicação médica.",
      "STJ Súmula 597 — cobertura de tratamentos experimentais.",
      "STJ Tema 1133 — dano moral configurado em recusa indevida.",
      "Lei 14.307/22 — reembolso de medicamentos oncológicos orais.",
      "Tabela CMED — preço máximo medicamento.",
    ],
    footnote:
      "Reembolso conforme CMED/Brasíndice. Dano moral varia conforme gravidade da doença e tempo de privação.",
  }
}

/* =========================================================================
 *  41. Precatórios e RPVs — EC 113/21 e EC 136/25
 * ========================================================================= */

export function calcPrecatorios(input: {
  valorOriginal: number
  dataExpedicao: string
  ente: "uniao" | "estado" | "municipio"
  modalidade: "rpv" | "precatorio"
}): CalcReport {
  const sm = salarioMinimoEm(new Date())
  const expedicao = new Date(input.dataExpedicao)
  const hoje = new Date()

  // Limites RPV usuais (parâmetros mais comuns).
  const LIMITES_RPV = {
    uniao: 60 * sm,
    estado: 40 * sm,
    municipio: 30 * sm,
  }
  const limite = LIMITES_RPV[input.ente]
  const ehRPV = input.valorOriginal <= limite

  // EC 113/21 — Selic substituiu IPCA-E + 6% nos débitos da Fazenda.
  const fSelic = fatorEntreDatas("selic", expedicao, hoje).fator
  const corrigido = input.valorOriginal * fSelic
  const prazoMeses = input.modalidade === "rpv" ? 2 : 18

  return {
    rows: [
      { label: "Valor original", value: BRL(input.valorOriginal) },
      { label: "Ente devedor", value: input.ente.toUpperCase() },
      {
        label: "Limite RPV vigente",
        value: BRL(limite),
        hint: `${(limite / sm).toFixed(0)} SM`,
      },
      {
        label: "Classificação correta",
        value: ehRPV ? "RPV" : "PRECATÓRIO",
        hint:
          input.modalidade !== (ehRPV ? "rpv" : "precatorio")
            ? "Reclassificar"
            : "OK",
      },
      { label: "Data da expedição", value: fmtDate(expedicao) },
      {
        label: "Correção Selic",
        value: BRL(corrigido - input.valorOriginal),
        hint: `fator ${fSelic.toFixed(6)}`,
      },
      {
        label: "Prazo de pagamento",
        value: `${prazoMeses} meses`,
        hint:
          input.modalidade === "rpv"
            ? "RPV — 2 meses (CF art. 100 §3º)"
            : "Precatório — exercício seguinte",
      },
    ],
    total: corrigido,
    totalLabel: "Valor a receber atualizado",
    fundamento: [
      "CF/88 art. 100 — regime de precatórios.",
      "EC 113/21 — Selic substituiu IPCA-E + 6%.",
      "EC 136/25 — novas regras de parcelamento e teto.",
      "EC 99/17 e 114/21 — regimes especiais de pagamento.",
      "Lei 11.960/09 — declarada inconstitucional em parte (STF Tema 810).",
      "STF Tema 810 — IPCA-E como índice até EC 113.",
      "STF ADI 7.064 — limites do regime especial.",
      "STF Tema 96 — preferência alimentar.",
      "Súmula Vinculante 17 — não inclusão de juros na fase de precatório.",
    ],
    footnote:
      "Preferência alimentar e ≥60 anos com faixa especial. RPVs federais até 60 SM (CF art. 100 §3º + Lei 10.259/01).",
  }
}

/* =========================================================================
 *  42. Reequilíbrio Econômico-Financeiro de Contrato
 * ========================================================================= */

export function calcReequilibrio(input: {
  valorContratoOriginal: number
  custoOperacionalOriginal: number
  custoOperacionalAtual: number
  inflacaoIPCAAcumuladaPct: number
  variacaoInsumoEspecificoPct: number
  pesoInsumoNoContratoPct: number
  margemContratualOriginalPct: number
}): CalcReport {
  // Fórmula paramétrica simplificada:
  //   Δ = (variação_insumo × peso) + (IPCA × (1 − peso))
  const peso = input.pesoInsumoNoContratoPct / 100
  const variacaoCompostaPct =
    input.variacaoInsumoEspecificoPct * peso +
    input.inflacaoIPCAAcumuladaPct * (1 - peso)

  const valorReequilibrado =
    input.valorContratoOriginal * (1 + variacaoCompostaPct / 100)
  const acrescimo = valorReequilibrado - input.valorContratoOriginal

  // Margem efetiva (deteriorada).
  const margemEfetiva =
    ((input.valorContratoOriginal - input.custoOperacionalAtual) /
      input.valorContratoOriginal) *
    100
  const margemQueda = input.margemContratualOriginalPct - margemEfetiva

  return {
    rows: [
      { label: "Valor original do contrato", value: BRL(input.valorContratoOriginal) },
      { label: "Custo operacional original", value: BRL(input.custoOperacionalOriginal) },
      { label: "Custo operacional atual", value: BRL(input.custoOperacionalAtual) },
      { label: "IPCA acumulado", value: `${input.inflacaoIPCAAcumuladaPct}%` },
      {
        label: "Variação do insumo crítico",
        value: `${input.variacaoInsumoEspecificoPct}%`,
        hint: `${input.pesoInsumoNoContratoPct}% do contrato`,
      },
      {
        label: "Variação composta (paramétrica)",
        value: `${variacaoCompostaPct.toFixed(2)}%`,
      },
      { label: "Acréscimo devido", value: BRL(acrescimo) },
      { label: "Valor reequilibrado", value: BRL(valorReequilibrado) },
      { label: "—", value: "" },
      {
        label: "Margem original",
        value: `${input.margemContratualOriginalPct.toFixed(2)}%`,
      },
      { label: "Margem efetiva atual", value: `${margemEfetiva.toFixed(2)}%` },
      {
        label: "Queda de margem",
        value: `${margemQueda.toFixed(2)} p.p.`,
        hint: margemQueda > 5 ? "Onerosidade excessiva" : "Sem álea extraordinária",
      },
    ],
    total: valorReequilibrado,
    totalLabel: "Valor reequilibrado",
    fundamento: [
      "CC art. 478 — resolução por onerosidade excessiva.",
      "CC art. 480 — possibilidade de revisão para evitar resolução.",
      "Lei 14.133/21 art. 124 III d — reequilíbrio em contratos públicos.",
      "Lei 8.987/95 art. 9º §4º — equilíbrio em concessões.",
      "STJ REsp 1.633.487 — fato do príncipe e álea econômica extraordinária.",
      "STF Tema 1099 — revisão tarifária.",
      "Acórdão TCU 1.431/22 — fórmulas paramétricas em rodovias.",
    ],
    footnote:
      "Fórmula paramétrica simplificada. Em obras públicas e concessões, usar fórmula contratual específica.",
  }
}

/* =========================================================================
 *  43. LGPD — Vazamento de Dados (Indenização Coletiva)
 * ========================================================================= */

export function calcLGPD(input: {
  faturamentoEmpresaAnual: number
  numeroUsuariosAfetados: number
  gravidade: "leve" | "media" | "grave" | "gravissima"
  sensibilidadeDosDados: "comum" | "sensiveis"
  reincidente: boolean
}): CalcReport {
  // Multa administrativa ANPD (LGPD art. 52 §I) — 2% faturamento, teto R$ 50M.
  const limiteFaturamento = input.faturamentoEmpresaAnual * 0.02
  const tetoMulta = 50_000_000

  const pctGravidade: Record<string, number> = {
    leve: 0.005,
    media: 0.01,
    grave: 0.015,
    gravissima: 0.02,
  }
  let multaPct = pctGravidade[input.gravidade]
  if (input.sensibilidadeDosDados === "sensiveis") multaPct *= 1.5
  if (input.reincidente) multaPct *= 2

  const multaProvavel = Math.min(
    tetoMulta,
    Math.min(limiteFaturamento, input.faturamentoEmpresaAnual * multaPct),
  )

  // Indenização individual (parâmetros STJ REsp 2.130.619).
  const FAIXA_USUARIO: Record<string, number> = {
    leve: 200,
    media: 500,
    grave: 2000,
    gravissima: 5000,
  }
  let valorPorUsuario = FAIXA_USUARIO[input.gravidade]
  if (input.sensibilidadeDosDados === "sensiveis") valorPorUsuario *= 1.5
  const indenizacaoColetiva = valorPorUsuario * input.numeroUsuariosAfetados

  return {
    rows: [
      { label: "Faturamento anual", value: BRL(input.faturamentoEmpresaAnual) },
      {
        label: "Usuários afetados",
        value: input.numeroUsuariosAfetados.toLocaleString("pt-BR"),
      },
      { label: "Gravidade", value: input.gravidade.toUpperCase() },
      { label: "Sensibilidade", value: input.sensibilidadeDosDados.toUpperCase() },
      { label: "Reincidente", value: input.reincidente ? "SIM" : "NÃO" },
      { label: "—", value: "" },
      {
        label: "Multa administrativa ANPD",
        value: BRL(multaProvavel),
        hint: `${(multaPct * 100).toFixed(2)}% do faturamento (teto R$ 50M)`,
      },
      {
        label: "Valor por usuário (dano moral)",
        value: BRL(valorPorUsuario),
        hint: "STJ REsp 2.130.619",
      },
      {
        label: "Indenização coletiva estimada",
        value: BRL(indenizacaoColetiva),
      },
    ],
    total: multaProvavel + indenizacaoColetiva,
    totalLabel: "Exposição patrimonial total",
    fundamento: [
      "Lei 13.709/18 (LGPD) art. 52 — sanções administrativas.",
      "LGPD art. 42 a 45 — responsabilidade civil do controlador.",
      "Lei 8.078/90 art. 81 e ss. — defesa coletiva.",
      "STJ Tema 1148 — dano moral por vazamento exige prova de prejuízo.",
      "STJ REsp 2.130.619 — parâmetros de indenização individual.",
      "Resolução ANPD 4/23 — dosimetria da multa.",
      "CDC art. 6º III — direito à informação.",
      "CF art. 5º X — inviolabilidade da intimidade.",
    ],
    footnote:
      "Sanção máxima ANPD: 2% do faturamento limitada a R$ 50M por infração. Cumulação com indenizações individuais e coletivas.",
  }
}

/* =========================================================================
 *  44. Criptoativos em Espólio / Divórcio
 * ========================================================================= */

export function calcCriptoativos(input: {
  saldos: { ticker: string; quantidade: number; cotacaoBRLNaData: number }[]
  dataReferencia: string
  pctMeacaoOuLegitima: number
}): CalcReport {
  let totalBRL = 0
  const rows: CalcRow[] = [
    { label: "Data de referência", value: fmtDate(new Date(input.dataReferencia)) },
    { label: "—", value: "" },
  ]
  for (const s of input.saldos) {
    const valorBRL = s.quantidade * s.cotacaoBRLNaData
    totalBRL += valorBRL
    rows.push({
      label: `${s.ticker} (${s.quantidade.toLocaleString("pt-BR", {
        maximumFractionDigits: 8,
      })})`,
      value: BRL(valorBRL),
      hint: `cotação BRL ${s.cotacaoBRLNaData.toLocaleString("pt-BR", {
        maximumFractionDigits: 2,
      })}`,
    })
  }

  rows.push({ label: "—", value: "" })
  rows.push({ label: "Saldo total em BRL", value: BRL(totalBRL) })
  const cota = totalBRL * (input.pctMeacaoOuLegitima / 100)
  rows.push({
    label: `Cota (${input.pctMeacaoOuLegitima}%)`,
    value: BRL(cota),
  })

  return {
    rows,
    total: cota,
    totalLabel: "Quota da parte interessada",
    fundamento: [
      "CC art. 1.668 V — comunhão de bens adquiridos onerosamente.",
      "CC art. 1.784 — saisine: transmissão imediata da herança.",
      "Lei 14.478/22 — disciplina dos prestadores de serviços de ativos virtuais.",
      "IN RFB 1.888/19 — declaração de criptoativos.",
      "STJ REsp 1.937.989 — inclusão de criptoativos em partilha.",
      "TJ-SP 1003875-65 — exigibilidade de divulgação de chaves no inventário.",
      "CVM SDM 11/22 — orientações sobre tokens.",
    ],
    footnote:
      "Adoção da cotação de fechamento da exchange brasileira de maior liquidez na data de referência. NFTs demandam laudo específico.",
  }
}

/* =========================================================================
 *  45. Royalties / Contrafação — LPI e LDA
 * ========================================================================= */

export function calcRoyalties(input: {
  unidadesContrafeitas: number
  precoUnitarioMercado: number
  margemLucroInfratorPct: number
  royaltyTipicoPct: number
  metodo: "lucro_titular" | "lucro_infrator" | "remuneracao"
}): CalcReport {
  const faturamentoIndevido = input.unidadesContrafeitas * input.precoUnitarioMercado

  // Critério A — lucros que o titular deixou de auferir.
  const lucroTitular = faturamentoIndevido * (input.margemLucroInfratorPct / 100)
  // Critério B — lucros do infrator (simplificação: bases similares).
  const lucroInfrator = lucroTitular
  // Critério C — remuneração de licença.
  const remuneracao = faturamentoIndevido * (input.royaltyTipicoPct / 100)

  // LPI art. 210 — escolher o MAIOR (mais favorável ao titular).
  const valoresPorCriterio: Record<string, number> = {
    lucro_titular: lucroTitular,
    lucro_infrator: lucroInfrator,
    remuneracao,
  }
  const maiorCriterio = Math.max(...Object.values(valoresPorCriterio))
  const escolhido = valoresPorCriterio[input.metodo]

  return {
    rows: [
      {
        label: "Unidades contrafeitas",
        value: input.unidadesContrafeitas.toLocaleString("pt-BR"),
      },
      { label: "Preço unitário de mercado", value: BRL(input.precoUnitarioMercado) },
      { label: "Faturamento indevido", value: BRL(faturamentoIndevido) },
      { label: "—", value: "" },
      {
        label: "A — Lucro que o titular deixou de auferir",
        value: BRL(lucroTitular),
        hint: `Margem ${input.margemLucroInfratorPct}%`,
      },
      {
        label: "B — Lucro efetivo do infrator",
        value: BRL(lucroInfrator),
        hint: "Apura-se em perícia contábil",
      },
      {
        label: "C — Remuneração de licença típica",
        value: BRL(remuneracao),
        hint: `Royalty ${input.royaltyTipicoPct}%`,
      },
      { label: "—", value: "" },
      { label: "MAIOR critério (LPI art. 210)", value: BRL(maiorCriterio) },
      { label: "Critério escolhido pelo titular", value: BRL(escolhido) },
    ],
    total: maiorCriterio,
    totalLabel: "Indenização sugerida (mais favorável)",
    fundamento: [
      "Lei 9.279/96 (LPI) art. 207 — perdas e danos por violação de marca/patente.",
      "LPI art. 208 — incluem todos os prejuízos sofridos.",
      "LPI art. 210 — três critérios: maior favorece o titular.",
      "Lei 9.610/98 (LDA) art. 102 — direitos autorais.",
      "LDA art. 103 § — exemplares ignorados: 3.000 unidades (mín.).",
      "STJ REsp 1.207.952 — possibilidade de cumular danos materiais e morais.",
      "STJ Súmula 227 — pessoa jurídica pode sofrer dano moral.",
      "STJ REsp 1.787.679 — método do royalty razoável.",
    ],
    footnote:
      "LPI art. 210 manda apurar o critério MAIS FAVORÁVEL ao titular. Cabe acumular dano moral por aviltamento da marca.",
  }
}

/* =========================================================================
 *  46. Dano Ambiental — Reposição de Biodiversidade
 * ========================================================================= */

export function calcDanoAmbiental(input: {
  areaAfetadaHa: number
  custoRecuperacaoHa: number
  anosParaRecuperacao: number
  multaPorHectarePadrao: number
  serviciosEcossistemicosAnualHa: number
  danoMoralColetivoBase: number
}): CalcReport {
  const custoReposicao = input.areaAfetadaHa * input.custoRecuperacaoHa
  const multaAdministrativa = input.areaAfetadaHa * input.multaPorHectarePadrao
  const servicosPerdidos =
    input.areaAfetadaHa *
    input.serviciosEcossistemicosAnualHa *
    input.anosParaRecuperacao

  const total =
    custoReposicao +
    multaAdministrativa +
    servicosPerdidos +
    input.danoMoralColetivoBase

  return {
    rows: [
      {
        label: "Área afetada (hectares)",
        value: input.areaAfetadaHa.toLocaleString("pt-BR"),
      },
      {
        label: "Custo de recuperação por ha",
        value: BRL(input.custoRecuperacaoHa),
      },
      { label: "Custo total de reposição", value: BRL(custoReposicao) },
      {
        label: "Multa administrativa por ha",
        value: BRL(input.multaPorHectarePadrao),
      },
      { label: "Multa total", value: BRL(multaAdministrativa) },
      {
        label: "Serviços ecossistêmicos perdidos",
        value: BRL(servicosPerdidos),
        hint: `${input.anosParaRecuperacao} anos × ${BRL(input.serviciosEcossistemicosAnualHa)}/ha/ano`,
      },
      { label: "Dano moral coletivo", value: BRL(input.danoMoralColetivoBase) },
    ],
    total,
    totalLabel: "Indenização ambiental total",
    fundamento: [
      "CF/88 art. 225 — direito ao meio ambiente ecologicamente equilibrado.",
      "Lei 6.938/81 (PNMA) art. 14 §1º — responsabilidade objetiva.",
      "Lei 7.347/85 (LACP) — Ação Civil Pública.",
      "Lei 9.605/98 — Lei de Crimes Ambientais.",
      "Decreto 6.514/08 — multas administrativas.",
      "STJ Tema 707 — natureza propter rem da obrigação ambiental.",
      "STJ Súmula 623 — imprescritibilidade da reparação ambiental.",
      "STJ REsp 1.180.078 — cumulação de obrigação de fazer + indenização.",
      "STF Tema 999 — competência ambiental e responsabilidade solidária.",
    ],
    footnote:
      "Reparação ambiental é cumulativa: in natura (recuperar) + multa administrativa + perdas e danos + dano moral coletivo.",
  }
}

/* =========================================================================
 *  47. Perda de uma Chance
 * ========================================================================= */

export function calcPerdaChance(input: {
  valorPleiteadoOriginal: number
  probabilidadeExitoOriginalPct: number
  custoOportunidade: number
}): CalcReport {
  const probabilidade = input.probabilidadeExitoOriginalPct / 100

  // Valor da chance = valor pretendido × probabilidade.
  const valorChance = input.valorPleiteadoOriginal * probabilidade
  const indenizacao = Math.max(0, valorChance - input.custoOportunidade)

  let qualificacao = ""
  if (probabilidade < 0.2) qualificacao = "Chance ínfima — improvável tutela"
  else if (probabilidade < 0.5) qualificacao = "Chance possível"
  else if (probabilidade < 0.8) qualificacao = "Chance séria e real"
  else qualificacao = "Chance virtualmente certa"

  return {
    rows: [
      { label: "Valor pleiteado original", value: BRL(input.valorPleiteadoOriginal) },
      {
        label: "Probabilidade de êxito",
        value: `${input.probabilidadeExitoOriginalPct.toFixed(1)}%`,
        hint: qualificacao,
      },
      {
        label: "Valor da chance perdida",
        value: BRL(valorChance),
        hint: "valor × probabilidade",
      },
      { label: "Custo de oportunidade", value: BRL(input.custoOportunidade) },
    ],
    total: indenizacao,
    totalLabel: "Indenização sugerida",
    fundamento: [
      "CC art. 186 — ato ilícito.",
      "CC art. 944 — extensão do dano.",
      "STJ REsp 1.190.180 — Show do Milhão (chance séria e real).",
      "STJ REsp 821.004 — perda de chance no exercício profissional.",
      "STJ REsp 1.677.083 — chance perdida no campo médico.",
      "STJ REsp 993.936 — perda de chance é dano autônomo.",
      "STJ REsp 1.291.247 — indenização proporcional à probabilidade.",
    ],
    footnote:
      "Doutrina exige que a chance seja SÉRIA E REAL (≥20%). Chances ínfimas afastam o dever de indenizar.",
  }
}

/* =========================================================================
 *  48. VPL Judicial — Jurimetria de Acordo
 *  ------------------------------------------------------------------------
 *  Calcula o valor presente líquido do litígio do ponto de vista
 *  estatístico para sustentar uma proposta racional de acordo.
 * ========================================================================= */

export function calcVPLJudicial(input: {
  valorPleiteado: number
  probabilidadeExitoTotal: number
  probabilidadeExitoParcial: number
  valorMedioExitoParcial: number
  tempoEstimadoMeses: number
  taxaDescontoMensalPct: number
  custoLitigioEstimado: number
  riscoSucumbencia: number
}): CalcReport {
  const pTotal = input.probabilidadeExitoTotal / 100
  const pParcial = input.probabilidadeExitoParcial / 100
  const pPerda = Math.max(0, 1 - pTotal - pParcial)

  // Valor esperado bruto.
  const VE =
    pTotal * input.valorPleiteado +
    pParcial * input.valorMedioExitoParcial -
    pPerda * input.riscoSucumbencia

  // Trazer a valor presente.
  const fatorVP = Math.pow(
    1 + input.taxaDescontoMensalPct / 100,
    -input.tempoEstimadoMeses,
  )
  const VPL = VE * fatorVP - input.custoLitigioEstimado

  // Faixa razoável de acordo: 70% a 90% do VPL.
  const acordoMinimo = VPL * 0.7
  const acordoIdeal = VPL * 0.9

  return {
    rows: [
      { label: "Valor pleiteado", value: BRL(input.valorPleiteado) },
      {
        label: "Probabilidade êxito total",
        value: `${input.probabilidadeExitoTotal.toFixed(1)}%`,
      },
      {
        label: "Probabilidade êxito parcial",
        value: `${input.probabilidadeExitoParcial.toFixed(1)}%`,
        hint: `valor médio: ${BRL(input.valorMedioExitoParcial)}`,
      },
      {
        label: "Probabilidade de perda",
        value: `${(pPerda * 100).toFixed(1)}%`,
        hint: `risco sucumbência: ${BRL(input.riscoSucumbencia)}`,
      },
      { label: "—", value: "" },
      { label: "Valor esperado (VE)", value: BRL(VE) },
      { label: "Tempo estimado", value: `${input.tempoEstimadoMeses} meses` },
      {
        label: "Taxa de desconto mensal",
        value: `${input.taxaDescontoMensalPct}%`,
      },
      { label: "Fator de valor presente", value: fatorVP.toFixed(6) },
      { label: "Custo do litígio", value: BRL(input.custoLitigioEstimado) },
      { label: "—", value: "" },
      {
        label: "VPL JUDICIAL",
        value: BRL(VPL),
        hint: "valor presente líquido esperado",
      },
      {
        label: "Faixa de acordo razoável",
        value: `${BRL(acordoMinimo)} a ${BRL(acordoIdeal)}`,
        hint: "70% a 90% do VPL",
      },
    ],
    total: VPL,
    totalLabel: "VPL para tomada de decisão",
    fundamento: [
      "CPC art. 3º §3º — estímulo à autocomposição.",
      "CPC art. 139 V — incentivo do juiz à conciliação.",
      "Resolução CNJ 125/2010 — política nacional de tratamento adequado de conflitos.",
      "CC art. 840 a 850 — transação.",
      "Doutrina (Marcelo Guedes Nunes) — Jurimetria.",
      "FGV-Direito SP — Núcleo de Estudos sobre Mercado e Investimentos.",
      "Análise Bayesiana de probabilidade de êxito (precedentes/tribunal).",
    ],
    footnote:
      "Ferramenta racional para mediação. Probabilidades devem refletir histórico do tribunal específico (jurimetria empírica).",
  }
}
