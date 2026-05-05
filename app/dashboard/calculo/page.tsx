"use client"

import { useMemo, useState } from "react"
import {
  Activity,
  ArrowLeft,
  Banknote,
  Bitcoin,
  Briefcase,
  Building2,
  Calculator,
  ChartScatter,
  Clock,
  Coins,
  Database,
  FileText,
  Flame,
  Gavel,
  Globe,
  HandCoins,
  Hammer,
  Heart,
  HeartPulse,
  Home,
  KeyRound,
  Landmark,
  Leaf,
  LineChart,
  Pencil,
  Percent,
  PiggyBank,
  Receipt,
  Repeat,
  Scale,
  ScrollText,
  Scroll,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stamp,
  Stethoscope,
  Target,
  Timer,
  TrendingUp,
  TreePine,
  Users,
  Wallet,
  Workflow,
} from "lucide-react"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import { PageHeader } from "@/components/dashboard/page-header"
import {
  calcCorrecao,
  calcTrabalhista,
  calcFGTS,
  calcPASEP,
  calcRMC,
  calcSuperendividamento,
  calcRevisional,
  calcDosimetria,
  calcProgressao,
  calcAluguel,
  calcPensao,
  calcINSS,
  calcDivorcio,
  calcHorasExtras,
  calcInsalubridadePericulosidade,
  calcIndenizacao,
  calcRepeticaoIndebitoTributario,
  calcCondominio,
  calcITCMD,
  calcApuracaoHaveres,
  calcHonorarios,
  calcExcessoExecucao,
  calcDanosEsteticos,
  calcDistratoImobiliario,
  calcUsucapiaoDesapropriacao,
  calcPlanejamentoSucessorio,
  calcPlanejamentoPrevidenciario,
  calcRevisaoVidaToda,
  calcBpcLoas,
  calcRPPS,
  calcLeasingVRG,
  calcAnatocismo,
  calcExclusaoICMS,
  calcPrecoTransferencia,
  calcReorganizacaoSocietaria,
  calcNTEPFAP,
  calcPrescricao,
  calcDiasMulta,
  calcPlanoSaude,
  calcHomeCare,
  calcPrecatorios,
  calcReequilibrio,
  calcLGPD,
  calcCriptoativos,
  calcRoyalties,
  calcDanoAmbiental,
  calcPerdaChance,
  calcVPLJudicial,
  type CalcReport,
} from "@/lib/louis/calc"
import { INDICES_META, type IndiceCode } from "@/lib/louis/indices"

/* ============================ Catálogo de módulos ============================ */

type ModuloId =
  | "correcao"
  | "trabalhista"
  | "fgts"
  | "pasep"
  | "rmc"
  | "superendividamento"
  | "revisional"
  | "dosimetria"
  | "progressao"
  | "aluguel"
  | "pensao"
  | "inss"
  | "divorcio"
  | "horasExtras"
  | "insalubridade"
  | "indenizacao"
  | "tributario"
  | "condominio"
  | "itcmd"
  | "haveres"
  | "honorarios"
  | "excesso"
  | "danosEsteticos"
  | "distrato"
  | "usucapiao"
  | "sucessorio"
  | "previdenciario"
  | "vidaToda"
  | "bpc"
  | "rpps"
  | "leasing"
  | "anatocismo"
  | "teseSeculo"
  | "precoTransferencia"
  | "reorganizacao"
  | "ntepFap"
  | "prescricao"
  | "diasMulta"
  | "planoSaude"
  | "homeCare"
  | "precatorios"
  | "reequilibrio"
  | "lgpd"
  | "cripto"
  | "royalties"
  | "ambiental"
  | "perdaChance"
  | "vpl"

interface ModuloMeta {
  id: ModuloId
  label: string
  descricao: string
  icon: typeof Calculator
  area:
    | "Civil & Contratos"
    | "Bancário & Financeiro"
    | "Trabalhista & Previdenciário"
    | "Criminal & Execução"
    | "Tributário & Empresarial"
    | "Imobiliário & Sucessões"
    | "Saúde & Consumidor"
    | "Ambiental & Difusos"
    | "Estratégia Processual"
  accent: string // cor de destaque do ícone
}

const MODULOS: ModuloMeta[] = [
  {
    id: "correcao",
    label: "Correção de valores",
    descricao: "IPCA, IGP-M, INPC, Selic, TR — atualização monetária com memória ano a ano.",
    icon: Calculator,
    area: "Civil & Contratos",
    accent: "text-emerald-400",
  },
  {
    id: "trabalhista",
    label: "Trabalhista",
    descricao: "Verbas rescisórias completas: saldo, 13º, férias, aviso, FGTS.",
    icon: Briefcase,
    area: "Trabalhista & Previdenciário",
    accent: "text-rose-400",
  },
  {
    id: "fgts",
    label: "FGTS",
    descricao: "Saldo + tese de revisão pelo IPCA contra TR (ADI 5090).",
    icon: Wallet,
    area: "Trabalhista & Previdenciário",
    accent: "text-amber-400",
  },
  {
    id: "pasep",
    label: "PASEP",
    descricao: "Diferenças não creditadas em conta de servidor público (REsp 1874366).",
    icon: Landmark,
    area: "Bancário & Financeiro",
    accent: "text-violet-400",
  },
  {
    id: "rmc",
    label: "RMC e RCC",
    descricao: "Reserva de margem consignável: descontos indevidos + repetição em dobro.",
    icon: Banknote,
    area: "Bancário & Financeiro",
    accent: "text-cyan-400",
  },
  {
    id: "superendividamento",
    label: "Superendividamento",
    descricao: "Mínimo existencial e plano de pagamento (Lei 14.181/21).",
    icon: HandCoins,
    area: "Bancário & Financeiro",
    accent: "text-orange-400",
  },
  {
    id: "revisional",
    label: "Revisional",
    descricao: "Tabela Price vs SAC + identificação de anatocismo.",
    icon: Percent,
    area: "Bancário & Financeiro",
    accent: "text-blue-400",
  },
  {
    id: "dosimetria",
    label: "Dosimetria da Pena",
    descricao: "Método trifásico (CP art. 68): pena-base, intermediária e definitiva.",
    icon: Gavel,
    area: "Criminal & Execução",
    accent: "text-yellow-400",
  },
  {
    id: "progressao",
    label: "Progressão de Regime",
    descricao: "Datas de progressão e LC pelo Pacote Anticrime (LEP art. 112).",
    icon: Scale,
    area: "Criminal & Execução",
    accent: "text-fuchsia-400",
  },
  {
    id: "aluguel",
    label: "Aluguel",
    descricao: "Reajuste anual + atrasados, multa contratual e juros de mora.",
    icon: Home,
    area: "Civil & Contratos",
    accent: "text-sky-400",
  },
  {
    id: "pensao",
    label: "Pensão",
    descricao: "Pensão alimentícia + atrasados corrigidos pelo INPC + Súmula 309.",
    icon: Users,
    area: "Civil & Contratos",
    accent: "text-pink-400",
  },
  {
    id: "inss",
    label: "INSS",
    descricao: "Atrasados de benefício previdenciário (INPC + Selic, EC 113/21).",
    icon: Landmark,
    area: "Trabalhista & Previdenciário",
    accent: "text-teal-400",
  },
  {
    id: "divorcio",
    label: "Divórcio",
    descricao: "Partilha de bens conforme regime + meação líquida.",
    icon: Heart,
    area: "Civil & Contratos",
    accent: "text-red-400",
  },
  // ----------- novos módulos (Lei 14.905/24, fase de conhecimento e tributário) -----------
  {
    id: "horasExtras",
    label: "Horas Extras",
    descricao: "HE com adicional + reflexos em RSR, 13º, férias, FGTS e multa de 40%.",
    icon: Timer,
    area: "Trabalhista & Previdenciário",
    accent: "text-rose-300",
  },
  {
    id: "insalubridade",
    label: "Insalubridade & Periculosidade",
    descricao: "Adicional de 10/20/40% (insalubridade) ou 30% (periculosidade), com reflexos.",
    icon: Flame,
    area: "Trabalhista & Previdenciário",
    accent: "text-amber-300",
  },
  {
    id: "indenizacao",
    label: "Danos Morais e Materiais",
    descricao: "Lucros cessantes + danos emergentes + pensionamento + faixa STJ de moral.",
    icon: ShieldAlert,
    area: "Civil & Contratos",
    accent: "text-rose-400",
  },
  {
    id: "condominio",
    label: "Cotas Condominiais",
    descricao: "Inadimplência com multa de 2%, juros progressivos e honorários convencionais.",
    icon: Building2,
    area: "Civil & Contratos",
    accent: "text-sky-300",
  },
  {
    id: "itcmd",
    label: "ITCMD & Inventário",
    descricao: "Imposto de transmissão, legítima de 50% e colação de doações em vida.",
    icon: Stamp,
    area: "Tributário & Empresarial",
    accent: "text-violet-300",
  },
  {
    id: "tributario",
    label: "Repetição Tributária",
    descricao: "Restituição de tributos pagos a maior (Selic + 1% no mês final, Súmula 188 STJ).",
    icon: Receipt,
    area: "Tributário & Empresarial",
    accent: "text-emerald-300",
  },
  {
    id: "haveres",
    label: "Apuração de Haveres",
    descricao: "Saída de sócio: PL contábil + intangíveis + DCF (CC art. 1.031, Tema 977 STJ).",
    icon: LineChart,
    area: "Tributário & Empresarial",
    accent: "text-cyan-300",
  },
  {
    id: "honorarios",
    label: "Honorários Sucumbenciais",
    descricao: "Faixas escalonadas do CPC art. 85 §3º (Fazenda) ou §2º (entre particulares).",
    icon: Scroll,
    area: "Criminal & Execução",
    accent: "text-yellow-300",
  },
  {
    id: "excesso",
    label: "Excesso de Execução",
    descricao: "Comparação de cálculos para impugnar valor cobrado a maior (CPC art. 525 §4º).",
    icon: Hammer,
    area: "Criminal & Execução",
    accent: "text-fuchsia-300",
  },
  // ----------- Imobiliário & Sucessões -----------
  {
    id: "danosEsteticos",
    label: "Danos Estéticos",
    descricao: "Tabela Aitken-Swan adaptada · Súmula 387 STJ · cumulação com moral e material.",
    icon: Pencil,
    area: "Civil & Contratos",
    accent: "text-rose-300",
  },
  {
    id: "distrato",
    label: "Distrato Imobiliário",
    descricao: "Lei 13.786/18 · retenção, fruição 0,5% a.m., comissão (Tema 938 STJ).",
    icon: Home,
    area: "Imobiliário & Sucessões",
    accent: "text-amber-300",
  },
  {
    id: "usucapiao",
    label: "Usucapião / Desapropriação",
    descricao: "Avaliação + juros compensatórios (12% Súm. 618 ou 6% ADI 2.332) + benfeitorias.",
    icon: TreePine,
    area: "Imobiliário & Sucessões",
    accent: "text-emerald-300",
  },
  {
    id: "sucessorio",
    label: "Planejamento Sucessório",
    descricao: "Inventário × Doação × Holding · ITCMD, ITBI, ágio (Lei 12.973/14).",
    icon: ScrollText,
    area: "Imobiliário & Sucessões",
    accent: "text-violet-300",
  },
  {
    id: "previdenciario",
    label: "Planejamento Previdenciário",
    descricao: "EC 103/19 · 5 regras de transição · pedágio, pontos e idade progressiva.",
    icon: PiggyBank,
    area: "Trabalhista & Previdenciário",
    accent: "text-cyan-300",
  },
  {
    id: "vidaToda",
    label: "Revisão da Vida Toda",
    descricao: "STF Tema 1102 · STJ Tema 999 · diferenças mensais + atrasados (Súm. 85).",
    icon: Repeat,
    area: "Trabalhista & Previdenciário",
    accent: "text-teal-300",
  },
  {
    id: "bpc",
    label: "BPC / LOAS",
    descricao: "Renda per capita · 1/4 SM (LOAS) ou 1/2 SM (STF Tema 27) · gastos de saúde.",
    icon: HandCoins,
    area: "Trabalhista & Previdenciário",
    accent: "text-pink-300",
  },
  {
    id: "rpps",
    label: "RPPS — Servidor Público",
    descricao: "Integralidade, paridade e abate-teto (CF art. 37 XI · Tema 359 STF).",
    icon: ShieldCheck,
    area: "Trabalhista & Previdenciário",
    accent: "text-violet-400",
  },
  {
    id: "leasing",
    label: "Leasing / VRG",
    descricao: "Apuração após retomada · VRG proporcional (Súm. 293 STJ · Tema 643).",
    icon: Banknote,
    area: "Bancário & Financeiro",
    accent: "text-blue-300",
  },
  {
    id: "anatocismo",
    label: "Anatocismo",
    descricao: "Capitalização indevida · MP 2.170-36/01 · Súmulas 539 e 541 STJ.",
    icon: TrendingUp,
    area: "Bancário & Financeiro",
    accent: "text-orange-300",
  },
  {
    id: "teseSeculo",
    label: "Tese do Século — ICMS",
    descricao: "STF Tema 69 · exclusão do ICMS da base do PIS/COFINS · Selic.",
    icon: Receipt,
    area: "Tributário & Empresarial",
    accent: "text-emerald-400",
  },
  {
    id: "precoTransferencia",
    label: "Preço de Transferência",
    descricao: "Lei 14.596/23 (Arm's Length OCDE) · PRL, CPL, PIC, PCEX.",
    icon: Globe,
    area: "Tributário & Empresarial",
    accent: "text-cyan-400",
  },
  {
    id: "reorganizacao",
    label: "Reorganização Societária",
    descricao: "Fusão · Cisão · Incorporação · ITBI, ágio e amortização (Lei 12.973/14).",
    icon: Workflow,
    area: "Tributário & Empresarial",
    accent: "text-yellow-300",
  },
  {
    id: "ntepFap",
    label: "NTEP / FAP",
    descricao: "Fator Acidentário · economia tributária por contestação (Lei 8.212/91).",
    icon: Activity,
    area: "Trabalhista & Previdenciário",
    accent: "text-amber-400",
  },
  {
    id: "prescricao",
    label: "Prescrição Penal",
    descricao: "Punitiva e executória · CP arts. 109, 110, 115 · reincidência e redução.",
    icon: Clock,
    area: "Criminal & Execução",
    accent: "text-fuchsia-400",
  },
  {
    id: "diasMulta",
    label: "Dias-Multa",
    descricao: "CP art. 49 · 1/30 a 5× SM da época do fato · IPCA até execução.",
    icon: Gavel,
    area: "Criminal & Execução",
    accent: "text-yellow-400",
  },
  {
    id: "planoSaude",
    label: "Plano de Saúde",
    descricao: "Reajuste abusivo × ANS · Tema 952 · repetição em dobro (CDC 42).",
    icon: HeartPulse,
    area: "Saúde & Consumidor",
    accent: "text-rose-400",
  },
  {
    id: "homeCare",
    label: "Home Care / Alto Custo",
    descricao: "Lei 14.454/22 (rol exemplificativo) · reembolso + dano moral (Tema 1133).",
    icon: Stethoscope,
    area: "Saúde & Consumidor",
    accent: "text-pink-400",
  },
  {
    id: "precatorios",
    label: "Precatórios e RPVs",
    descricao: "EC 113/21 · EC 136/25 · Selic substituiu IPCA-E + 6%.",
    icon: Landmark,
    area: "Tributário & Empresarial",
    accent: "text-amber-300",
  },
  {
    id: "reequilibrio",
    label: "Reequilíbrio Contratual",
    descricao: "Onerosidade excessiva · Lei 14.133/21 art. 124 · fórmula paramétrica.",
    icon: Scale,
    area: "Tributário & Empresarial",
    accent: "text-violet-300",
  },
  {
    id: "lgpd",
    label: "LGPD — Vazamento",
    descricao: "Multa ANPD (2% · teto R$50M) + dano coletivo · STJ Tema 1148.",
    icon: Database,
    area: "Saúde & Consumidor",
    accent: "text-blue-300",
  },
  {
    id: "cripto",
    label: "Criptoativos",
    descricao: "Espólio / divórcio · Lei 14.478/22 · cotação BRL e cota de meação.",
    icon: Bitcoin,
    area: "Imobiliário & Sucessões",
    accent: "text-orange-400",
  },
  {
    id: "royalties",
    label: "Royalties / Contrafação",
    descricao: "LPI art. 210 (3 critérios — maior) · LDA art. 102 e 103.",
    icon: KeyRound,
    area: "Tributário & Empresarial",
    accent: "text-yellow-300",
  },
  {
    id: "ambiental",
    label: "Dano Ambiental",
    descricao: "Reposição + multa + serviços ecossistêmicos + dano moral coletivo.",
    icon: Leaf,
    area: "Ambiental & Difusos",
    accent: "text-emerald-400",
  },
  {
    id: "perdaChance",
    label: "Perda de uma Chance",
    descricao: "Chance séria e real · valor × probabilidade (REsp 1.190.180 - Show do Milhão).",
    icon: Target,
    area: "Estratégia Processual",
    accent: "text-rose-400",
  },
  {
    id: "vpl",
    label: "VPL Judicial / Jurimetria",
    descricao: "Valor presente líquido para acordos racionais · faixa 70-90% do VPL.",
    icon: ChartScatter,
    area: "Estratégia Processual",
    accent: "text-cyan-300",
  },
]

