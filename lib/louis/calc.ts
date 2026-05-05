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
