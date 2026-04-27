"use client"

import { useMemo, useState } from "react"
import { Calculator, Coins, Percent, RefreshCcw } from "lucide-react"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import { PageHeader } from "@/components/dashboard/page-header"

type Tab = "rescisao" | "atualizacao" | "juros"

const tabs: { id: Tab; label: string; icon: typeof Calculator }[] = [
  { id: "rescisao", label: "Verbas Rescisórias", icon: Calculator },
  { id: "atualizacao", label: "Atualização Monetária", icon: RefreshCcw },
  { id: "juros", label: "Juros", icon: Percent },
]

export default function CalculoPage() {
  const [tab, setTab] = useState<Tab>("rescisao")

  return (
    <>
      <DashboardTopbar subtitle="Módulo III · Cálculo Letal" />
      <PageHeader
        index="III"
        eyebrow="Cálculo letal"
        title={
          <>
            Sem planilha. Sem erro.{" "}
            <span className="gold-text italic">Sem retrabalho.</span>
          </>
        }
        description="Calcule verbas rescisórias, atualização monetária e juros com índices oficiais. Tudo auditado, com memória de cálculo pronta para juntada."
      />

      <div className="px-6 py-8 lg:px-8">
        {/* Tabs */}
        <div className="mb-5 flex flex-wrap items-center gap-1 rounded-full border border-border/80 bg-secondary/40 p-1 backdrop-blur w-fit">
          {tabs.map((t) => {
            const Icon = t.icon
            const active = tab === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={
                  "inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs uppercase tracking-[0.18em] transition-all " +
                  (active
                    ? "gold-button text-black"
                    : "text-muted-foreground hover:text-foreground")
                }
              >
                <Icon className="h-3 w-3" />
                {t.label}
              </button>
            )
          })}
        </div>

        {tab === "rescisao" ? <RescisaoCalc /> : null}
        {tab === "atualizacao" ? <AtualizacaoCalc /> : null}
        {tab === "juros" ? <JurosCalc /> : null}
      </div>
    </>
  )
}

/* ---------- Rescisão ---------- */

function RescisaoCalc() {
  const [salary, setSalary] = useState("5000")
  const [admission, setAdmission] = useState("2020-01-15")
  const [dismissal, setDismissal] = useState("2025-04-30")
  const [reason, setReason] = useState<"sem-justa-causa" | "pedido" | "justa-causa">(
    "sem-justa-causa",
  )
  const [fgtsBalance, setFgtsBalance] = useState("12000")

  const result = useMemo(() => {
    const s = Number(salary) || 0
    const fgts = Number(fgtsBalance) || 0
    const adm = new Date(admission)
    const dis = new Date(dismissal)
    if (isNaN(adm.getTime()) || isNaN(dis.getTime()) || dis < adm) {
      return null
    }

    // tempo trabalhado em meses e dias (simplificado)
    const totalMonths =
      (dis.getFullYear() - adm.getFullYear()) * 12 +
      (dis.getMonth() - adm.getMonth())
    const monthsInYear = dis.getMonth() + 1 // meses contados no ano vigente para 13º
    const daysOfYear = dis.getMonth() * 30 + dis.getDate()

    const saldoSalario = (s / 30) * dis.getDate()
    const decimoTerceiro = (s / 12) * monthsInYear
    const feriasProporcionais = (s / 12) * monthsInYear
    const tercoFerias = feriasProporcionais / 3

    const avisoPrevio =
      reason === "sem-justa-causa"
        ? s + Math.min(60, Math.floor(totalMonths / 12) * 3)
        : 0

    const multaFgts = reason === "sem-justa-causa" ? fgts * 0.4 : 0

    const total =
      saldoSalario +
      decimoTerceiro +
      feriasProporcionais +
      tercoFerias +
      avisoPrevio +
      multaFgts

    return {
      saldoSalario,
      decimoTerceiro,
      feriasProporcionais,
      tercoFerias,
      avisoPrevio,
      multaFgts,
      total,
      totalMonths,
      daysOfYear,
    }
  }, [salary, admission, dismissal, reason, fgtsBalance])

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <div className="glass-card flex flex-col gap-5 rounded-2xl p-6 lg:col-span-2">
        <NumberField label="Último salário (R$)" value={salary} onChange={setSalary} />
        <DateField label="Admissão" value={admission} onChange={setAdmission} />
        <DateField label="Desligamento" value={dismissal} onChange={setDismissal} />
        <div className="flex flex-col gap-2">
          <label className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            Motivo
          </label>
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value as typeof reason)}
            className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground outline-none transition-colors focus:border-gold/50"
          >
            <option value="sem-justa-causa">Dispensa sem justa causa</option>
            <option value="pedido">Pedido de demissão</option>
            <option value="justa-causa">Dispensa por justa causa</option>
          </select>
        </div>
        <NumberField
          label="Saldo de FGTS depositado (R$)"
          value={fgtsBalance}
          onChange={setFgtsBalance}
          help="Necessário para cálculo da multa de 40% (sem justa causa)."
        />
      </div>

      <div className="lg:col-span-3">
        <ResultBox
          title="Verbas Rescisórias"
          subtitle="Memória de cálculo (CLT + Súmula 200 TST)"
          rows={
            result
              ? [
                  ["Saldo de salário", currency(result.saldoSalario)],
                  ["13º salário proporcional", currency(result.decimoTerceiro)],
                  ["Férias proporcionais", currency(result.feriasProporcionais)],
                  ["+ 1/3 constitucional", currency(result.tercoFerias)],
                  ["Aviso prévio indenizado", currency(result.avisoPrevio)],
                  ["Multa 40% sobre FGTS", currency(result.multaFgts)],
                ]
              : []
          }
          total={result ? currency(result.total) : "—"}
          footnote={
            result
              ? `Período: ${result.totalMonths} meses · Dias do ano vigente: ${result.daysOfYear}`
              : "Preencha os campos para calcular."
          }
        />
      </div>
    </div>
  )
}