/* ============================ Página principal ============================ */

export default function LouisPage() {
  const [moduloId, setModuloId] = useState<ModuloId | null>(null)

  const moduloAtivo = useMemo(
    () => MODULOS.find((m) => m.id === moduloId) ?? null,
    [moduloId],
  )

  return (
    <>
      <DashboardTopbar subtitle="Módulo III · Louis — Perícia Contábil" />
      <PageHeader
        index="III"
        eyebrow="Louis"
        title={
          <>
            Perícia contábil com{" "}
            <span className="font-serif italic text-foreground">precisão de centavos</span>.
          </>
        }
        description="Cálculos jurídicos com fundamentação legal e memória analítica pronta para protocolar."
      />

      <div className="px-6 py-8 lg:px-8">
        {moduloAtivo ? (
          <div className="flex flex-col gap-5">
            <button
              type="button"
              onClick={() => setModuloId(null)}
              className="inline-flex w-fit items-center gap-2 text-xs uppercase tracking-[0.22em] text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-3 w-3" />
              Voltar aos módulos
            </button>
            <ModuloRunner modulo={moduloAtivo} />
          </div>
        ) : (
          <ModulosHub onSelect={setModuloId} />
        )}
      </div>
    </>
  )
}

/* ============================ Hub de módulos ============================ */

