"use client"

import { useCallback, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Search,
  Loader2,
  Play,
  RotateCcw,
  Square,
  AlertTriangle,
  CheckCircle2,
  Building2,
  Users,
  Globe,
  ArrowRight,
  ExternalLink,
  Network,
  ScrollText,
  UserSearch,
  ShieldAlert,
} from "lucide-react"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import { PageHeader } from "@/components/dashboard/page-header"
import { useTextStream } from "@/hooks/use-text-stream"
import type { SherlockScanResult } from "@/lib/sherlock/types"

const kinds = [
  { value: "auto", label: "Detecção automática" },
  { value: "cnpj", label: "Pessoa jurídica (CNPJ)" },
  { value: "cpf", label: "Pessoa física (CPF)" },
  { value: "nome", label: "Nome / razão social" },
]

const onlyDigits = (s: string) => s.replace(/\D+/g, "")

export default function SherlockPage() {
  const router = useRouter()
  const [target, setTarget] = useState("")
  const [kind, setKind] = useState("auto")
  const [context, setContext] = useState("")

  const [scan, setScan] = useState<SherlockScanResult | null>(null)
  const [scanError, setScanError] = useState<string | null>(null)
  const [scanning, setScanning] = useState(false)

  const {
    output: dossier,
    isStreaming,
    error: dossierError,
    run,
    stop,
    reset: resetDossier,
  } = useTextStream()

  const runDossier = useCallback(
    (scanResult: SherlockScanResult) => {
      run({
        endpoint: "/api/sherlock/dossier",
        body: {
          target: scanResult.target,
          kind: scanResult.kind,
          context,
          scan: scanResult,
        },
      })
    },
    [context, run],
  )

  async function startInvestigation(e: React.FormEvent) {
    e.preventDefault()
    if (!target.trim()) return

    setScan(null)
    setScanError(null)
    resetDossier()
    setScanning(true)

    try {
      const res = await fetch("/api/sherlock/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: target.trim(), kind }),
      })
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string }
        throw new Error(j.error || `Falha na varredura (HTTP ${res.status}).`)
      }
      const data = (await res.json()) as SherlockScanResult
      setScan(data)
      runDossier(data)
    } catch (err) {
      setScanError(
        err instanceof Error ? err.message : "Erro inesperado na varredura.",
      )
    } finally {
      setScanning(false)
    }
  }

  function handleReset() {
    stop()
    resetDossier()
    setScan(null)
    setScanError(null)
    setTarget("")
    setContext("")
  }

  /** Handoff Sherlock → Ross: salva inteligência e navega. */
  function exportToRoss() {
    if (!scan) return

    const intel = buildContextForRoss(scan, dossier)
    try {
      sessionStorage.setItem(
        "bca:ross:handoff",
        JSON.stringify({
          source: "sherlock",
          target: scan.target,
          kind: scan.kind,
          context: intel,
          stamp: Date.now(),
        }),
      )
    } catch {
      /* sessionStorage indisponível */
    }
    router.push("/dashboard/closer?from=sherlock")
  }

  const isCnpj = scan?.kind === "cnpj"
  const cnpjData = scan?.cnpj_data ?? null
  const qsa = cnpjData?.qsa ?? []
  const insight = scan?.qsa_insight ?? null
  const osintHits = scan?.osint?.hits ?? []
  const osintAvailable = scan?.osint?.available ?? false

  return (
    <>
      <DashboardTopbar subtitle="Módulo V · Sherlock — Inteligência investigativa" />
      <PageHeader
        index="V"
        eyebrow="Sherlock"
        title={
          <>
            Localiza ativos.{" "}
            <span className="font-serif italic text-foreground">Desnuda o devedor.</span>
          </>
        }
        description="Unidade de inteligência investigativa e busca patrimonial avançada. Para CNPJ: BrasilAPI + ReceitaWS (espelho da Receita Federal) com QSA completo e detecção de laranja. Para CPF: validação oficial pelo algoritmo módulo 11, inferência de região fiscal e cruzamento OSINT em fontes abertas — dados pessoais cadastrais exigem convênio SERPRO ou ofício judicial e NUNCA são inventados. Toda coleta é pública, gratuita e auditável."
      />

      <div className="px-6 py-8 lg:px-8">
        {/* INTELLIGENCE TERMINAL — fundo ink, mono, scanner */}
        <section
          className="sherlock-terminal sherlock-grid relative overflow-hidden rounded-3xl"
          aria-label="Sherlock Intelligence Terminal"
        >
          {/* Header bar do terminal */}
          <header className="flex items-center justify-between border-b border-ink-border px-6 py-3 font-mono text-[10px] uppercase tracking-[0.28em] text-ink-muted">
            <div className="flex items-center gap-3">
              <span className="flex h-1.5 w-1.5 rounded-full bg-asset-green animate-sherlock-pulse" />
              <span>SHERLOCK · OSINT GRID v1.0</span>
            </div>
            <div className="hidden items-center gap-4 md:flex">
              <span>BRASILAPI</span>
              <span>RECEITAWS</span>
              <span>MINHARECEITA</span>
              <span>CNPJ.WS</span>
              <span>OPENCNPJ</span>
              <span>GOOGLE_CSE</span>
              <span className="text-asset-green">SECURE · LGPD</span>
            </div>
          </header>

          {/* Grid: form + output */}
          <div className="grid gap-px bg-ink-border lg:grid-cols-[400px_1fr]">
            {/* ----- COLUNA ESQUERDA — formulário de comando ----- */}
            <form
              onSubmit={startInvestigation}
              className="bg-ink p-6 font-mono"
            >
              <div className="mb-6 flex items-center gap-3 border-b border-ink-border pb-5">
                <span
                  aria-hidden
                  className="flex h-9 w-9 items-center justify-center rounded-md border border-asset-green/40 bg-asset-green/10 text-asset-green"
                >
                  <Search className="h-4 w-4" strokeWidth={1.6} />
                </span>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.22em] text-ink-foreground">
                    {">"} Operação de varredura
                  </p>
                  <p className="mt-0.5 text-[9px] uppercase tracking-[0.28em] text-ink-muted">
                    Inicie pela identificação do alvo
                  </p>
                </div>
              </div>

              {/* Tipo */}
              <div className="mb-4 flex flex-col gap-2">
                <label className="text-[9px] uppercase tracking-[0.28em] text-ink-muted">
                  [01] Tipo de alvo
                </label>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                  className="h-10 rounded-md border border-ink-border bg-ink-elevated px-3 text-[12px] text-ink-foreground outline-none transition-colors focus:border-asset-green/60"
                >
                  {kinds.map((k) => (
                    <option
                      key={k.value}
                      value={k.value}
                      className="bg-ink text-ink-foreground"
                    >
                      {k.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Alvo */}
              <div className="mb-4 flex flex-col gap-2">
                <label className="text-[9px] uppercase tracking-[0.28em] text-ink-muted">
                  [02] Alvo
                </label>
                <input
                  type="text"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  placeholder="00.000.000/0000-00 · 000.000.000-00 · ou nome"
                  className="h-10 rounded-md border border-ink-border bg-ink-elevated px-3 text-[12px] text-ink-foreground placeholder:text-ink-muted/60 outline-none transition-colors focus:border-asset-green/60"
                  autoComplete="off"
                  spellCheck={false}
                />
                {target && onlyDigits(target).length === 14 ? (
                  <p className="text-[10px] text-asset-green">
                    {">"} CNPJ detectado · varredura BrasilAPI ativa
                  </p>
                ) : target && onlyDigits(target).length === 11 ? (
                  <p className="text-[10px] text-asset-green">
                    {">"} CPF detectado · OSINT em modo PF
                  </p>
                ) : target ? (
                  <p className="text-[10px] text-ink-muted">
                    {">"} Modo nome · cruzamento OSINT por razão social
                  </p>
                ) : null}
              </div>

              {/* Contexto */}
              <div className="mb-5 flex flex-col gap-2">
                <label className="text-[9px] uppercase tracking-[0.28em] text-ink-muted">
                  [03] Objetivo da diligência
                </label>
                <textarea
                  value={context}
                  onChange={(e) => setContext(e.target.value)}
                  rows={4}
                  placeholder="Ex.: execução de R$ 1,2M em ação de cobrança contra devedor que alega insolvência."
                  className="resize-none rounded-md border border-ink-border bg-ink-elevated px-3 py-2.5 text-[12px] leading-relaxed text-ink-foreground placeholder:text-ink-muted/60 outline-none transition-colors focus:border-asset-green/60"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={!target.trim() || scanning || isStreaming}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-md bg-asset-green px-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-ink transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {scanning || isStreaming ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Varrendo
                    </>
                  ) : (
                    <>
                      <Play className="h-3 w-3" />
                      Iniciar varredura
                    </>
                  )}
                </button>
                {isStreaming ? (
                  <button
                    type="button"
                    onClick={stop}
                    className="inline-flex h-10 items-center gap-2 rounded-md border border-alert-red/40 bg-alert-red/10 px-3 text-[11px] uppercase tracking-[0.22em] text-alert-red transition-colors hover:border-alert-red/70"
                  >
                    <Square className="h-3 w-3" />
                    Abortar
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex h-10 items-center gap-2 rounded-md border border-ink-border bg-ink-elevated px-3 text-[11px] uppercase tracking-[0.22em] text-ink-muted transition-colors hover:border-ink-foreground/40 hover:text-ink-foreground"
                  title="Limpar terminal"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              </div>

              <ul className="mt-6 space-y-2 border-t border-ink-border pt-5 text-[10px] leading-relaxed text-ink-muted">
                <li>
                  <span className="text-asset-green">{">"}</span> BrasilAPI · CNPJ + QSA + Capital Social
                </li>
                <li>
                  <span className="text-asset-green">{">"}</span> ReceitaWS · fallback de varredura federal
                </li>
                <li>
                  <span className="text-asset-green">{">"}</span> Google CSE · editais, JUCESP, Jusbrasil, Escavador
                </li>
                <li>
                  <span className="text-asset-green">{">"}</span> IA modular · radar de solvência + grupo econômico
                </li>
              </ul>
            </form>

            {/* ----- COLUNA DIREITA — output operacional ----- */}
            <div className="relative bg-ink p-6">
              {/* scanline animada quando varrendo */}
              {(scanning || isStreaming) && !scanError ? (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-transparent via-asset-green/80 to-transparent shadow-[0_0_24px_4px_oklch(0.66_0.16_158_/_0.45)] animate-sherlock-scan"
                />
              ) : null}

              {scanError ? (
                <ErrorPanel message={scanError} />
              ) : !scan && !scanning ? (
                <EmptyTerminal />
              ) : (
                <div className="flex flex-col gap-6">
                  {/* AVISOS */}
                  {scan?.warnings.length ? (
                    <ul className="flex flex-col gap-1.5 rounded-md border border-ink-border bg-ink-elevated/50 p-3 font-mono text-[10px] text-ink-muted">
                      {scan.warnings.map((w, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-gold-bright" />
                          <span className="leading-relaxed">{w}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  {/* IDENTIFICAÇÃO RECEITA */}
                  {isCnpj && cnpjData ? (
                    <ReceitaPanel data={cnpjData} />
                  ) : isCnpj && !cnpjData && !scanning ? (
                    <SectionEmpty
                      icon={<Building2 className="h-4 w-4" />}
                      title="Receita Federal"
                      message="Bases públicas indisponíveis no momento — tente novamente em alguns segundos."
                    />
                  ) : null}

                  {/* IDENTIFICAÇÃO CPF — análise pública e legal */}
                  {scan?.kind === "cpf" && scan.cpf_data ? (
                    <CpfPanel data={scan.cpf_data} />
                  ) : null}

                  {/* QSA */}
                  {isCnpj && cnpjData && qsa.length > 0 ? (
                    <QsaPanel qsa={qsa} insight={insight} />
                  ) : null}

                  {/* OSINT */}
                  {scan ? (
                    <OsintPanel
                      hits={osintHits}
                      available={osintAvailable}
                    />
                  ) : null}

                  {/* DOSSIÊ MODULAR — IA stream */}
                  <DossierPanel
                    dossier={dossier}
                    isStreaming={isStreaming}
                    error={dossierError}
                    canExport={!!scan && dossier.trim().length > 100 && !isStreaming}
                    onExport={exportToRoss}
                  />
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </>
  )
}

/* ========================================================================
   PAINÉIS
   ======================================================================== */

function EmptyTerminal() {
  return (
    <div className="flex min-h-[420px] flex-col items-center justify-center gap-5 text-center font-mono">
      <div className="relative flex h-16 w-16 items-center justify-center rounded-full border border-asset-green/30 bg-asset-green/5">
        <Search
          className="h-7 w-7 text-asset-green/80"
          strokeWidth={1.4}
          aria-hidden
        />
        <span
          aria-hidden
          className="absolute inset-0 rounded-full border border-asset-green/30 animate-sherlock-pulse"
        />
      </div>
      <div className="flex max-w-md flex-col gap-2">
        <p className="text-[11px] uppercase tracking-[0.28em] text-asset-green">
          Aguardando alvo
        </p>
        <p className="text-[13px] leading-relaxed text-ink-foreground">
          Sherlock está em standby. Informe um CNPJ, CPF ou nome à esquerda
          para iniciar a varredura profunda em fontes públicas.
        </p>
      </div>
      <p className="text-[10px] uppercase tracking-[0.22em] text-ink-muted">
        {">"} OSINT_GRID:READY{" "}
        <span className="animate-sherlock-blink">_</span>
      </p>
    </div>
  )
}

function ErrorPanel({ message }: { message: string }) {
  return (
    <div className="flex min-h-[300px] flex-col items-start justify-center gap-3 font-mono">
      <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.28em] text-alert-red">
        <AlertTriangle className="h-3.5 w-3.5" />
        Falha na varredura
      </div>
      <p className="max-w-md text-[12px] leading-relaxed text-ink-foreground">
        {message}
      </p>
    </div>
  )
}

function PanelHeader({
  icon,
  title,
  badge,
}: {
  icon: React.ReactNode
  title: string
  badge?: React.ReactNode
}) {
  return (
    <header className="mb-3 flex items-center justify-between border-b border-ink-border pb-2.5 font-mono">
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden
          className="flex h-6 w-6 items-center justify-center rounded border border-ink-border bg-ink-elevated text-ink-foreground"
        >
          {icon}
        </span>
        <span className="text-[10px] uppercase tracking-[0.28em] text-ink-foreground">
          {title}
        </span>
      </div>
      {badge}
    </header>
  )
}

function SectionEmpty({
  icon,
  title,
  message,
}: {
  icon: React.ReactNode
  title: string
  message: string
}) {
  return (
    <section className="rounded-md border border-ink-border bg-ink-elevated/40 p-4">
      <PanelHeader icon={icon} title={title} />
      <p className="font-mono text-[11px] leading-relaxed text-ink-muted">
        {message}
      </p>
    </section>
  )
}

/* ----------------------- Receita Federal ----------------------- */

function ReceitaPanel({
  data,
}: {
  data: NonNullable<SherlockScanResult["cnpj_data"]>
}) {
  const e = data.endereco
  const enderecoLinha = [e.logradouro, e.numero, e.bairro]
    .filter(Boolean)
    .join(", ")
  const cidadeUf = [e.municipio, e.uf].filter(Boolean).join(" / ")
  const ativo = data.situacao?.toUpperCase().includes("ATIVA")

  return (
    <section className="rounded-md border border-ink-border bg-ink-elevated/40 p-4">
      <PanelHeader
        icon={<Building2 className="h-3.5 w-3.5" />}
        title="Receita Federal · Identificação"
        badge={
          <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-ink-muted">
            fonte · {data.fonte}
          </span>
        }
      />

      <div className="grid gap-3 font-mono text-[11px] sm:grid-cols-2">
        <DataRow label="Razão social" value={data.razao_social} />
        <DataRow label="Nome fantasia" value={data.nome_fantasia} />
        <DataRow label="CNPJ" value={data.cnpj} />
        <DataRow
          label="Situação"
          value={
            data.situacao ? (
              <span className={ativo ? "text-asset-green" : "text-alert-red"}>
                {data.situacao}
                {data.motivo_situacao ? ` · ${data.motivo_situacao}` : ""}
              </span>
            ) : (
              "—"
            )
          }
        />
        <DataRow label="Abertura" value={data.data_abertura} />
        <DataRow label="Porte" value={data.porte} />
        <DataRow label="Natureza jurídica" value={data.natureza_juridica} />
        <DataRow
          label="Capital social"
          value={
            data.capital_social !== null
              ? `R$ ${data.capital_social.toLocaleString("pt-BR")}`
              : "—"
          }
        />
        <DataRow
          label="CNAE principal"
          value={
            data.cnae_principal.descricao
              ? `${data.cnae_principal.codigo ?? ""} · ${data.cnae_principal.descricao}`
              : "—"
          }
          full
        />
        <DataRow
          label="Endereço"
          value={
            enderecoLinha
              ? `${enderecoLinha}${cidadeUf ? ` — ${cidadeUf}` : ""}${e.cep ? ` · CEP ${e.cep}` : ""}`
              : "—"
          }
          full
        />
        {data.email ? <DataRow label="E-mail" value={data.email} /> : null}
        {data.telefone ? (
          <DataRow label="Telefone" value={data.telefone} />
        ) : null}
      </div>
    </section>
  )
}

/* ----------------------- CPF ----------------------- */

/**
 * Painel de identificação para alvo CPF. Exibe APENAS o que é legalmente
 * coletável de fonte pública: validação matemática (algoritmo módulo 11
 * da Receita Federal), região fiscal de emissão (inferida do 9º dígito) e
 * o aviso legal explícito sobre LGPD/Lei 9.454/97. Nada é fabricado;
 * dados pessoais (nome, endereço, vínculos) ficam fora — eles dependem
 * de convênio formal SERPRO ou ofício judicial.
 */
function CpfPanel({
  data,
}: {
  data: NonNullable<SherlockScanResult["cpf_data"]>
}) {
  return (
    <section className="rounded-md border border-ink-border bg-ink-elevated/40 p-4">
      <PanelHeader
        icon={<UserSearch className="h-3.5 w-3.5" />}
        title="Pessoa Física · Análise pública"
        badge={
          <span
            className={`font-mono text-[9px] uppercase tracking-[0.22em] ${
              data.valido ? "text-asset-green" : "text-alert-red"
            }`}
          >
            {data.valido ? "cpf válido" : "cpf inválido"}
          </span>
        }
      />

      <div className="grid gap-3 font-mono text-[11px] sm:grid-cols-2">
        <DataRow label="CPF informado" value={data.cpf} />
        <DataRow
          label="Validação Receita Federal (módulo 11)"
          value={
            <span className={data.valido ? "text-asset-green" : "text-alert-red"}>
              {data.valido
                ? "Aprovado pelos dígitos verificadores"
                : "Reprovado — número impossível"}
            </span>
          }
        />
        {data.regiao_fiscal ? (
          <DataRow
            label="Região fiscal de origem"
            value={data.regiao_fiscal}
            full
          />
        ) : null}
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        {/* Bloco 1 — o que o Sherlock JÁ apurou legalmente */}
        <div className="rounded-sm border border-asset-green/30 bg-asset-green/[0.04] p-3">
          <p className="mb-1.5 font-mono text-[9px] uppercase tracking-[0.22em] text-asset-green">
            ✓ Coletado por fonte oficial
          </p>
          <ul className="space-y-1 font-mono text-[10px] leading-relaxed text-ink-foreground">
            <li>· Validação módulo 11 (Receita Federal)</li>
            <li>· Região fiscal de emissão (9º dígito)</li>
            <li>· Cruzamento OSINT em fontes públicas (Jusbrasil, gov.br, JUCESP, diários oficiais)</li>
          </ul>
        </div>

        {/* Bloco 2 — o que exige ofício / não é coletável */}
        <div className="rounded-sm border border-alert-red/30 bg-alert-red/[0.04] p-3">
          <p className="mb-1.5 font-mono text-[9px] uppercase tracking-[0.22em] text-alert-red">
            ✗ Exige ofício judicial / convênio SERPRO
          </p>
          <ul className="space-y-1 font-mono text-[10px] leading-relaxed text-ink-foreground">
            <li>· Nome civil, endereço residencial, filiação</li>
            <li>· Vínculos familiares e de parentesco específicos</li>
            <li>· Renda declarada, bens e veículos (INFOJUD/RENAJUD)</li>
            <li>· Saldos e movimentação bancária (BACEN-JUD/LC 105/01)</li>
          </ul>
        </div>
      </div>

      <div className="mt-3 flex items-start gap-2.5 rounded-sm border border-ink-border bg-ink/60 p-3">
        <ShieldAlert
          aria-hidden
          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-bright"
        />
        <p className="font-mono text-[10px] leading-relaxed text-ink-muted">
          <span className="text-ink-foreground">Conformidade legal · </span>
          {data.aviso_legal}
        </p>
      </div>
    </section>
  )
}

function DataRow({
  label,
  value,
  full,
}: {
  label: string
  value: React.ReactNode
  full?: boolean
}) {
  return (
    <div
      className={`flex flex-col gap-1 ${full ? "sm:col-span-2" : ""}`}
    >
      <span className="text-[9px] uppercase tracking-[0.28em] text-ink-muted">
        {label}
      </span>
      <span className="text-ink-foreground">{value || "—"}</span>
    </div>
  )
}

/* ----------------------- QSA ----------------------- */

function QsaPanel({
  qsa,
  insight,
}: {
  qsa: NonNullable<SherlockScanResult["cnpj_data"]>["qsa"]
  insight: SherlockScanResult["qsa_insight"]
}) {
  return (
    <section className="rounded-md border border-ink-border bg-ink-elevated/40 p-4">
      <PanelHeader
        icon={<Users className="h-3.5 w-3.5" />}
        title="Quadro Societário (QSA)"
        badge={
          <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-ink-muted">
            {qsa.length} sócios{insight ? ` · ${insight.pessoas_fisicas} PF · ${insight.pessoas_juridicas} PJ` : ""}
          </span>
        }
      />

      {/* Alertas heurísticos */}
      {insight?.alertas.length ? (
        <ul className="mb-3 flex flex-col gap-1.5 rounded border border-alert-red/30 bg-alert-red/10 p-2.5">
          {insight.alertas.map((a, i) => (
            <li
              key={i}
              className="flex items-start gap-2 font-mono text-[10px] leading-relaxed text-alert-red"
            >
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
              <span>{a}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mb-3 flex items-center gap-2 rounded border border-asset-green/30 bg-asset-green/10 p-2.5 font-mono text-[10px] text-asset-green">
          <CheckCircle2 className="h-3 w-3" />
          Nenhum padrão suspeito detectado pela análise heurística automática.
        </p>
      )}

      {/* Sócios */}
      <ul className="grid gap-2">
        {qsa.map((s, i) => (
          <li
            key={i}
            className="rounded border border-ink-border bg-ink p-3 font-mono text-[11px]"
          >
            <p className="text-ink-foreground">{s.nome}</p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.18em] text-ink-muted">
              {s.qualificacao}
              {s.faixa_etaria ? ` · ${s.faixa_etaria}` : ""}
              {s.data_entrada ? ` · entrada ${s.data_entrada}` : ""}
            </p>
            {s.cpf_cnpj ? (
              <p className="mt-1 text-[10px] text-ink-muted">
                doc · {s.cpf_cnpj}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  )
}

/* ----------------------- OSINT ----------------------- */

function OsintPanel({
  hits,
  available,
}: {
  hits: SherlockScanResult["osint"]["hits"]
  available: boolean
}) {
  if (!available) {
    return (
      <section className="rounded-md border border-ink-border bg-ink-elevated/40 p-4">
        <PanelHeader
          icon={<Globe className="h-3.5 w-3.5" />}
          title="OSINT · Cruzamento de fontes públicas"
          badge={
            <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-gold-bright">
              configuração necessária
            </span>
          }
        />
        <p className="font-mono text-[11px] leading-relaxed text-ink-muted">
          Para habilitar a mineração em editais de leilão, JUCESP, Jusbrasil
          e Escavador, configure{" "}
          <code className="text-asset-green">GOOGLE_CSE_KEY</code> e{" "}
          <code className="text-asset-green">GOOGLE_CSE_CX</code> em Vars
          (canto superior direito). Ambas operam no plano free do Google
          Custom Search (100 buscas/dia).
        </p>
      </section>
    )
  }

  if (hits.length === 0) {
    return (
      <SectionEmpty
        icon={<Globe className="h-3.5 w-3.5" />}
        title="OSINT · Cruzamento de fontes públicas"
        message="Nenhuma menção pública relevante encontrada nas queries direcionadas. Tente refinar o nome do alvo ou rodar nova varredura em alguns minutos."
      />
    )
  }

  return (
    <section className="rounded-md border border-ink-border bg-ink-elevated/40 p-4">
      <PanelHeader
        icon={<Network className="h-3.5 w-3.5" />}
        title="OSINT · Cruzamento de fontes públicas"
        badge={
          <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-ink-muted">
            {hits.length} resultados
          </span>
        }
      />
      <ul className="grid gap-2">
        {hits.slice(0, 12).map((h, i) => (
          <li
            key={i}
            className="rounded border border-ink-border bg-ink p-3 font-mono"
          >
            <a
              href={h.link}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-start justify-between gap-3 text-[11px] text-ink-foreground hover:text-asset-green"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate">{h.title}</p>
                {h.snippet ? (
                  <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-ink-muted">
                    {h.snippet}
                  </p>
                ) : null}
                <p className="mt-1.5 text-[9px] uppercase tracking-[0.22em] text-ink-muted/80">
                  fonte · {h.source}
                </p>
              </div>
              <ExternalLink className="mt-0.5 h-3 w-3 shrink-0 text-ink-muted transition-colors group-hover:text-asset-green" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

/* ----------------------- Dossiê IA ----------------------- */

function DossierPanel({
  dossier,
  isStreaming,
  error,
  canExport,
  onExport,
}: {
  dossier: string
  isStreaming: boolean
  error: string | null
  canExport: boolean
  onExport: () => void
}) {
  const empty = !dossier.trim() && !isStreaming && !error
  const waitingFirstChunk = isStreaming && !dossier.trim()

  return (
    <section className="rounded-md border border-ink-border bg-ink-elevated/40 p-4">
      <PanelHeader
        icon={<ScrollText className="h-3.5 w-3.5" />}
        title="Dossiê Modular · IA"
        badge={
          <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-ink-muted">
            {isStreaming
              ? "compilando…"
              : dossier
                ? "pronto"
                : "aguardando varredura"}
          </span>
        }
      />

      {error ? (
        <p className="font-mono text-[11px] text-alert-red">{error}</p>
      ) : empty ? (
        <p className="font-mono text-[11px] text-ink-muted">
          O dossiê modular é gerado automaticamente após a varredura — com
          identificação, perfil patrimonial, grupo econômico, radar de
          solvência, perfil processual, pontos de alavancagem e diligências
          recomendadas.
        </p>
      ) : waitingFirstChunk ? (
        <div className="rounded border border-ink-border bg-ink p-4 font-mono text-[11px] leading-relaxed text-ink-muted">
          <p className="mb-1 flex items-center gap-2 text-asset-green">
            <Loader2 className="h-3 w-3 animate-spin" strokeWidth={1.6} />
            <span>{">"} estabelecendo conexão com modelo de IA…</span>
          </p>
          <p>
            {">"} Os modelos gratuitos do OpenRouter podem levar até 30s para
            iniciar o stream em horário de pico. O Sherlock tenta até 3 modelos
            em cadeia até obter resposta.
          </p>
          <p className="mt-1 text-ink-muted/70">
            {">"} cadeia: openrouter/free → llama-3.3-70b → gemma-3-27b
          </p>
        </div>
      ) : (
        <div className="relative">
          <pre className="max-h-[480px] overflow-y-auto whitespace-pre-wrap break-words rounded border border-ink-border bg-ink p-4 font-mono text-[11px] leading-relaxed text-ink-foreground">
            {renderHighlighted(dossier)}
            {isStreaming ? (
              <span className="ml-0.5 inline-block h-3 w-1.5 align-middle bg-asset-green animate-sherlock-blink" />
            ) : null}
          </pre>
        </div>
      )}

      {/* Exportar para Ross */}
      {canExport ? (
        <div className="mt-4 flex flex-col gap-3 rounded border border-asset-green/30 bg-asset-green/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1 font-mono">
            <p className="text-[10px] uppercase tracking-[0.22em] text-asset-green">
              Próxima etapa · handoff
            </p>
            <p className="text-[12px] text-ink-foreground">
              Inteligência completa. Quer que o Ross redija a peça de execução
              já com tudo isso?
            </p>
            <p className="text-[10px] leading-relaxed text-ink-muted">
              Os dados do Sherlock são injetados no contexto do Ross para a
              redação automática de petições de execução, desconsideração da
              personalidade jurídica e penhora de ativos digitais.
            </p>
          </div>
          <button
            type="button"
            onClick={onExport}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-md bg-asset-green px-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-ink transition-all hover:brightness-110"
          >
            Exportar para Ross
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}
    </section>
  )
}

/**
 * Renderiza o texto do dossiê com destaques inline:
 *   linhas com "ALERTA" → vermelho
 *   linhas com "ATIVO" / "✓" → verde esmeralda
 *   cabeçalhos [01]…[07] → bronze/gold
 */
function renderHighlighted(text: string): React.ReactNode {
  const lines = text.split("\n")
  return lines.map((line, i) => {
    const trimmed = line.trim()
    let cls = ""
    if (/^\[0[1-9]\]|^\[1[0-9]\]/.test(trimmed)) {
      cls = "text-gold-bright font-semibold"
    } else if (/(^|\W)ALERTA[: ]/i.test(trimmed) || trimmed.startsWith("> ALERTA")) {
      cls = "text-alert-red"
    } else if (
      /(^|\W)(ATIVO LOCALIZADO|✓)/i.test(trimmed) ||
      /(?:ATIVO LOCALIZADO)/i.test(trimmed)
    ) {
      cls = "text-asset-green"
    } else if (/^\[INDÍCIO\]/i.test(trimmed)) {
      cls = "text-gold"
    }
    return (
      <span key={i} className={cls}>
        {line}
        {"\n"}
      </span>
    )
  })
}

/* ========================================================================
   HANDOFF: monta o briefing que o Ross vai receber.
   ======================================================================== */

function buildContextForRoss(
  scan: SherlockScanResult,
  dossier: string,
): string {
  const lines: string[] = []
  lines.push(`# Inteligência Sherlock — alvo: ${scan.target}`)
  lines.push("")

  if (scan.cnpj_data) {
    const c = scan.cnpj_data
    lines.push(`## Identificação Receita Federal (fonte: ${c.fonte})`)
    lines.push(`- Razão social: ${c.razao_social}`)
    if (c.nome_fantasia) lines.push(`- Nome fantasia: ${c.nome_fantasia}`)
    lines.push(`- CNPJ: ${c.cnpj}`)
    lines.push(
      `- Situação: ${c.situacao || "—"}${c.motivo_situacao ? ` (${c.motivo_situacao})` : ""}`,
    )
    if (c.data_abertura) lines.push(`- Abertura: ${c.data_abertura}`)
    if (c.capital_social !== null)
      lines.push(
        `- Capital social declarado: R$ ${c.capital_social.toLocaleString("pt-BR")}`,
      )
    if (c.endereco.municipio || c.endereco.uf) {
      lines.push(
        `- Endereço: ${[
          c.endereco.logradouro,
          c.endereco.numero,
          c.endereco.bairro,
          c.endereco.municipio,
          c.endereco.uf,
          c.endereco.cep,
        ]
          .filter(Boolean)
          .join(", ")}`,
      )
    }
    lines.push("")

    if (c.qsa.length) {
      lines.push("## Quadro Societário (QSA)")
      for (const s of c.qsa) {
        lines.push(
          `- ${s.nome} · ${s.qualificacao}${s.cpf_cnpj ? ` · ${s.cpf_cnpj}` : ""}`,
        )
      }
      lines.push("")
    }
  }

  if (scan.qsa_insight?.alertas.length) {
    lines.push("## Alertas heurísticos do QSA")
    for (const a of scan.qsa_insight.alertas) lines.push(`- ${a}`)
    lines.push("")
  }

  if (scan.osint.available && scan.osint.hits.length) {
    lines.push("## OSINT (cruzamento Google CSE)")
    for (const h of scan.osint.hits.slice(0, 10)) {
      lines.push(`- [${h.source}] ${h.title} — ${h.link}`)
    }
    lines.push("")
  }

  if (dossier.trim()) {
    lines.push("## Dossiê modular (Sherlock IA)")
    lines.push(dossier.trim())
  }

  return lines.join("\n")
}