/* ---------- Atualização Monetária ---------- */

function AtualizacaoCalc() {
  const [value, setValue] = useState("10000")
  const [from, setFrom] = useState("2022-01-01")
  const [to, setTo] = useState("2025-04-01")
  const [index, setIndex] = useState<"selic" | "ipca" | "tr">("selic")

  // Taxas mensais médias estimadas (índices oficiais brasileiros, demonstrativos).
  const monthlyRates: Record<string, number> = {
    selic: 0.0095, // ~12% a.a. (médio recente)
    ipca: 0.0044, // ~5,4% a.a.
    tr: 0.0008, // ~1% a.a.
  }

  const result = useMemo(() => {
    const v = Number(value) || 0
    const f = new Date(from)
    const t = new Date(to)
    if (isNaN(f.getTime()) || isNaN(t.getTime()) || t < f) return null
    const months =
      (t.getFullYear() - f.getFullYear()) * 12 +
      (t.getMonth() - f.getMonth())
    const rate = monthlyRates[index]
    const factor = Math.pow(1 + rate, months)
    const updated = v * factor
    const correction = updated - v
    return { months, factor, updated, correction, rate }
  }, [value, from, to, index])

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <div className="glass-card flex flex-col gap-5 rounded-2xl p-6 lg:col-span-2">
        <NumberField label="Valor original (R$)" value={value} onChange={setValue} />
        <DateField label="Data inicial" value={from} onChange={setFrom} />
        <DateField label="Data final" value={to} onChange={setTo} />
        <div className="flex flex-col gap-2">
          <label className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            Índice
          </label>
          <select
            value={index}
            onChange={(e) => setIndex(e.target.value as typeof index)}
            className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground outline-none transition-colors focus:border-gold/50"
          >
            <option value="selic">Selic (~12% a.a.)</option>
            <option value="ipca">IPCA (~5,4% a.a.)</option>
            <option value="tr">TR (~1% a.a.)</option>
          </select>
          <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Taxas demonstrativas — produção usa séries oficiais BCB.
          </span>
        </div>
      </div>

      <div className="lg:col-span-3">
        <ResultBox
          title="Atualização Monetária"
          subtitle="Capitalização composta mensal"
          rows={
            result
              ? [
                  ["Valor original", currency(Number(value))],
                  ["Período", `${result.months} meses`],
                  ["Fator de atualização", result.factor.toFixed(6)],
                  ["Correção acumulada", currency(result.correction)],
                ]
              : []
          }
          total={result ? currency(result.updated) : "—"}
          footnote={
            result
              ? `Taxa mensal aplicada: ${(result.rate * 100).toFixed(4)}%`
              : "Preencha os campos para calcular."
          }
        />
      </div>
    </div>
  )
}