function ModulosHub({ onSelect }: { onSelect: (id: ModuloId) => void }) {
  const groups = useMemo(() => {
    const map = new Map<string, ModuloMeta[]>()
    for (const m of MODULOS) {
      const arr = map.get(m.area) ?? []
      arr.push(m)
      map.set(m.area, arr)
    }
    return Array.from(map.entries())
  }, [])

  return (
    <div className="flex flex-col gap-8">
      {groups.map(([area, modulos]) => (
        <section key={area} className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <span className="text-[10px] uppercase tracking-[0.28em] text-foreground/55">
              {area}
            </span>
            <span className="h-px flex-1 bg-border/60" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {modulos.map((m) => {
              const Icon = m.icon
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelect(m.id)}
                  className="glass-card flex flex-col items-start gap-3 rounded-2xl border border-border/60 p-5 text-left transition-all hover:-translate-y-0.5 hover:border-foreground/30"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-border/80 bg-secondary/40">
                    <Icon className={"h-4 w-4 " + m.accent} />
                  </div>
                  <span className="font-serif text-base tracking-tight text-foreground">
                    {m.label}
                  </span>
                  <span className="text-[12px] leading-relaxed text-muted-foreground">
                    {m.descricao}
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}

/* ============================ Runner do módulo selecionado ============================ */

function ModuloRunner({ modulo }: { modulo: ModuloMeta }) {
  return (
    <div className="grid gap-5 lg:grid-cols-5">
      {modulo.id === "correcao" ? <CorrecaoForm /> : null}
      {modulo.id === "trabalhista" ? <TrabalhistaForm /> : null}
      {modulo.id === "fgts" ? <FGTSForm /> : null}
      {modulo.id === "pasep" ? <PASEPForm /> : null}
      {modulo.id === "rmc" ? <RMCForm /> : null}
      {modulo.id === "superendividamento" ? <SuperendForm /> : null}
      {modulo.id === "revisional" ? <RevisionalForm /> : null}
      {modulo.id === "dosimetria" ? <DosimetriaForm /> : null}
      {modulo.id === "progressao" ? <ProgressaoForm /> : null}
      {modulo.id === "aluguel" ? <AluguelForm /> : null}
      {modulo.id === "pensao" ? <PensaoForm /> : null}
      {modulo.id === "inss" ? <INSSForm /> : null}
      {modulo.id === "divorcio" ? <DivorcioForm /> : null}
      {modulo.id === "horasExtras" ? <HorasExtrasForm /> : null}
      {modulo.id === "insalubridade" ? <InsalubridadeForm /> : null}
      {modulo.id === "indenizacao" ? <IndenizacaoForm /> : null}
      {modulo.id === "tributario" ? <TributarioForm /> : null}
      {modulo.id === "condominio" ? <CondominioForm /> : null}
      {modulo.id === "itcmd" ? <ITCMDForm /> : null}
      {modulo.id === "haveres" ? <HaveresForm /> : null}
      {modulo.id === "honorarios" ? <HonorariosForm /> : null}
      {modulo.id === "excesso" ? <ExcessoForm /> : null}
      {modulo.id === "danosEsteticos" ? <DanosEsteticosForm /> : null}
      {modulo.id === "distrato" ? <DistratoForm /> : null}
      {modulo.id === "usucapiao" ? <UsucapiaoForm /> : null}
      {modulo.id === "sucessorio" ? <SucessorioForm /> : null}
      {modulo.id === "previdenciario" ? <PrevidenciarioForm /> : null}
      {modulo.id === "vidaToda" ? <VidaTodaForm /> : null}
      {modulo.id === "bpc" ? <BpcForm /> : null}
      {modulo.id === "rpps" ? <RppsForm /> : null}
      {modulo.id === "leasing" ? <LeasingForm /> : null}
      {modulo.id === "anatocismo" ? <AnatocismoForm /> : null}
      {modulo.id === "teseSeculo" ? <TeseSeculoForm /> : null}
      {modulo.id === "precoTransferencia" ? <PrecoTransfForm /> : null}
      {modulo.id === "reorganizacao" ? <ReorganizacaoForm /> : null}
      {modulo.id === "ntepFap" ? <NtepFapForm /> : null}
      {modulo.id === "prescricao" ? <PrescricaoForm /> : null}
      {modulo.id === "diasMulta" ? <DiasMultaForm /> : null}
      {modulo.id === "planoSaude" ? <PlanoSaudeForm /> : null}
      {modulo.id === "homeCare" ? <HomeCareForm /> : null}
      {modulo.id === "precatorios" ? <PrecatoriosForm /> : null}
      {modulo.id === "reequilibrio" ? <ReequilibrioForm /> : null}
      {modulo.id === "lgpd" ? <LgpdForm /> : null}
      {modulo.id === "cripto" ? <CriptoForm /> : null}
      {modulo.id === "royalties" ? <RoyaltiesForm /> : null}
      {modulo.id === "ambiental" ? <AmbientalForm /> : null}
      {modulo.id === "perdaChance" ? <PerdaChanceForm /> : null}
      {modulo.id === "vpl" ? <VplForm /> : null}
    </div>
  )
}

/* ============================ Formulários por módulo ============================ */

function CorrecaoForm() {
  const [valor, setValor] = useState("10000")
  const [inicio, setInicio] = useState("2022-01-01")
  const [fim, setFim] = useState("2026-04-01")
  const [indice, setIndice] = useState<IndiceCode>("ipca")

  const result = useMemo(
    () =>
      calcCorrecao({
        valor: Number(valor) || 0,
        inicio,
        fim,
        indice,
      }),
    [valor, inicio, fim, indice],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Valor original (R$)" value={valor} onChange={setValor} />
        <DateField label="Data inicial" value={inicio} onChange={setInicio} />
        <DateField label="Data final" value={fim} onChange={setFim} />
        <SelectField
          label="Índice oficial"
          value={indice}
          onChange={(v) => setIndice(v as IndiceCode)}
          options={Object.values(INDICES_META).map((m) => ({
            value: m.code,
            label: m.label,
          }))}
        />
      </FormCard>
      <ResultCard report={result} title="Correção de Valores" />
    </>
  )
}

function TrabalhistaForm() {
  const [salario, setSalario] = useState("3500")
  const [admissao, setAdmissao] = useState("2020-03-01")
  const [desligamento, setDesligamento] = useState("2026-03-01")
  const [motivo, setMotivo] = useState<
    "sem_justa_causa" | "pedido_demissao" | "justa_causa" | "rescisao_indireta" | "acordo_484A"
  >("sem_justa_causa")
  const [saldoFGTS, setSaldoFGTS] = useState("18000")
  const [feriasVencidas, setFeriasVencidas] = useState(false)
  const [avisoTrabalhado, setAvisoTrabalhado] = useState(false)

  const result = useMemo(
    () =>
      calcTrabalhista({
        salario: Number(salario) || 0,
        admissao,
        desligamento,
        motivo,
        saldoFGTS: Number(saldoFGTS) || 0,
        feriasVencidas,
        avisoTrabalhado,
      }),
    [salario, admissao, desligamento, motivo, saldoFGTS, feriasVencidas, avisoTrabalhado],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Último salário (R$)" value={salario} onChange={setSalario} />
        <DateField label="Admissão" value={admissao} onChange={setAdmissao} />
        <DateField label="Desligamento" value={desligamento} onChange={setDesligamento} />
        <SelectField
          label="Motivo do desligamento"
          value={motivo}
          onChange={(v) => setMotivo(v as typeof motivo)}
          options={[
            { value: "sem_justa_causa", label: "Dispensa sem justa causa" },
            { value: "pedido_demissao", label: "Pedido de demissão" },
            { value: "justa_causa", label: "Dispensa por justa causa" },
            { value: "rescisao_indireta", label: "Rescisão indireta (CLT 483)" },
            { value: "acordo_484A", label: "Acordo (CLT 484-A)" },
          ]}
        />
        <NumberField
          label="Saldo de FGTS (R$)"
          value={saldoFGTS}
          onChange={setSaldoFGTS}
          help="Base para multa de 40% (sem justa causa) ou 20% (acordo)."
        />
        <CheckboxField
          label="Existem férias vencidas e não gozadas"
          checked={feriasVencidas}
          onChange={setFeriasVencidas}
        />
        <CheckboxField
          label="Aviso pr��vio trabalhado (não indenizar)"
          checked={avisoTrabalhado}
          onChange={setAvisoTrabalhado}
        />
      </FormCard>
      <ResultCard report={result} title="Verbas Rescisórias" />
    </>
  )
}

function FGTSForm() {
  const [salario, setSalario] = useState("3500")
  const [admissao, setAdmissao] = useState("2015-01-01")
  const [fim, setFim] = useState("2026-04-01")
  const [saldo, setSaldo] = useState("38000")
  const [tese, setTese] = useState(true)

  const result = useMemo(
    () =>
      calcFGTS({
        salarioMedio: Number(salario) || 0,
        admissao,
        fim,
        saldoAtual: Number(saldo) || 0,
        aplicarTeseIPCA: tese,
      }),
    [salario, admissao, fim, saldo, tese],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Salário médio (R$)" value={salario} onChange={setSalario} />
        <DateField label="Admissão" value={admissao} onChange={setAdmissao} />
        <DateField label="Data final" value={fim} onChange={setFim} />
        <NumberField label="Saldo atual informado pela CEF (R$)" value={saldo} onChange={setSaldo} />
        <CheckboxField label="Aplicar tese de revisão pelo IPCA (ADI 5090)" checked={tese} onChange={setTese} />
      </FormCard>
      <ResultCard report={result} title="FGTS — Saldo e Tese Revisional" />
    </>
  )
}

function PASEPForm() {
  const [saldo, setSaldo] = useState("12000")
  const [inicio, setInicio] = useState("1985-01-01")
  const [fim, setFim] = useState("1988-10-04")

  const result = useMemo(
    () =>
      calcPASEP({
        saldoInformado: Number(saldo) || 0,
        inicioVinculo: inicio,
        fimVinculo: fim,
      }),
    [saldo, inicio, fim],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Saldo informado pelo BB (R$)" value={saldo} onChange={setSaldo} />
        <DateField label="Início do vínculo público" value={inicio} onChange={setInicio} />
        <DateField label="Fim da contribuição PASEP" value={fim} onChange={setFim} help="Em regra: 04/10/1988" />
      </FormCard>
      <ResultCard report={result} title="PASEP — Diferenças" />
    </>
  )
}

function RMCForm() {
  const [beneficio, setBeneficio] = useState("2500")
  const [desconto, setDesconto] = useState("125")
  const [meses, setMeses] = useState("36")
  const [pagouCartao, setPagouCartao] = useState(false)

  const result = useMemo(
    () =>
      calcRMC({
        beneficio: Number(beneficio) || 0,
        descontoMensal: Number(desconto) || 0,
        mesesDesconto: Number(meses) || 0,
        jaPagouCartao: pagouCartao,
      }),
    [beneficio, desconto, meses, pagouCartao],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Valor do benefício (R$)" value={beneficio} onChange={setBeneficio} />
        <NumberField label="Desconto mensal indevido (R$)" value={desconto} onChange={setDesconto} />
        <NumberField label="Meses de desconto" value={meses} onChange={setMeses} step="1" />
        <CheckboxField label="Cartão consignado já quitado" checked={pagouCartao} onChange={setPagouCartao} />
      </FormCard>
      <ResultCard report={result} title="RMC e RCC — Restituição" />
    </>
  )
}

function SuperendForm() {
  const [renda, setRenda] = useState("3000")
  const [dividas, setDividas] = useState("80000")
  const [credores, setCredores] = useState("4")

  const result = useMemo(
    () =>
      calcSuperendividamento({
        rendaLiquida: Number(renda) || 0,
        totalDividas: Number(dividas) || 0,
        numCredores: Number(credores) || 1,
      }),
    [renda, dividas, credores],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Renda líquida mensal (R$)" value={renda} onChange={setRenda} />
        <NumberField label="Total de dívidas (R$)" value={dividas} onChange={setDividas} />
        <NumberField label="Número de credores" value={credores} onChange={setCredores} step="1" />
      </FormCard>
      <ResultCard report={result} title="Superendividamento — Plano" />
    </>
  )
}

function RevisionalForm() {
  const [valor, setValor] = useState("50000")
  const [taxa, setTaxa] = useState("2.5")
  const [prazo, setPrazo] = useState("60")
  const [parcela, setParcela] = useState("1500")
  const [sistema, setSistema] = useState<"price" | "sac">("price")

  const result = useMemo(
    () =>
      calcRevisional({
        valorContratado: Number(valor) || 0,
        taxaMensalContratada: Number(taxa) || 0,
        prazoMeses: Number(prazo) || 1,
        parcelaPagaInformada: Number(parcela) || 0,
        sistema,
      }),
    [valor, taxa, prazo, parcela, sistema],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Valor contratado (R$)" value={valor} onChange={setValor} />
        <NumberField label="Taxa mensal contratada (%)" value={taxa} onChange={setTaxa} step="0.01" />
        <NumberField label="Prazo (meses)" value={prazo} onChange={setPrazo} step="1" />
        <NumberField label="Parcela cobrada (R$)" value={parcela} onChange={setParcela} />
        <SelectField
          label="Sistema declarado"
          value={sistema}
          onChange={(v) => setSistema(v as "price" | "sac")}
          options={[
            { value: "price", label: "Tabela Price (francês)" },
            { value: "sac", label: "SAC (constante)" },
          ]}
        />
      </FormCard>
      <ResultCard report={result} title="Revisional — Anatocismo" />
    </>
  )
}

function DosimetriaForm() {
  const [min, setMin] = useState("4")
  const [max, setMax] = useState("10")
  const [judiciais, setJudiciais] = useState("2")
  const [agr, setAgr] = useState("1")
  const [aten, setAten] = useState("0")
  const [aumento, setAumento] = useState("0.333") // 1/3
  const [diminuicao, setDiminuicao] = useState("0")

  const result = useMemo(
    () =>
      calcDosimetria({
        penaMinAnos: Number(min) || 0,
        penaMaxAnos: Number(max) || 0,
        circunstanciasJudiciaisDesfavoraveis: Number(judiciais) || 0,
        agravantes: Number(agr) || 0,
        atenuantes: Number(aten) || 0,
        causasAumento: Number(aumento) > 0 ? [Number(aumento)] : [],
        causasDiminuicao: Number(diminuicao) > 0 ? [Number(diminuicao)] : [],
      }),
    [min, max, judiciais, agr, aten, aumento, diminuicao],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Pena mínima (anos)" value={min} onChange={setMin} step="0.1" />
        <NumberField label="Pena máxima (anos)" value={max} onChange={setMax} step="0.1" />
        <NumberField
          label="Circunstâncias judiciais desfavoráveis (0–8)"
          value={judiciais}
          onChange={setJudiciais}
          step="1"
          help="CP art. 59 — culpabilidade, antecedentes, conduta social etc."
        />
        <NumberField label="Agravantes" value={agr} onChange={setAgr} step="1" />
        <NumberField label="Atenuantes" value={aten} onChange={setAten} step="1" />
        <NumberField
          label="Causa de aumento (fração — ex.: 0.333 = 1/3)"
          value={aumento}
          onChange={setAumento}
          step="0.001"
        />
        <NumberField
          label="Causa de diminuição (fração — ex.: 0.5 = 1/2)"
          value={diminuicao}
          onChange={setDiminuicao}
          step="0.001"
        />
      </FormCard>
      <ResultCard report={result} title="Dosimetria — Método Trifásico" />
    </>
  )
}

function ProgressaoForm() {
  const [pena, setPena] = useState("10")
  const [inicio, setInicio] = useState("2024-01-01")
  const [tipo, setTipo] = useState<
    "comum" | "violento" | "hediondo" | "hediondo_morte"
  >("comum")
  const [reincidente, setReincidente] = useState(false)
  const [reincidenciaEsp, setReincidenciaEsp] = useState(false)
  const [bons, setBons] = useState(true)

  const result = useMemo(
    () =>
      calcProgressao({
        penaTotalAnos: Number(pena) || 0,
        inicioCumprimento: inicio,
        tipoCrime: tipo,
        reincidente,
        reincidenciaEspecifica: reincidenciaEsp,
        bonsAntecedentes: bons,
      }),
    [pena, inicio, tipo, reincidente, reincidenciaEsp, bons],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Pena total (anos)" value={pena} onChange={setPena} step="0.1" />
        <DateField label="Início do cumprimento" value={inicio} onChange={setInicio} />
        <SelectField
          label="Tipo de crime"
          value={tipo}
          onChange={(v) => setTipo(v as typeof tipo)}
          options={[
            { value: "comum", label: "Comum (sem violência)" },
            { value: "violento", label: "Com violência ou grave ameaça" },
            { value: "hediondo", label: "Hediondo (sem morte)" },
            { value: "hediondo_morte", label: "Hediondo com resultado morte" },
          ]}
        />
        <CheckboxField label="Reincidente" checked={reincidente} onChange={setReincidente} />
        <CheckboxField
          label="Reincidência específica (em hediondo)"
          checked={reincidenciaEsp}
          onChange={setReincidenciaEsp}
        />
        <CheckboxField label="Bons antecedentes" checked={bons} onChange={setBons} />
      </FormCard>
      <ResultCard report={result} title="Progressão de Regime" />
    </>
  )
}

function AluguelForm() {
  const [valor, setValor] = useState("2500")
  const [inicio, setInicio] = useState("2024-04-01")
  const [reajuste, setReajuste] = useState("2026-04-01")
  const [indice, setIndice] = useState<IndiceCode>("igpm")
  const [meses, setMeses] = useState("3")
  const [multa, setMulta] = useState("10")

  const result = useMemo(
    () =>
      calcAluguel({
        valorAtual: Number(valor) || 0,
        inicioContrato: inicio,
        dataReajuste: reajuste,
        indice,
        mesesAtraso: Number(meses) || 0,
        multaContratual: Number(multa) || 0,
      }),
    [valor, inicio, reajuste, indice, meses, multa],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Aluguel atual (R$)" value={valor} onChange={setValor} />
        <DateField label="Início do contrato" value={inicio} onChange={setInicio} />
        <DateField label="Data do reajuste" value={reajuste} onChange={setReajuste} />
        <SelectField
          label="Índice contratual"
          value={indice}
          onChange={(v) => setIndice(v as IndiceCode)}
          options={Object.values(INDICES_META).map((m) => ({ value: m.code, label: m.label }))}
        />
        <NumberField label="Meses em atraso" value={meses} onChange={setMeses} step="1" />
        <NumberField label="Multa contratual (%)" value={multa} onChange={setMulta} step="0.5" />
      </FormCard>
      <ResultCard report={result} title="Aluguel — Reajuste e Atrasados" />
    </>
  )
}

function PensaoForm() {
  const [renda, setRenda] = useState("5000")
  const [perc, setPerc] = useState("30")
  const [filhos, setFilhos] = useState("2")
  const [meses, setMeses] = useState("6")
  const [inicio, setInicio] = useState("2025-10-01")

  const result = useMemo(
    () =>
      calcPensao({
        rendaAlimentante: Number(renda) || 0,
        percentual: Number(perc) || 0,
        filhos: Number(filhos) || 1,
        mesesAtraso: Number(meses) || 0,
        inicioVigencia: inicio,
      }),
    [renda, perc, filhos, meses, inicio],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Renda do alimentante (R$)" value={renda} onChange={setRenda} />
        <NumberField label="Percentual fixado (%)" value={perc} onChange={setPerc} step="0.5" />
        <NumberField label="Número de filhos" value={filhos} onChange={setFilhos} step="1" />
        <NumberField label="Meses em atraso" value={meses} onChange={setMeses} step="1" />
        <DateField label="Início da vigência da pensão" value={inicio} onChange={setInicio} />
      </FormCard>
      <ResultCard report={result} title="Pensão — Atrasados" />
    </>
  )
}

function INSSForm() {
  const [valor, setValor] = useState("3500")
  const [dib, setDib] = useState("2022-06-01")
  const [conc, setConc] = useState("2026-04-01")
  const [comTeto, setComTeto] = useState(true)

  const result = useMemo(
    () =>
      calcINSS({
        valorBeneficio: Number(valor) || 0,
        dib,
        dataConcessao: conc,
        comTeto,
      }),
    [valor, dib, conc, comTeto],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Valor da RMI (R$)" value={valor} onChange={setValor} />
        <DateField label="DIB — Data Início Benefício" value={dib} onChange={setDib} />
        <DateField label="Data de concessão (sentença)" value={conc} onChange={setConc} />
        <CheckboxField label="Aplicar teto do INSS" checked={comTeto} onChange={setComTeto} />
      </FormCard>
      <ResultCard report={result} title="INSS — Atrasados" />
    </>
  )
}

function DivorcioForm() {
  const [regime, setRegime] = useState<
    "comunhao_parcial" | "comunhao_universal" | "separacao_total" | "participacao_aquestos"
  >("comunhao_parcial")
  const [comuns, setComuns] = useState("500000")
  const [parA, setParA] = useState("50000")
  const [parB, setParB] = useState("30000")
  const [dividas, setDividas] = useState("80000")
  const [casamento, setCasamento] = useState("2010-06-15")
  const [separacao, setSeparacao] = useState("2026-01-01")

  const result = useMemo(
    () =>
      calcDivorcio({
        regime,
        bensComuns: Number(comuns) || 0,
        bensParticularesA: Number(parA) || 0,
        bensParticularesB: Number(parB) || 0,
        dividasComuns: Number(dividas) || 0,
        dataCasamento: casamento,
        dataSeparacao: separacao,
      }),
    [regime, comuns, parA, parB, dividas, casamento, separacao],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <SelectField
          label="Regime de bens"
          value={regime}
          onChange={(v) => setRegime(v as typeof regime)}
          options={[
            { value: "comunhao_parcial", label: "Comunhão parcial" },
            { value: "comunhao_universal", label: "Comunhão universal" },
            { value: "separacao_total", label: "Separação total" },
            { value: "participacao_aquestos", label: "Participação nos aquestos" },
          ]}
        />
        <NumberField label="Bens comuns (R$)" value={comuns} onChange={setComuns} />
        <NumberField label="Particulares de A (R$)" value={parA} onChange={setParA} />
        <NumberField label="Particulares de B (R$)" value={parB} onChange={setParB} />
        <NumberField label="Dívidas comuns (R$)" value={dividas} onChange={setDividas} />
        <DateField label="Data do casamento" value={casamento} onChange={setCasamento} />
        <DateField label="Data da separação de fato" value={separacao} onChange={setSeparacao} />
      </FormCard>
      <ResultCard report={result} title="Divórcio — Partilha" />
    </>
  )
}

/* ============================ Novos formulários (cálculos 14–22) ============================ */

function HorasExtrasForm() {
  const [salario, setSalario] = useState("3500")
  const [jornada, setJornada] = useState("44")
  const [he, setHe] = useState("20")
  const [adicional, setAdicional] = useState("50")
  const [meses, setMeses] = useState("24")
  const [fgtsBase, setFgtsBase] = useState("18000")
  const [multa40, setMulta40] = useState(true)

  const result = useMemo(
    () =>
      calcHorasExtras({
        salarioMensal: Number(salario) || 0,
        jornadaSemanal: Number(jornada) || 44,
        horasExtrasMensais: Number(he) || 0,
        adicionalPct: Number(adicional) || 0,
        mesesPeriodo: Number(meses) || 0,
        saldoFGTSBase: Number(fgtsBase) || 0,
        multa40,
      }),
    [salario, jornada, he, adicional, meses, fgtsBase, multa40],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Salário mensal (R$)" value={salario} onChange={setSalario} />
        <NumberField label="Jornada semanal (horas)" value={jornada} onChange={setJornada} step="1" />
        <NumberField label="HE mensais (média)" value={he} onChange={setHe} step="0.5" />
        <NumberField label="Adicional (%)" value={adicional} onChange={setAdicional} step="5" />
        <NumberField label="Meses do período" value={meses} onChange={setMeses} step="1" />
        <NumberField label="Saldo FGTS base (R$)" value={fgtsBase} onChange={setFgtsBase} />
        <CheckboxField
          label="Aplicar multa de 40% sobre FGTS"
          checked={multa40}
          onChange={setMulta40}
        />
      </FormCard>
      <ResultCard report={result} title="Horas Extras com Reflexos" />
    </>
  )
}

function InsalubridadeForm() {
  const [salario, setSalario] = useState("3500")
  const [modalidade, setModalidade] = useState<"insalubridade" | "periculosidade">(
    "insalubridade",
  )
  const [grau, setGrau] = useState<"minimo" | "medio" | "maximo">("medio")
  const [base, setBase] = useState<"salario_minimo" | "salario_contratual">(
    "salario_minimo",
  )
  const [meses, setMeses] = useState("36")
  const [reflexos, setReflexos] = useState(true)

  const result = useMemo(
    () =>
      calcInsalubridadePericulosidade({
        salarioMensal: Number(salario) || 0,
        modalidade,
        grau,
        baseCalculo: base,
        mesesPeriodo: Number(meses) || 0,
        reflexos,
      }),
    [salario, modalidade, grau, base, meses, reflexos],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Salário mensal (R$)" value={salario} onChange={setSalario} />
        <SelectField
          label="Modalidade"
          value={modalidade}
          onChange={(v) => setModalidade(v as typeof modalidade)}
          options={[
            { value: "insalubridade", label: "Insalubridade (CLT 192)" },
            { value: "periculosidade", label: "Periculosidade (CLT 193)" },
          ]}
        />
        {modalidade === "insalubridade" ? (
          <SelectField
            label="Grau"
            value={grau}
            onChange={(v) => setGrau(v as typeof grau)}
            options={[
              { value: "minimo", label: "Mínimo (10%)" },
              { value: "medio", label: "Médio (20%)" },
              { value: "maximo", label: "Máximo (40%)" },
            ]}
          />
        ) : null}
        <SelectField
          label="Base de cálculo"
          value={base}
          onChange={(v) => setBase(v as typeof base)}
          options={[
            { value: "salario_minimo", label: "Salário mínimo (insalubridade)" },
            { value: "salario_contratual", label: "Salário contratual (periculosidade)" },
          ]}
        />
        <NumberField label="Meses do período" value={meses} onChange={setMeses} step="1" />
        <CheckboxField
          label="Calcular reflexos (RSR, 13º, férias, FGTS)"
          checked={reflexos}
          onChange={setReflexos}
        />
      </FormCard>
      <ResultCard report={result} title="Insalubridade & Periculosidade" />
    </>
  )
}

function IndenizacaoForm() {
  const [emergentes, setEmergentes] = useState("8000")
  const [renda, setRenda] = useState("5000")
  const [meses, setMeses] = useState("6")
  const [pctReducao, setPctReducao] = useState("0")
  const [expectativa, setExpectativa] = useState("0")
  const [faixa, setFaixa] = useState<"leve" | "medio" | "grave" | "gravissimo">(
    "medio",
  )
  const [inicio, setInicio] = useState("2024-01-01")

  const result = useMemo(
    () =>
      calcIndenizacao({
        danosEmergentes: Number(emergentes) || 0,
        rendaMensalLesado: Number(renda) || 0,
        mesesAfastamento: Number(meses) || 0,
        pctReducaoCapacidade: Number(pctReducao) || 0,
        expectativaVidaAnos: Number(expectativa) || 0,
        faixaDanoMoral: faixa,
        inicioFato: inicio,
      }),
    [emergentes, renda, meses, pctReducao, expectativa, faixa, inicio],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField
          label="Danos emergentes (R$)"
          value={emergentes}
          onChange={setEmergentes}
          help="Gastos efetivos comprovados (notas, recibos)."
        />
        <NumberField label="Renda mensal do lesado (R$)" value={renda} onChange={setRenda} />
        <NumberField label="Meses de afastamento" value={meses} onChange={setMeses} step="1" />
        <NumberField
          label="% redução capacidade laboral (incapacidade)"
          value={pctReducao}
          onChange={setPctReducao}
          step="5"
          help="Use 0 se não houver incapacidade permanente."
        />
        <NumberField
          label="Expectativa de vida restante (anos)"
          value={expectativa}
          onChange={setExpectativa}
          step="1"
          help="Para pensionamento (CC art. 950)."
        />
        <SelectField
          label="Faixa de gravidade do dano moral"
          value={faixa}
          onChange={(v) => setFaixa(v as typeof faixa)}
          options={[
            { value: "leve", label: "Leve (R$ 3k–10k)" },
            { value: "medio", label: "Médio (R$ 10k–30k)" },
            { value: "grave", label: "Grave (R$ 30k–100k)" },
            { value: "gravissimo", label: "Gravíssimo (R$ 100k–500k)" },
          ]}
        />
        <DateField label="Data do evento danoso" value={inicio} onChange={setInicio} />
      </FormCard>
      <ResultCard report={result} title="Indenização Civil" />
    </>
  )
}

function TributarioForm() {
  const [valor, setValor] = useState("25000")
  const [pgto, setPgto] = useState("2021-06-15")
  const [restit, setRestit] = useState("2026-04-01")
  const [tipo, setTipo] = useState<"federal" | "estadual" | "municipal">("federal")

  const result = useMemo(
    () =>
      calcRepeticaoIndebitoTributario({
        valorPago: Number(valor) || 0,
        dataPagamento: pgto,
        dataRestituicao: restit,
        tipoTributo: tipo,
      }),
    [valor, pgto, restit, tipo],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Valor pago indevidamente (R$)" value={valor} onChange={setValor} />
        <DateField label="Data do pagamento" value={pgto} onChange={setPgto} />
        <DateField label="Data prevista da restituição" value={restit} onChange={setRestit} />
        <SelectField
          label="Esfera do tributo"
          value={tipo}
          onChange={(v) => setTipo(v as typeof tipo)}
          options={[
            { value: "federal", label: "Federal (IR, IRPJ, CSLL, PIS, COFINS)" },
            { value: "estadual", label: "Estadual (ICMS, IPVA, ITCMD)" },
            { value: "municipal", label: "Municipal (ISS, IPTU, ITBI)" },
          ]}
        />
      </FormCard>
      <ResultCard report={result} title="Repetição de Indébito Tributário" />
    </>
  )
}

function CondominioForm() {
  const [cota, setCota] = useState("850")
  const [meses, setMeses] = useState("8")
  const [inicio, setInicio] = useState("2025-08-01")
  const [multa, setMulta] = useState("2")
  const [juros, setJuros] = useState("1")
  const [hono, setHono] = useState("20")

  const result = useMemo(
    () =>
      calcCondominio({
        cotaMensal: Number(cota) || 0,
        mesesAtraso: Number(meses) || 0,
        inicioInadimplencia: inicio,
        multaPct: Number(multa) || 0,
        jurosMensalPct: Number(juros) || 0,
        honorariosPct: Number(hono) || 0,
      }),
    [cota, meses, inicio, multa, juros, hono],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Cota mensal (R$)" value={cota} onChange={setCota} />
        <NumberField label="Meses em atraso" value={meses} onChange={setMeses} step="1" />
        <DateField label="Início da inadimplência" value={inicio} onChange={setInicio} />
        <NumberField
          label="Multa moratória (%)"
          value={multa}
          onChange={setMulta}
          step="0.5"
          help="Limite legal de 2% (CC art. 1.336 §1º)."
        />
        <NumberField
          label="Juros mensais (%)"
          value={juros}
          onChange={setJuros}
          step="0.5"
          help="1% a.m. legal, ou superior se previsto na convenção."
        />
        <NumberField
          label="Honorários (%)"
          value={hono}
          onChange={setHono}
          step="5"
          help="Percentual fixado em convenção (CPC art. 85)."
        />
      </FormCard>
      <ResultCard report={result} title="Cotas Condominiais em Atraso" />
    </>
  )
}

function ITCMDForm() {
  const [valor, setValor] = useState("800000")
  const [estado, setEstado] = useState("SP")
  const [aliquota, setAliquota] = useState("4")
  const [passivo, setPassivo] = useState("50000")
  const [herdeiros, setHerdeiros] = useState("3")
  const [doacao, setDoacao] = useState("0")

  const result = useMemo(
    () =>
      calcITCMD({
        valorTransmitido: Number(valor) || 0,
        estado,
        aliquota: Number(aliquota) || 0,
        passivoEspolio: Number(passivo) || 0,
        herdeirosNecessarios: Number(herdeiros) || 0,
        doacaoEmVida: Number(doacao) || 0,
      }),
    [valor, estado, aliquota, passivo, herdeiros, doacao],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Valor do acervo bruto (R$)" value={valor} onChange={setValor} />
        <SelectField
          label="Estado da abertura da sucessão"
          value={estado}
          onChange={setEstado}
          options={[
            { value: "SP", label: "São Paulo (4%)" },
            { value: "RJ", label: "Rio de Janeiro (4–8% progressivo)" },
            { value: "MG", label: "Minas Gerais (5%)" },
            { value: "RS", label: "Rio Grande do Sul (3–6%)" },
            { value: "PR", label: "Paraná (4%)" },
            { value: "SC", label: "Santa Catarina (1–8%)" },
            { value: "DF", label: "Distrito Federal (4–6%)" },
            { value: "BA", label: "Bahia (4–8%)" },
            { value: "PE", label: "Pernambuco (2–8%)" },
            { value: "CE", label: "Ceará (2–8%)" },
            { value: "OUTRO", label: "Outro estado" },
          ]}
        />
        <NumberField
          label="Alíquota (%)"
          value={aliquota}
          onChange={setAliquota}
          step="0.5"
          help="Confirmar legislação estadual vigente."
        />
        <NumberField label="Passivo dedutível (R$)" value={passivo} onChange={setPassivo} />
        <NumberField
          label="Herdeiros necessários"
          value={herdeiros}
          onChange={setHerdeiros}
          step="1"
        />
        <NumberField
          label="Doações em vida (R$, p/ colação)"
          value={doacao}
          onChange={setDoacao}
          help="CC art. 2.002 — voltam ao monte para igualar legítimas."
        />
      </FormCard>
      <ResultCard report={result} title="ITCMD & Inventário" />
    </>
  )
}

function HaveresForm() {
  const [pl, setPl] = useState("1500000")
  const [intang, setIntang] = useState("500000")
  const [fluxo, setFluxo] = useState("400000")
  const [taxa, setTaxa] = useState("12")
  const [anos, setAnos] = useState("5")
  const [pct, setPct] = useState("25")
  const [pago, setPago] = useState("0")

  const result = useMemo(
    () =>
      calcApuracaoHaveres({
        patrimonioLiquido: Number(pl) || 0,
        intangiveis: Number(intang) || 0,
        fluxoCaixaAnual: Number(fluxo) || 0,
        taxaDesconto: Number(taxa) || 0,
        anosProjecao: Number(anos) || 1,
        pctParticipacao: Number(pct) || 0,
        valorJaPago: Number(pago) || 0,
      }),
    [pl, intang, fluxo, taxa, anos, pct, pago],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Patrimônio líquido contábil (R$)" value={pl} onChange={setPl} />
        <NumberField
          label="Intangíveis (R$)"
          value={intang}
          onChange={setIntang}
          help="Marca, carteira de clientes, fundo de comércio."
        />
        <NumberField label="Fluxo de caixa anual (R$)" value={fluxo} onChange={setFluxo} />
        <NumberField
          label="Taxa de desconto (% a.a.)"
          value={taxa}
          onChange={setTaxa}
          step="0.5"
          help="WACC ou CDI + prêmio de risco do setor."
        />
        <NumberField label="Anos de projeção" value={anos} onChange={setAnos} step="1" />
        <NumberField
          label="% participação do retirante"
          value={pct}
          onChange={setPct}
          step="0.5"
        />
        <NumberField
          label="Adiantamentos já pagos (R$)"
          value={pago}
          onChange={setPago}
        />
      </FormCard>
      <ResultCard report={result} title="Apuração de Haveres (DCF)" />
    </>
  )
}

function HonorariosForm() {
  const [base, setBase] = useState("100000")
  const [tipo, setTipo] = useState<
    "condenacao" | "proveito_economico" | "valor_causa"
  >("condenacao")
  const [fazenda, setFazenda] = useState(false)
  const [pctMin, setPctMin] = useState("10")
  const [pctMax, setPctMax] = useState("20")

  const result = useMemo(
    () =>
      calcHonorarios({
        base: Number(base) || 0,
        tipoBase: tipo,
        contraFazenda: fazenda,
        pctMin: Number(pctMin) || 10,
        pctMax: Number(pctMax) || 20,
      }),
    [base, tipo, fazenda, pctMin, pctMax],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Valor da base (R$)" value={base} onChange={setBase} />
        <SelectField
          label="Tipo de base"
          value={tipo}
          onChange={(v) => setTipo(v as typeof tipo)}
          options={[
            { value: "condenacao", label: "Valor da condenação" },
            { value: "proveito_economico", label: "Proveito econômico" },
            { value: "valor_causa", label: "Valor da causa atualizado" },
          ]}
        />
        <CheckboxField
          label="Contra a Fazenda Pública (faixas escalonadas §3º)"
          checked={fazenda}
          onChange={setFazenda}
        />
        {!fazenda ? (
          <>
            <NumberField label="Alíquota mínima (%)" value={pctMin} onChange={setPctMin} step="1" />
            <NumberField label="Alíquota máxima (%)" value={pctMax} onChange={setPctMax} step="1" />
          </>
        ) : null}
      </FormCard>
      <ResultCard report={result} title="Honorários Sucumbenciais" />
    </>
  )
}

function ExcessoForm() {
  const [credor, setCredor] = useState("180000")
  const [principal, setPrincipal] = useState("100000")
  const [inicio, setInicio] = useState("2022-01-01")
  const [fim, setFim] = useState("2026-04-01")
  const [indice, setIndice] = useState<IndiceCode>("ipca")
  const [juros, setJuros] = useState("1")
  const [multa, setMulta] = useState("10")
  const [hono, setHono] = useState("10")

  const result = useMemo(
    () =>
      calcExcessoExecucao({
        valorCredor: Number(credor) || 0,
        principalDevido: Number(principal) || 0,
        inicioCorrecao: inicio,
        fimCorrecao: fim,
        indice,
        jurosMensalPct: Number(juros) || 0,
        multaPct: Number(multa) || 0,
        honorariosPct: Number(hono) || 0,
      }),
    [credor, principal, inicio, fim, indice, juros, multa, hono],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField
          label="Valor cobrado pelo credor (R$)"
          value={credor}
          onChange={setCredor}
        />
        <NumberField
          label="Principal devido conforme título (R$)"
          value={principal}
          onChange={setPrincipal}
        />
        <DateField label="Início da correção" value={inicio} onChange={setInicio} />
        <DateField label="Fim da correção (intimação)" value={fim} onChange={setFim} />
        <SelectField
          label="Índice de correção"
          value={indice}
          onChange={(v) => setIndice(v as IndiceCode)}
          options={Object.values(INDICES_META).map((m) => ({
            value: m.code,
            label: m.label,
          }))}
        />
        <NumberField
          label="Juros mensais (%)"
          value={juros}
          onChange={setJuros}
          step="0.1"
          help="1% a.m. legal ou Taxa Legal (Lei 14.905/24)."
        />
        <NumberField
          label="Multa cumprimento (%)"
          value={multa}
          onChange={setMulta}
          step="1"
          help="10% (CPC art. 523 §1º)."
        />
        <NumberField label="Honorários (%)" value={hono} onChange={setHono} step="1" />
      </FormCard>
      <ResultCard report={result} title="Excesso de Execução" />
    </>
  )
}

/* ============================ Novos módulos (parte 1) ============================ */

function DanosEsteticosForm() {
  const [renda, setRenda] = useState("3000")
  const [idade, setIdade] = useState("32")
  const [grau, setGrau] = useState<"minimo" | "medio" | "maximo">("medio")
  const [vis, setVis] = useState<"oculta" | "parcialmente_visivel" | "visivel">("visivel")
  const [exposta, setExposta] = useState(false)

  const result = useMemo(
    () =>
      calcDanosEsteticos({
        rendaMensal: Number(renda) || 0,
        idade: Number(idade) || 0,
        grau,
        visibilidade: vis,
        profissaoExposta: exposta,
      }),
    [renda, idade, grau, vis, exposta],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Renda mensal (R$)" value={renda} onChange={setRenda} />
        <NumberField label="Idade do lesado" value={idade} onChange={setIdade} step="1" />
        <SelectField
          label="Grau da deformidade"
          value={grau}
          onChange={(v) => setGrau(v as typeof grau)}
          options={[
            { value: "minimo", label: "Mínimo" },
            { value: "medio", label: "Médio" },
            { value: "maximo", label: "Máximo" },
          ]}
        />
        <SelectField
          label="Visibilidade"
          value={vis}
          onChange={(v) => setVis(v as typeof vis)}
          options={[
            { value: "oculta", label: "Oculta (sob roupa)" },
            { value: "parcialmente_visivel", label: "Parcialmente visível" },
            { value: "visivel", label: "Visível (face/mãos)" },
          ]}
        />
        <CheckboxField
          label="Profissão de exposição (modelo, vendedor, atleta)"
          checked={exposta}
          onChange={setExposta}
        />
      </FormCard>
      <ResultCard report={result} title="Danos Estéticos" />
    </>
  )
}

function DistratoForm() {
  const [valorPago, setValorPago] = useState("180000")
  const [valorContrato, setValorContrato] = useState("400000")
  const [comissao, setComissao] = useState("16000")
  const [afetacao, setAfetacao] = useState(true)
  const [modalidade, setModalidade] = useState<"incorporacao" | "loteamento">("incorporacao")
  const [imitido, setImitido] = useState(false)
  const [meses, setMeses] = useState("0")

  const result = useMemo(
    () =>
      calcDistratoImobiliario({
        valorPago: Number(valorPago) || 0,
        valorContrato: Number(valorContrato) || 0,
        comissaoCorretagem: Number(comissao) || 0,
        patrimonioAfetacao: afetacao,
        modalidade,
        jaImitidoNaPosse: imitido,
        mesesUsoFruto: Number(meses) || 0,
      }),
    [valorPago, valorContrato, comissao, afetacao, modalidade, imitido, meses],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Valor já pago (R$)" value={valorPago} onChange={setValorPago} />
        <NumberField label="Valor total do contrato (R$)" value={valorContrato} onChange={setValorContrato} />
        <NumberField label="Comissão de corretagem (R$)" value={comissao} onChange={setComissao} />
        <SelectField
          label="Modalidade"
          value={modalidade}
          onChange={(v) => setModalidade(v as typeof modalidade)}
          options={[
            { value: "incorporacao", label: "Incorporação" },
            { value: "loteamento", label: "Loteamento" },
          ]}
        />
        <CheckboxField
          label="Patrimônio de afetação (retenção 50%)"
          checked={afetacao}
          onChange={setAfetacao}
        />
        <CheckboxField label="Já imitido na posse" checked={imitido} onChange={setImitido} />
        {imitido ? (
          <NumberField label="Meses de fruição" value={meses} onChange={setMeses} step="1" />
        ) : null}
      </FormCard>
      <ResultCard report={result} title="Distrato Imobiliário" />
    </>
  )
}

function UsucapiaoForm() {
  const [modalidade, setModalidade] = useState<"usucapiao" | "desapropriacao">("desapropriacao")
  const [area, setArea] = useState("500")
  const [valorM2, setValorM2] = useState("3500")
  const [venal, setVenal] = useState("180000")
  const [data, setData] = useState("2018-01-01")
  const [bNec, setBNec] = useState("0")
  const [bUtil, setBUtil] = useState("0")
  const [jurosComp, setJurosComp] = useState("12")
  const [hono, setHono] = useState("5")

  const result = useMemo(
    () =>
      calcUsucapiaoDesapropriacao({
        modalidade,
        areaM2: Number(area) || 0,
        valorM2Mercado: Number(valorM2) || 0,
        valorVenal: Number(venal) || 0,
        dataImissaoOuPosse: data,
        benfeitoriasNecessarias: Number(bNec) || 0,
        benfeitoriasUteis: Number(bUtil) || 0,
        jurosCompensatoriosPctAA: Number(jurosComp) || 0,
        honorariosPct: Number(hono) || 0,
      }),
    [modalidade, area, valorM2, venal, data, bNec, bUtil, jurosComp, hono],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <SelectField
          label="Modalidade"
          value={modalidade}
          onChange={(v) => setModalidade(v as typeof modalidade)}
          options={[
            { value: "desapropriacao", label: "Desapropriação" },
            { value: "usucapiao", label: "Usucapião" },
          ]}
        />
        <NumberField label="Área (m²)" value={area} onChange={setArea} step="1" />
        <NumberField label="Valor do m² (mercado, R$)" value={valorM2} onChange={setValorM2} />
        <NumberField label="Valor venal (IPTU, R$)" value={venal} onChange={setVenal} />
        <DateField label="Data da imissão / início da posse" value={data} onChange={setData} />
        <NumberField label="Benfeitorias necessárias (R$)" value={bNec} onChange={setBNec} />
        <NumberField label="Benfeitorias úteis (R$)" value={bUtil} onChange={setBUtil} />
        {modalidade === "desapropriacao" ? (
          <>
            <NumberField
              label="Juros compensatórios (% a.a.)"
              value={jurosComp}
              onChange={setJurosComp}
              step="0.5"
              help="12% (Súm. 618 STF) ou 6% (ADI 2.332 — improdutivo)"
            />
            <NumberField label="Honorários (%)" value={hono} onChange={setHono} step="0.5" help="Limite 5% (DL 3.365/41)" />
          </>
        ) : null}
      </FormCard>
      <ResultCard report={result} title="Usucapião / Desapropriação" />
    </>
  )
}

function SucessorioForm() {
  const [patrimonio, setPatrimonio] = useState("5000000")
  const [itcmd, setItcmd] = useState("4")
  const [itbi, setItbi] = useState("3")
  const [pctImoveis, setPctImoveis] = useState("60")
  const [custoCart, setCustoCart] = useState("8000")
  const [custoInv, setCustoInv] = useState("250000")
  const [custoHold, setCustoHold] = useState("35000")
  const [irGc, setIrGc] = useState("15")

  const result = useMemo(
    () =>
      calcPlanejamentoSucessorio({
        patrimonioTotal: Number(patrimonio) || 0,
        itcmdPct: Number(itcmd) || 0,
        itbiPct: Number(itbi) || 0,
        pctImoveisDoPatrimonio: Number(pctImoveis) || 0,
        custoCartorialDoacao: Number(custoCart) || 0,
        custoInventario: Number(custoInv) || 0,
        custoMontagemHolding: Number(custoHold) || 0,
        irGanhoCapitalPct: Number(irGc) || 0,
      }),
    [patrimonio, itcmd, itbi, pctImoveis, custoCart, custoInv, custoHold, irGc],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Patrimônio total (R$)" value={patrimonio} onChange={setPatrimonio} />
        <NumberField label="ITCMD (%)" value={itcmd} onChange={setItcmd} step="0.5" />
        <NumberField label="ITBI (%)" value={itbi} onChange={setItbi} step="0.5" />
        <NumberField
          label="% do patrimônio em imóveis"
          value={pctImoveis}
          onChange={setPctImoveis}
          step="1"
        />
        <NumberField label="Custo cartorial da doação (R$)" value={custoCart} onChange={setCustoCart} />
        <NumberField label="Custo do inventário (R$)" value={custoInv} onChange={setCustoInv} />
        <NumberField label="Custo de montagem da holding (R$)" value={custoHold} onChange={setCustoHold} />
        <NumberField label="IR ganho de capital (%)" value={irGc} onChange={setIrGc} step="0.5" />
      </FormCard>
      <ResultCard report={result} title="Planejamento Sucessório" />
    </>
  )
}

function PrevidenciarioForm() {
  const [sexo, setSexo] = useState<"M" | "F">("M")
  const [idade, setIdade] = useState("60")
  const [tempo, setTempo] = useState("36")
  const [media, setMedia] = useState("4500")
  const [fator, setFator] = useState("0.85")

  const result = useMemo(
    () =>
      calcPlanejamentoPrevidenciario({
        sexo,
        idadeAtual: Number(idade) || 0,
        tempoContribuicaoAtual: Number(tempo) || 0,
        mediaSalarial: Number(media) || 0,
        fatorPrevidenciarioOpcional: Number(fator) || 1,
      }),
    [sexo, idade, tempo, media, fator],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <SelectField
          label="Sexo"
          value={sexo}
          onChange={(v) => setSexo(v as "M" | "F")}
          options={[
            { value: "M", label: "Masculino" },
            { value: "F", label: "Feminino" },
          ]}
        />
        <NumberField label="Idade atual" value={idade} onChange={setIdade} step="1" />
        <NumberField label="Tempo de contribuição (anos)" value={tempo} onChange={setTempo} step="1" />
        <NumberField label="Média salarial pós-1994 (R$)" value={media} onChange={setMedia} />
        <NumberField
          label="Fator previdenciário"
          value={fator}
          onChange={setFator}
          step="0.01"
          help="Apenas para pedágio 50%"
        />
      </FormCard>
      <ResultCard report={result} title="Planejamento Previdenciário" />
    </>
  )
}

/* ============================ Novos módulos (parte 2) ============================ */

function VidaTodaForm() {
  const [rmi, setRmi] = useState("2800")
  const [posBenef, setPosBenef] = useState("3200")
  const [comPre, setComPre] = useState("4100")

  const result = useMemo(
    () =>
      calcRevisaoVidaToda({
        rmiAtual: Number(rmi) || 0,
        mediaPosBenef94: Number(posBenef) || 0,
        mediaIncluindoPre94: Number(comPre) || 0,
      }),
    [rmi, posBenef, comPre],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="RMI atual (R$)" value={rmi} onChange={setRmi} />
        <NumberField label="Média pós-Plano Real (R$)" value={posBenef} onChange={setPosBenef} />
        <NumberField label="Média incluindo pré-1994 (R$)" value={comPre} onChange={setComPre} />
      </FormCard>
      <ResultCard report={result} title="Revisão da Vida Toda" />
    </>
  )
}

function BpcForm() {
  const [renda, setRenda] = useState("1300")
  const [pessoas, setPessoas] = useState("4")
  const [outroIdoso, setOutroIdoso] = useState(false)
  const [saude, setSaude] = useState("0")

  const result = useMemo(
    () =>
      calcBpcLoas({
        rendaTotalFamiliar: Number(renda) || 0,
        numeroPessoas: Number(pessoas) || 1,
        excluiBpcOutroIdoso: outroIdoso,
        gastosSaude: Number(saude) || 0,
      }),
    [renda, pessoas, outroIdoso, saude],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Renda total familiar (R$)" value={renda} onChange={setRenda} />
        <NumberField label="Número de pessoas no grupo" value={pessoas} onChange={setPessoas} step="1" />
        <NumberField label="Gastos com saúde (R$/mês)" value={saude} onChange={setSaude} />
        <CheckboxField
          label="Há outro idoso recebendo BPC (excluir da renda)"
          checked={outroIdoso}
          onChange={setOutroIdoso}
        />
      </FormCard>
      <ResultCard report={result} title="BPC / LOAS" />
    </>
  )
}

function RppsForm() {
  const [remun, setRemun] = useState("18000")
  const [tempo, setTempo] = useState("32")
  const [integral, setIntegral] = useState(true)
  const [paridade, setParidade] = useState(true)
  const [teto, setTeto] = useState("46366")
  const [reaj, setReaj] = useState("4.5")

  const result = useMemo(
    () =>
      calcRPPS({
        ultimaRemuneracao: Number(remun) || 0,
        tempoTotalServico: Number(tempo) || 0,
        integralidade: integral,
        paridade,
        tetoConstitucional: Number(teto) || 0,
        reajusteServidorAtivoPctAA: Number(reaj) || 0,
      }),
    [remun, tempo, integral, paridade, teto, reaj],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Última remuneração (R$)" value={remun} onChange={setRemun} />
        <NumberField label="Tempo total de serviço (anos)" value={tempo} onChange={setTempo} step="1" />
        <NumberField
          label="Teto constitucional (subsídio MST, R$)"
          value={teto}
          onChange={setTeto}
        />
        <NumberField label="Reajuste do ativo (% a.a.)" value={reaj} onChange={setReaj} step="0.5" />
        <CheckboxField label="Integralidade (ingresso até 2003)" checked={integral} onChange={setIntegral} />
        <CheckboxField label="Paridade (vincula ao ativo)" checked={paridade} onChange={setParidade} />
      </FormCard>
      <ResultCard report={result} title="RPPS — Servidor Público" />
    </>
  )
}

function LeasingForm() {
  const [vt, setVt] = useState("80000")
  const [vrg, setVrg] = useState("16000")
  const [pp, setPp] = useState("18")
  const [pt, setPt] = useState("48")
  const [vp, setVp] = useState("1500")
  const [vm, setVm] = useState("55000")

  const result = useMemo(
    () =>
      calcLeasingVRG({
        valorTotalContrato: Number(vt) || 0,
        vrgAntecipadoTotal: Number(vrg) || 0,
        parcelasPagas: Number(pp) || 0,
        parcelasTotais: Number(pt) || 1,
        valorParcela: Number(vp) || 0,
        valorMercadoBemHoje: Number(vm) || 0,
      }),
    [vt, vrg, pp, pt, vp, vm],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Valor total do contrato (R$)" value={vt} onChange={setVt} />
        <NumberField label="VRG antecipado total (R$)" value={vrg} onChange={setVrg} />
        <NumberField label="Parcelas pagas" value={pp} onChange={setPp} step="1" />
        <NumberField label="Parcelas totais" value={pt} onChange={setPt} step="1" />
        <NumberField label="Valor da parcela (R$)" value={vp} onChange={setVp} />
        <NumberField label="Valor de mercado do bem hoje (R$)" value={vm} onChange={setVm} />
      </FormCard>
      <ResultCard report={result} title="Leasing / VRG" />
    </>
  )
}

function AnatocismoForm() {
  const [saldo, setSaldo] = useState("10000")
  const [taxa, setTaxa] = useState("3.5")
  const [meses, setMeses] = useState("24")
  const [pos2000, setPos2000] = useState(true)
  const [pactuado, setPactuado] = useState(false)

  const result = useMemo(
    () =>
      calcAnatocismo({
        saldoDevedor: Number(saldo) || 0,
        taxaContratualAM: Number(taxa) || 0,
        meses: Number(meses) || 0,
        contratoFirmadoApos31032000: pos2000,
        pactuacaoExpressa: pactuado,
      }),
    [saldo, taxa, meses, pos2000, pactuado],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Saldo devedor inicial (R$)" value={saldo} onChange={setSaldo} />
        <NumberField label="Taxa contratual (% a.m.)" value={taxa} onChange={setTaxa} step="0.1" />
        <NumberField label="Período (meses)" value={meses} onChange={setMeses} step="1" />
        <CheckboxField
          label="Contrato firmado após 31/03/2000"
          checked={pos2000}
          onChange={setPos2000}
        />
        <CheckboxField
          label="Há pactuação expressa de capitalização"
          checked={pactuado}
          onChange={setPactuado}
        />
      </FormCard>
      <ResultCard report={result} title="Anatocismo" />
    </>
  )
}

function TeseSeculoForm() {
  const [fat, setFat] = useState("500000")
  const [icms, setIcms] = useState("90000")
  const [pis, setPis] = useState("1.65")
  const [cofins, setCofins] = useState("7.6")
  const [meses, setMeses] = useState("60")

  const result = useMemo(
    () =>
      calcExclusaoICMS({
        faturamentoMensal: Number(fat) || 0,
        icmsDestacadoMensal: Number(icms) || 0,
        pisPct: Number(pis) || 0,
        cofinsPct: Number(cofins) || 0,
        mesesARecuperar: Number(meses) || 0,
      }),
    [fat, icms, pis, cofins, meses],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Faturamento mensal (R$)" value={fat} onChange={setFat} />
        <NumberField label="ICMS destacado mensal (R$)" value={icms} onChange={setIcms} />
        <NumberField label="PIS (%)" value={pis} onChange={setPis} step="0.01" />
        <NumberField label="COFINS (%)" value={cofins} onChange={setCofins} step="0.01" />
        <NumberField
          label="Meses a recuperar"
          value={meses}
          onChange={setMeses}
          step="1"
          help="Limite quinquenal — LC 118/05"
        />
      </FormCard>
      <ResultCard report={result} title="Tese do Século — ICMS" />
    </>
  )
}

function PrecoTransfForm() {
  const [precoPrat, setPrecoPrat] = useState("180")
  const [custoImp, setCustoImp] = useState("160")
  const [margem, setMargem] = useState("20")
  const [tipo, setTipo] = useState<"PRL" | "CPL" | "PIC" | "PCEX">("PRL")
  const [frete, setFrete] = useState("8")
  const [custoNac, setCustoNac] = useState("4")

  const result = useMemo(
    () =>
      calcPrecoTransferencia({
        precoPraticado: Number(precoPrat) || 0,
        custoImportacao: Number(custoImp) || 0,
        margemPRL: Number(margem) || 0,
        tipoOperacao: tipo,
        freteSeguro: Number(frete) || 0,
        custoNacional: Number(custoNac) || 0,
      }),
    [precoPrat, custoImp, margem, tipo, frete, custoNac],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <SelectField
          label="Método aplicável"
          value={tipo}
          onChange={(v) => setTipo(v as typeof tipo)}
          options={[
            { value: "PRL", label: "PRL — Preço Revenda menos Lucro" },
            { value: "CPL", label: "CPL — Custo Produção + Lucro" },
            { value: "PIC", label: "PIC — Preços Independentes" },
            { value: "PCEX", label: "PCEX — Cotação na Exportação" },
          ]}
        />
        <NumberField label="Preço praticado (R$)" value={precoPrat} onChange={setPrecoPrat} />
        <NumberField label="Custo de importação (R$)" value={custoImp} onChange={setCustoImp} />
        <NumberField label="Frete + seguro (R$)" value={frete} onChange={setFrete} />
        <NumberField label="Custo nacional (R$)" value={custoNac} onChange={setCustoNac} />
        <NumberField label="Margem PRL (%)" value={margem} onChange={setMargem} step="1" />
      </FormCard>
      <ResultCard report={result} title="Preço de Transferência" />
    </>
  )
}

function ReorganizacaoForm() {
  const [aA, setAA] = useState("8000000")
  const [aB, setAB] = useState("3000000")
  const [pA, setPA] = useState("1500000")
  const [pB, setPB] = useState("800000")
  const [imo, setImo] = useState("2500000")
  const [itbi, setItbi] = useState("3")
  const [holdingImob, setHoldingImob] = useState(false)
  const [modalidade, setModalidade] = useState<"fusao" | "cisao" | "incorporacao">("incorporacao")
  const [agio, setAgio] = useState("1200000")

  const result = useMemo(
    () =>
      calcReorganizacaoSocietaria({
        ativoTotalEmpresaA: Number(aA) || 0,
        ativoTotalEmpresaB: Number(aB) || 0,
        passivoEmpresaA: Number(pA) || 0,
        passivoEmpresaB: Number(pB) || 0,
        imoveisNaOperacao: Number(imo) || 0,
        itbiPct: Number(itbi) || 0,
        ehHoldingPatrimonial: holdingImob,
        modalidade,
        agioPago: Number(agio) || 0,
      }),
    [aA, aB, pA, pB, imo, itbi, holdingImob, modalidade, agio],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <SelectField
          label="Modalidade"
          value={modalidade}
          onChange={(v) => setModalidade(v as typeof modalidade)}
          options={[
            { value: "incorporacao", label: "Incorporação" },
            { value: "fusao", label: "Fusão" },
            { value: "cisao", label: "Cisão" },
          ]}
        />
        <NumberField label="Ativo Empresa A (R$)" value={aA} onChange={setAA} />
        <NumberField label="Ativo Empresa B (R$)" value={aB} onChange={setAB} />
        <NumberField label="Passivo Empresa A (R$)" value={pA} onChange={setPA} />
        <NumberField label="Passivo Empresa B (R$)" value={pB} onChange={setPB} />
        <NumberField label="Imóveis na operação (R$)" value={imo} onChange={setImo} />
        <NumberField label="Alíquota ITBI (%)" value={itbi} onChange={setItbi} step="0.1" />
        <NumberField label="Ágio pago (R$)" value={agio} onChange={setAgio} />
        <CheckboxField
          label="Atividade preponderante imobiliária (perde imunidade)"
          checked={holdingImob}
          onChange={setHoldingImob}
        />
      </FormCard>
      <ResultCard report={result} title="Reorganização Societária" />
    </>
  )
}

function NtepFapForm() {
  const [folha, setFolha] = useState("2400000")
  const [rat, setRat] = useState<"1" | "2" | "3">("2")
  const [fapAtual, setFapAtual] = useState("1.7")
  const [fapNovo, setFapNovo] = useState("1.0")
  const [meses, setMeses] = useState("24")

  const result = useMemo(
    () =>
      calcNTEPFAP({
        folhaPagamentoAnual: Number(folha) || 0,
        rat: Number(rat) as 1 | 2 | 3,
        fapAtual: Number(fapAtual) || 1,
        fapContestadoEsperado: Number(fapNovo) || 1,
        meses: Number(meses) || 0,
      }),
    [folha, rat, fapAtual, fapNovo, meses],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Folha de pagamento anual (R$)" value={folha} onChange={setFolha} />
        <SelectField
          label="RAT base"
          value={rat}
          onChange={(v) => setRat(v as typeof rat)}
          options={[
            { value: "1", label: "1% — risco baixo" },
            { value: "2", label: "2% — risco médio" },
            { value: "3", label: "3% — risco alto" },
          ]}
        />
        <NumberField label="FAP atual" value={fapAtual} onChange={setFapAtual} step="0.01" />
        <NumberField label="FAP esperado pós-contestação" value={fapNovo} onChange={setFapNovo} step="0.01" />
        <NumberField label="Período projetado (meses)" value={meses} onChange={setMeses} step="1" />
      </FormCard>
      <ResultCard report={result} title="NTEP / FAP" />
    </>
  )
}

function PrescricaoForm() {
  const [pmax, setPmax] = useState("8")
  const [pconc, setPconc] = useState("4")
  const [df, setDf] = useState("2018-06-15")
  const [drd, setDrd] = useState("2019-03-10")
  const [dps, setDps] = useState("")
  const [reinc, setReinc] = useState(false)
  const [reduz, setReduz] = useState(false)

  const result = useMemo(
    () =>
      calcPrescricao({
        penaMaximaAbstrata: Number(pmax) || 0,
        penaConcretaAplicada: Number(pconc) || 0,
        dataFato: df,
        dataRecebimentoDenuncia: drd || undefined,
        dataPublicacaoSentenca: dps || undefined,
        reincidente: reinc,
        menorDe21OuMaiorDe70: reduz,
      }),
    [pmax, pconc, df, drd, dps, reinc, reduz],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Pena máxima abstrata (anos)" value={pmax} onChange={setPmax} step="0.5" />
        <NumberField label="Pena concretamente aplicada (anos)" value={pconc} onChange={setPconc} step="0.5" />
        <DateField label="Data do fato" value={df} onChange={setDf} />
        <DateField label="Recebimento da denúncia" value={drd} onChange={setDrd} />
        <DateField label="Publicação da sentença" value={dps} onChange={setDps} />
        <CheckboxField label="Reincidente (+1/3 na executória)" checked={reinc} onChange={setReinc} />
        <CheckboxField label="≤21 ou ≥70 anos (½ do prazo)" checked={reduz} onChange={setReduz} />
      </FormCard>
      <ResultCard report={result} title="Prescrição Penal" />
    </>
  )
}

function DiasMultaForm() {
  const [dias, setDias] = useState("60")
  const [fracao, setFracao] = useState("1")
  const [df, setDf] = useState("2020-04-10")
  const [dp, setDp] = useState("2026-05-01")

  const result = useMemo(
    () =>
      calcDiasMulta({
        numeroDiasMulta: Number(dias) || 0,
        fracaoSalarioMinimo: Number(fracao) || 0,
        dataDoFato: df,
        dataPagamento: dp,
      }),
    [dias, fracao, df, dp],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Dias-multa (10 a 360)" value={dias} onChange={setDias} step="1" />
        <NumberField
          label="Fração do SM por dia"
          value={fracao}
          onChange={setFracao}
          step="0.1"
          help="1/30 a 5× SM"
        />
        <DateField label="Data do fato" value={df} onChange={setDf} />
        <DateField label="Data do pagamento" value={dp} onChange={setDp} />
      </FormCard>
      <ResultCard report={result} title="Dias-Multa" />
    </>
  )
}

function PlanoSaudeForm() {
  const [mAnt, setMAnt] = useState("450")
  const [reaj, setReaj] = useState("18")
  const [reajANS, setReajANS] = useState("9.6")
  const [meses, setMeses] = useState("12")
  const [juros, setJuros] = useState("1")
  const [tipo, setTipo] = useState<"individual" | "coletivo">("coletivo")

  const result = useMemo(
    () =>
      calcPlanoSaude({
        mensalidadeAnterior: Number(mAnt) || 0,
        reajusteAplicado: Number(reaj) || 0,
        reajusteANS: Number(reajANS) || 0,
        mesesPagosComReajuste: Number(meses) || 0,
        jurosMensalPct: Number(juros) || 0,
        contratoIndividualOuColetivoAdesao: tipo,
      }),
    [mAnt, reaj, reajANS, meses, juros, tipo],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <SelectField
          label="Tipo de contrato"
          value={tipo}
          onChange={(v) => setTipo(v as typeof tipo)}
          options={[
            { value: "individual", label: "Individual / Familiar" },
            { value: "coletivo", label: "Coletivo (empresarial / adesão)" },
          ]}
        />
        <NumberField label="Mensalidade anterior (R$)" value={mAnt} onChange={setMAnt} />
        <NumberField label="Reajuste aplicado (%)" value={reaj} onChange={setReaj} step="0.1" />
        <NumberField label="Reajuste autorizado ANS (%)" value={reajANS} onChange={setReajANS} step="0.1" />
        <NumberField label="Meses pagos com excesso" value={meses} onChange={setMeses} step="1" />
        <NumberField label="Juros mora (% a.m.)" value={juros} onChange={setJuros} step="0.1" />
      </FormCard>
      <ResultCard report={result} title="Plano de Saúde — Reajuste" />
    </>
  )
}

function HomeCareForm() {
  const [custo, setCusto] = useState("12000")
  const [meses, setMeses] = useState("8")
  const [juros, setJuros] = useState("1")
  const [faixa, setFaixa] = useState<"leve" | "medio" | "grave">("grave")

  const result = useMemo(
    () =>
      calcHomeCare({
        custoMensalTratamento: Number(custo) || 0,
        mesesTratamentoNegado: Number(meses) || 0,
        jurosMensalPct: Number(juros) || 0,
        faixaDanoMoral: faixa,
      }),
    [custo, meses, juros, faixa],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Custo mensal do tratamento (R$)" value={custo} onChange={setCusto} />
        <NumberField label="Meses de tratamento negado" value={meses} onChange={setMeses} step="1" />
        <NumberField label="Juros (% a.m.)" value={juros} onChange={setJuros} step="0.1" />
        <SelectField
          label="Gravidade do dano moral"
          value={faixa}
          onChange={(v) => setFaixa(v as typeof faixa)}
          options={[
            { value: "leve", label: "Leve (R$ 8.000)" },
            { value: "medio", label: "Médio (R$ 20.000)" },
            { value: "grave", label: "Grave (R$ 50.000)" },
          ]}
        />
      </FormCard>
      <ResultCard report={result} title="Home Care / Alto Custo" />
    </>
  )
}

function PrecatoriosForm() {
  const [valor, setValor] = useState("85000")
  const [data, setData] = useState("2022-06-30")
  const [ente, setEnte] = useState<"uniao" | "estado" | "municipio">("estado")
  const [modalidade, setModalidade] = useState<"rpv" | "precatorio">("rpv")

  const result = useMemo(
    () =>
      calcPrecatorios({
        valorOriginal: Number(valor) || 0,
        dataExpedicao: data,
        ente,
        modalidade,
      }),
    [valor, data, ente, modalidade],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Valor original (R$)" value={valor} onChange={setValor} />
        <DateField label="Data da expedição" value={data} onChange={setData} />
        <SelectField
          label="Ente devedor"
          value={ente}
          onChange={(v) => setEnte(v as typeof ente)}
          options={[
            { value: "uniao", label: "União (RPV até 60 SM)" },
            { value: "estado", label: "Estado (RPV até 40 SM)" },
            { value: "municipio", label: "Município (RPV até 30 SM)" },
          ]}
        />
        <SelectField
          label="Modalidade"
          value={modalidade}
          onChange={(v) => setModalidade(v as typeof modalidade)}
          options={[
            { value: "rpv", label: "RPV — pequeno valor" },
            { value: "precatorio", label: "Precatório" },
          ]}
        />
      </FormCard>
      <ResultCard report={result} title="Precatórios e RPVs" />
    </>
  )
}

function ReequilibrioForm() {
  const [vc, setVc] = useState("12000000")
  const [coOrig, setCoOrig] = useState("9500000")
  const [coAtual, setCoAtual] = useState("11800000")
  const [ipca, setIpca] = useState("18")
  const [insumo, setInsumo] = useState("45")
  const [pesoIns, setPesoIns] = useState("40")
  const [margem, setMargem] = useState("18")

  const result = useMemo(
    () =>
      calcReequilibrio({
        valorContratoOriginal: Number(vc) || 0,
        custoOperacionalOriginal: Number(coOrig) || 0,
        custoOperacionalAtual: Number(coAtual) || 0,
        inflacaoIPCAAcumuladaPct: Number(ipca) || 0,
        variacaoInsumoEspecificoPct: Number(insumo) || 0,
        pesoInsumoNoContratoPct: Number(pesoIns) || 0,
        margemContratualOriginalPct: Number(margem) || 0,
      }),
    [vc, coOrig, coAtual, ipca, insumo, pesoIns, margem],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Valor original do contrato (R$)" value={vc} onChange={setVc} />
        <NumberField label="Custo operacional original (R$)" value={coOrig} onChange={setCoOrig} />
        <NumberField label="Custo operacional atual (R$)" value={coAtual} onChange={setCoAtual} />
        <NumberField label="IPCA acumulado (%)" value={ipca} onChange={setIpca} step="0.5" />
        <NumberField label="Variação do insumo crítico (%)" value={insumo} onChange={setInsumo} step="0.5" />
        <NumberField label="Peso do insumo no contrato (%)" value={pesoIns} onChange={setPesoIns} step="1" />
        <NumberField label="Margem contratual original (%)" value={margem} onChange={setMargem} step="0.5" />
      </FormCard>
      <ResultCard report={result} title="Reequilíbrio Contratual" />
    </>
  )
}

function LgpdForm() {
  const [fat, setFat] = useState("80000000")
  const [usuarios, setUsuarios] = useState("50000")
  const [grav, setGrav] = useState<"leve" | "media" | "grave" | "gravissima">("grave")
  const [sens, setSens] = useState<"comum" | "sensiveis">("comum")
  const [reinc, setReinc] = useState(false)

  const result = useMemo(
    () =>
      calcLGPD({
        faturamentoEmpresaAnual: Number(fat) || 0,
        numeroUsuariosAfetados: Number(usuarios) || 0,
        gravidade: grav,
        sensibilidadeDosDados: sens,
        reincidente: reinc,
      }),
    [fat, usuarios, grav, sens, reinc],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Faturamento anual (R$)" value={fat} onChange={setFat} />
        <NumberField label="Usuários afetados" value={usuarios} onChange={setUsuarios} step="1" />
        <SelectField
          label="Gravidade"
          value={grav}
          onChange={(v) => setGrav(v as typeof grav)}
          options={[
            { value: "leve", label: "Leve" },
            { value: "media", label: "Média" },
            { value: "grave", label: "Grave" },
            { value: "gravissima", label: "Gravíssima" },
          ]}
        />
        <SelectField
          label="Sensibilidade dos dados"
          value={sens}
          onChange={(v) => setSens(v as typeof sens)}
          options={[
            { value: "comum", label: "Comum (cadastrais)" },
            { value: "sensiveis", label: "Sensíveis (saúde, biometria, etc.)" },
          ]}
        />
        <CheckboxField label="Reincidência" checked={reinc} onChange={setReinc} />
      </FormCard>
      <ResultCard report={result} title="LGPD — Vazamento" />
    </>
  )
}

function CriptoForm() {
  const [data, setData] = useState("2026-05-01")
  const [pct, setPct] = useState("50")
  const [saldos, setSaldos] = useState([
    { ticker: "BTC", quantidade: "0.45", cotacaoBRLNaData: "320000" },
    { ticker: "ETH", quantidade: "3.5", cotacaoBRLNaData: "12000" },
  ])

  const result = useMemo(
    () =>
      calcCriptoativos({
        saldos: saldos.map((s) => ({
          ticker: s.ticker,
          quantidade: Number(s.quantidade) || 0,
          cotacaoBRLNaData: Number(s.cotacaoBRLNaData) || 0,
        })),
        dataReferencia: data,
        pctMeacaoOuLegitima: Number(pct) || 0,
      }),
    [saldos, data, pct],
  )

  function update(idx: number, field: "ticker" | "quantidade" | "cotacaoBRLNaData", value: string) {
    setSaldos((prev) => prev.map((s, i) => (i === idx ? { ...s, [field]: value } : s)))
  }

  return (
    <>
      <FormCard title="Parâmetros">
        <DateField label="Data de referência" value={data} onChange={setData} />
        <NumberField
          label="% da meação ou legítima"
          value={pct}
          onChange={setPct}
          step="1"
          help="Ex.: 50% (meação) ou 25% (1 herdeiro de 4)"
        />
        <div className="flex flex-col gap-2 pt-2">
          <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Carteira
          </span>
          {saldos.map((s, i) => (
            <div key={i} className="grid grid-cols-3 gap-2">
              <input
                aria-label="Ticker"
                value={s.ticker}
                onChange={(e) => update(i, "ticker", e.target.value)}
                className="rounded-md border border-border/70 bg-secondary/30 px-2 py-1.5 text-xs text-foreground outline-none focus:border-foreground/40"
              />
              <input
                aria-label="Quantidade"
                value={s.quantidade}
                onChange={(e) => update(i, "quantidade", e.target.value)}
                className="rounded-md border border-border/70 bg-secondary/30 px-2 py-1.5 text-xs text-foreground outline-none focus:border-foreground/40"
              />
              <input
                aria-label="Cotação BRL"
                value={s.cotacaoBRLNaData}
                onChange={(e) => update(i, "cotacaoBRLNaData", e.target.value)}
                className="rounded-md border border-border/70 bg-secondary/30 px-2 py-1.5 text-xs text-foreground outline-none focus:border-foreground/40"
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              setSaldos((prev) => [
                ...prev,
                { ticker: "", quantidade: "0", cotacaoBRLNaData: "0" },
              ])
            }
            className="mt-1 rounded-md border border-border/60 bg-secondary/30 px-2 py-1.5 text-[11px] uppercase tracking-[0.18em] text-foreground/70 transition-colors hover:bg-secondary/60"
          >
            + Ativo
          </button>
        </div>
      </FormCard>
      <ResultCard report={result} title="Criptoativos em Espólio / Divórcio" />
    </>
  )
}

function RoyaltiesForm() {
  const [unid, setUnid] = useState("12000")
  const [preco, setPreco] = useState("89")
  const [margem, setMargem] = useState("35")
  const [royalty, setRoyalty] = useState("8")
  const [metodo, setMetodo] = useState<"lucro_titular" | "lucro_infrator" | "remuneracao">(
    "lucro_titular",
  )

  const result = useMemo(
    () =>
      calcRoyalties({
        unidadesContrafeitas: Number(unid) || 0,
        precoUnitarioMercado: Number(preco) || 0,
        margemLucroInfratorPct: Number(margem) || 0,
        royaltyTipicoPct: Number(royalty) || 0,
        metodo,
      }),
    [unid, preco, margem, royalty, metodo],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Unidades contrafeitas" value={unid} onChange={setUnid} step="1" />
        <NumberField label="Preço unitário (R$)" value={preco} onChange={setPreco} />
        <NumberField label="Margem de lucro (%)" value={margem} onChange={setMargem} step="1" />
        <NumberField label="Royalty típico do setor (%)" value={royalty} onChange={setRoyalty} step="0.5" />
        <SelectField
          label="Critério escolhido (LPI 210)"
          value={metodo}
          onChange={(v) => setMetodo(v as typeof metodo)}
          options={[
            { value: "lucro_titular", label: "A — Lucros que o titular deixou de auferir" },
            { value: "lucro_infrator", label: "B — Lucros do infrator" },
            { value: "remuneracao", label: "C — Remuneração de licença" },
          ]}
        />
      </FormCard>
      <ResultCard report={result} title="Royalties / Contrafação" />
    </>
  )
}

function AmbientalForm() {
  const [area, setArea] = useState("80")
  const [custoHa, setCustoHa] = useState("18000")
  const [anos, setAnos] = useState("15")
  const [multaHa, setMultaHa] = useState("8000")
  const [serv, setServ] = useState("1500")
  const [danoMoral, setDanoMoral] = useState("400000")

  const result = useMemo(
    () =>
      calcDanoAmbiental({
        areaAfetadaHa: Number(area) || 0,
        custoRecuperacaoHa: Number(custoHa) || 0,
        anosParaRecuperacao: Number(anos) || 0,
        multaPorHectarePadrao: Number(multaHa) || 0,
        serviciosEcossistemicosAnualHa: Number(serv) || 0,
        danoMoralColetivoBase: Number(danoMoral) || 0,
      }),
    [area, custoHa, anos, multaHa, serv, danoMoral],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Área afetada (hectares)" value={area} onChange={setArea} step="0.5" />
        <NumberField label="Custo recuperação por ha (R$)" value={custoHa} onChange={setCustoHa} />
        <NumberField label="Anos para recuperação" value={anos} onChange={setAnos} step="1" />
        <NumberField label="Multa administrativa por ha (R$)" value={multaHa} onChange={setMultaHa} />
        <NumberField
          label="Serviços ecossistêmicos anuais por ha (R$)"
          value={serv}
          onChange={setServ}
        />
        <NumberField label="Dano moral coletivo base (R$)" value={danoMoral} onChange={setDanoMoral} />
      </FormCard>
      <ResultCard report={result} title="Dano Ambiental" />
    </>
  )
}

function PerdaChanceForm() {
  const [valor, setValor] = useState("500000")
  const [prob, setProb] = useState("60")
  const [custo, setCusto] = useState("0")

  const result = useMemo(
    () =>
      calcPerdaChance({
        valorPleiteadoOriginal: Number(valor) || 0,
        probabilidadeExitoOriginalPct: Number(prob) || 0,
        custoOportunidade: Number(custo) || 0,
      }),
    [valor, prob, custo],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Valor pleiteado original (R$)" value={valor} onChange={setValor} />
        <NumberField
          label="Probabilidade de êxito original (%)"
          value={prob}
          onChange={setProb}
          step="1"
          help="Recomendado ≥ 20% (chance séria e real)"
        />
        <NumberField label="Custo de oportunidade (R$)" value={custo} onChange={setCusto} />
      </FormCard>
      <ResultCard report={result} title="Perda de uma Chance" />
    </>
  )
}

function VplForm() {
  const [valor, setValor] = useState("800000")
  const [pTotal, setPTotal] = useState("35")
  const [pParcial, setPParcial] = useState("30")
  const [vMedio, setVMedio] = useState("280000")
  const [meses, setMeses] = useState("48")
  const [taxa, setTaxa] = useState("0.85")
  const [custo, setCusto] = useState("40000")
  const [risco, setRisco] = useState("90000")

  const result = useMemo(
    () =>
      calcVPLJudicial({
        valorPleiteado: Number(valor) || 0,
        probabilidadeExitoTotal: Number(pTotal) || 0,
        probabilidadeExitoParcial: Number(pParcial) || 0,
        valorMedioExitoParcial: Number(vMedio) || 0,
        tempoEstimadoMeses: Number(meses) || 0,
        taxaDescontoMensalPct: Number(taxa) || 0,
        custoLitigioEstimado: Number(custo) || 0,
        riscoSucumbencia: Number(risco) || 0,
      }),
    [valor, pTotal, pParcial, vMedio, meses, taxa, custo, risco],
  )

  return (
    <>
      <FormCard title="Parâmetros">
        <NumberField label="Valor pleiteado (R$)" value={valor} onChange={setValor} />
        <NumberField label="Probabilidade êxito TOTAL (%)" value={pTotal} onChange={setPTotal} step="1" />
        <NumberField label="Probabilidade êxito PARCIAL (%)" value={pParcial} onChange={setPParcial} step="1" />
        <NumberField label="Valor médio do êxito parcial (R$)" value={vMedio} onChange={setVMedio} />
        <NumberField label="Tempo estimado (meses)" value={meses} onChange={setMeses} step="1" />
        <NumberField label="Taxa de desconto (% a.m.)" value={taxa} onChange={setTaxa} step="0.05" />
        <NumberField label="Custo do litígio (R$)" value={custo} onChange={setCusto} />
        <NumberField label="Risco de sucumbência (R$)" value={risco} onChange={setRisco} />
      </FormCard>
      <ResultCard report={result} title="VPL Judicial / Jurimetria" />
    </>
  )
}

/* ============================ Componentes compartilhados ============================ */

function FormCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="glass-card flex flex-col gap-5 rounded-2xl p-6 lg:col-span-2">
      <div className="flex items-center gap-2">
        <Sparkles className="h-3.5 w-3.5 text-gold" />
        <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          {title}
        </span>
      </div>
      {children}
    </div>
  )
}

function ResultCard({ report, title }: { report: CalcReport; title: string }) {
  const totalLabel = report.totalLabel ?? "Total"
  const totalText =
    typeof report.total === "number"
      ? Number.isFinite(report.total)
        ? report.total.toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL",
            minimumFractionDigits: 2,
          })
        : "—"
      : "—"

  return (
    <div className="lg:col-span-3">
      <div className="glass-card flex h-full min-h-[460px] flex-col overflow-hidden rounded-2xl">
        <header className="flex items-center justify-between border-b border-border/60 px-5 py-3">
          <div className="flex items-center gap-2">
            <Coins className="h-3.5 w-3.5 text-gold" />
            <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Memória de cálculo · Louis
            </span>
          </div>
          <span className="font-serif text-sm tracking-tight text-foreground">{title}</span>
        </header>

        <div className="flex-1 overflow-y-auto p-6">
          {report.rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Preencha os parâmetros para gerar a memória.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border/60">
              {report.rows.map((r, idx) => (
                <li
                  key={`${r.label}-${idx}`}
                  className="flex items-start justify-between gap-4 py-2.5"
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                      {r.label}
                    </span>
                    {r.hint ? (
                      <span className="mt-0.5 text-[11px] text-muted-foreground/80">
                        {r.hint}
                      </span>
                    ) : null}
                  </div>
                  <span className="shrink-0 text-right font-mono text-sm text-foreground">
                    {r.value}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {report.fundamento.length > 0 ? (
            <section className="mt-6 flex flex-col gap-2 rounded-xl border border-border/60 bg-secondary/20 p-4">
              <div className="flex items-center gap-2">
                <FileText className="h-3.5 w-3.5 text-gold" />
                <span className="text-[10px] uppercase tracking-[0.22em] text-gold/80">
                  Fundamentação legal
                </span>
              </div>
              <ul className="flex flex-col gap-1.5">
                {report.fundamento.map((f, idx) => (
                  <li
                    key={idx}
                    className="text-[12px] leading-relaxed text-muted-foreground"
                  >
                    {f}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <footer className="border-t border-border/60 bg-background/40 px-6 py-4">
          <div className="flex items-end justify-between gap-3">
            <div className="flex flex-col">
              <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                {totalLabel}
              </span>
              <span className="font-serif text-3xl tracking-tight gold-text">{totalText}</span>
            </div>
            {report.footnote ? (
              <span className="max-w-[60%] text-right text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                {report.footnote}
              </span>
            ) : null}
          </div>
        </footer>
      </div>
    </div>
  )
}

function NumberField({
  label,
  value,
  onChange,
  step = "0.01",
  help,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  step?: string
  help?: string
}) {
  return (
    <div className="flex flex-col gap-2">
      <label className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
        {label}
      </label>
      <input
        inputMode="decimal"
        type="number"
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 rounded-md border border-border/80 bg-background/60 px-3 font-mono text-sm text-foreground outline-none transition-colors focus:border-gold/50"
      />
      {help ? <span className="text-[10px] text-muted-foreground">{help}</span> : null}
    </div>
  )
}

function DateField({
  label,
  value,
  onChange,
  help,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  help?: string
}) {
  return (
    <div className="flex flex-col gap-2">
      <label className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
        {label}
      </label>
      <input
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 rounded-md border border-border/80 bg-background/60 px-3 font-mono text-sm text-foreground outline-none transition-colors focus:border-gold/50"
      />
      {help ? <span className="text-[10px] text-muted-foreground">{help}</span> : null}
    </div>
  )
}

function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  options: { value: string; label: string }[]
}) {
  return (
    <div className="flex flex-col gap-2">
      <label className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
        {label}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground outline-none transition-colors focus:border-gold/50"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  )
}

function CheckboxField({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <label className="flex cursor-pointer items-center gap-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-border/80 bg-background/60 text-gold focus:ring-gold/40"
      />
      <span className="text-xs text-muted-foreground">{label}</span>
    </label>
  )
}