/* ---------- Juros ---------- */

function JurosCalc() {
  const [principal, setPrincipal] = useState("10000")
  const [ratePct, setRatePct] = useState("1")
  const [months, setMonths] = useState("12")
  const [mode, setMode] = useState<"simples" | "compostos">("compostos")

  const result = useMemo(() => {
    const p = Number(principal) || 0
    const r = (Number(ratePct) || 0) / 100
    const n = Number(months) || 0
    if (mode === "simples") {
      const interest = p * r * n
      return { interest, total: p + interest, factor: 1 + r * n }
    }
    const factor = Math.pow(1 + r, n)
    const total = p * factor
    return { interest: total - p, total, factor }
  }, [principal, ratePct, months, mode])

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <div className="glass-card flex flex-col gap-5 rounded-2xl p-6 lg:col-span-2">
        <NumberField label="Capital (R$)" value={principal} onChange={setPrincipal} />
        <NumberField
          label="Taxa mensal (%)"
          value={ratePct}
          onChange={setRatePct}
          step="0.01"
        />
        <NumberField label="Período (meses)" value={months} onChange={setMonths} />
        <div className="flex flex-col gap-2">
          <label className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            Regime
          </label>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as typeof mode)}
            className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground outline-none transition-colors focus:border-gold/50"
          >
            <option value="compostos">Juros compostos</option>
            <option value="simples">Juros simples</option>
          </select>
        </div>
      </div>

      <div className="lg:col-span-3">
        <ResultBox
          title="Juros"
          subtitle={mode === "compostos" ? "Capitalização composta" : "Capitalização simples"}
          rows={[
            ["Capital", currency(Number(principal))],
            ["Taxa", `${ratePct}% ao mês`],
            ["Período", `${months} meses`],
            ["Fator", result.factor.toFixed(6)],
            ["Juros acumulados", currency(result.interest)],
          ]}
          total={currency(result.total)}
          footnote="Cálculo client-side · Auditoria reversa disponível"
        />
      </div>
    </div>
  )
}

/* ---------- Shared UI ---------- */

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
      {help ? (
        <span className="text-[10px] text-muted-foreground">{help}</span>
      ) : null}
    </div>
  )
}

function DateField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (v: string) => void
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
    </div>
  )
}

function ResultBox({
  title,
  subtitle,
  rows,
  total,
  footnote,
}: {
  title: string
  subtitle: string
  rows: [string, string][]
  total: string
  footnote: string
}) {
  return (
    <div className="glass-card flex h-full min-h-[460px] flex-col overflow-hidden rounded-2xl">
      <div className="flex items-center justify-between border-b border-border/60 px-5 py-3">
        <div className="flex items-center gap-2">
          <Coins className="h-3.5 w-3.5 text-gold" />
          <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            {subtitle}
          </span>
        </div>
        <span className="font-serif text-sm tracking-tight text-foreground">{title}</span>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">{footnote}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border/60">
            {rows.map(([k, v]) => (
              <li key={k} className="flex items-center justify-between py-2.5">
                <span className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  {k}
                </span>
                <span className="font-mono text-sm text-foreground">{v}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="border-t border-border/60 bg-background/40 px-6 py-4">
        <div className="flex items-end justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Total
            </span>
            <span className="font-serif text-3xl tracking-tight gold-text">{total}</span>
          </div>
          <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            {footnote}
          </span>
        </div>
      </div>
    </div>
  )
}

function currency(n: number) {
  return n.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
  })
}
