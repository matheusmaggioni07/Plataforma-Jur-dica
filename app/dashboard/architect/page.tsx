"use client"

import { useState } from "react"
import { Loader2, Play, RotateCcw, Sparkles } from "lucide-react"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import { PageHeader } from "@/components/dashboard/page-header"
import { TEMPLATES, type TemplateId } from "@/lib/architect/templates"
import { TemplateCard } from "@/components/architect/template-card"
import { SitePreview } from "@/components/architect/site-preview"

const TONES = [
  "Sóbrio e premium",
  "Combativo e direto",
  "Acadêmico e técnico",
  "Próximo e humanizado",
] as const

export default function ArchitectPage() {
  const [firmName, setFirmName] = useState("")
  const [areas, setAreas] = useState("")
  const [tone, setTone] = useState<string>(TONES[0])
  const [audience, setAudience] = useState("")
  const [edge, setEdge] = useState("")
  const [templateId, setTemplateId] = useState<TemplateId>("boutique-classic")
  const [includeTeam, setIncludeTeam] = useState(false)
  const [includeTestimonials, setIncludeTestimonials] = useState(true)
  const [contactEmail, setContactEmail] = useState("")
  const [contactPhone, setContactPhone] = useState("")
  const [contactCity, setContactCity] = useState("")

  const [html, setHtml] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!firmName.trim()) return

    setLoading(true)
    setError(null)
    setHtml("")

    try {
      const res = await fetch("/api/architect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firmName,
          areas,
          tone,
          audience,
          edge,
          templateId,
          includeTeam,
          includeTestimonials,
          contactEmail,
          contactPhone,
          contactCity,
        }),
      })

      const data = await res.json().catch(() => null)

      if (!res.ok || !data?.html) {
        throw new Error(
          data?.error ||
            "Não foi possível compilar o site. Tente novamente em alguns segundos.",
        )
      }

      setHtml(data.html)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  function handleReset() {
    setHtml("")
    setError(null)
    setFirmName("")
    setAreas("")
    setAudience("")
    setEdge("")
    setContactEmail("")
    setContactPhone("")
    setContactCity("")
  }

  return (
    <>
      <DashboardTopbar subtitle="Módulo VI · Architect" />
      <PageHeader
        index="VI"
        eyebrow="Architect"
        title={
          <>
            Sites institucionais de{" "}
            <span className="font-serif italic text-foreground">elite jurídica</span>.
          </>
        }
        description="Escolha um template profissional, descreva a banca e o Architect compila um site institucional completo, autocontido e pronto para deploy. Layouts esculpidos por designers — copy editorial gerada pela IA."
      />

      <div className="grid gap-5 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-12 lg:px-8">
        {/* ===================== Coluna esquerda — Form ===================== */}
        <form
          onSubmit={handleSubmit}
          className="glass-card flex min-w-0 flex-col gap-6 rounded-2xl p-5 sm:p-6 lg:col-span-5 xl:col-span-4"
        >
          {/* Header do form */}
          <div className="flex items-center gap-3 border-b border-border/60 pb-4">
            <span
              aria-hidden
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-foreground/25 bg-foreground/[0.06] text-foreground"
            >
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="font-serif text-base text-foreground">
                Geração de site
              </p>
              <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Skeleton premium · Copy editorial IA
              </p>
            </div>
          </div>

          {/* ====================== Template selector ====================== */}
          <fieldset className="flex flex-col gap-3">
            <legend className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              [01] Template visual
            </legend>
            <div className="grid grid-cols-2 gap-2.5">
              {TEMPLATES.map((t) => (
                <TemplateCard
                  key={t.id}
                  template={t}
                  selected={templateId === t.id}
                  onSelect={() => setTemplateId(t.id)}
                />
              ))}
            </div>
          </fieldset>

          {/* ===================== Identidade da banca ===================== */}
          <div className="flex flex-col gap-4">
            <Field label="[02] Nome do escritório">
              <input
                type="text"
                value={firmName}
                onChange={(e) => setFirmName(e.target.value)}
                placeholder="Ex.: Maggioni Advogados Associados"
                required
                className={inputCls}
              />
            </Field>

            <Field label="[03] Áreas de atuação">
              <input
                type="text"
                value={areas}
                onChange={(e) => setAreas(e.target.value)}
                placeholder="Ex.: Empresarial, Tributário, Trabalhista"
                className={inputCls}
              />
            </Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="[04] Tom de voz">
                <select
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  className={inputCls}
                >
                  {TONES.map((t) => (
                    <option key={t} value={t} className="bg-background">
                      {t}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="[05] Cidade-sede">
                <input
                  type="text"
                  value={contactCity}
                  onChange={(e) => setContactCity(e.target.value)}
                  placeholder="Ex.: São Paulo"
                  className={inputCls}
                />
              </Field>
            </div>

            <Field label="[06] Público-alvo">
              <input
                type="text"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                placeholder="Ex.: C-level de empresas mid-market"
                className={inputCls}
              />
            </Field>

            <Field label="[07] Diferencial / posicionamento">
              <textarea
                value={edge}
                onChange={(e) => setEdge(e.target.value)}
                rows={4}
                placeholder="Ex.: Banca boutique que combina litígio agressivo com consultivo preventivo orientado a dados"
                className={`${inputCls} resize-none py-2.5 leading-relaxed`}
              />
            </Field>
          </div>

          {/* ============= Toggles de seções ============= */}
          <fieldset className="flex flex-col gap-2 rounded-lg border border-border/60 bg-background/30 p-3.5">
            <legend className="px-1 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              [08] Seções extras
            </legend>
            <Toggle
              label="Equipe / sócios"
              hint="3-4 sócios com bios curtas e LinkedIn"
              checked={includeTeam}
              onChange={setIncludeTeam}
            />
            <Toggle
              label="Depoimentos de clientes"
              hint="2-3 depoimentos verossímeis (sem nomes reais)"
              checked={includeTestimonials}
              onChange={setIncludeTestimonials}
            />
          </fieldset>

          {/* ============= Contato ============= */}
          <fieldset className="flex flex-col gap-3">
            <legend className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              [09] Contato (opcional)
            </legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="contato@banca.com.br"
                className={inputCls}
              />
              <input
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="(11) 3000-0000"
                className={inputCls}
              />
            </div>
          </fieldset>

          {/* ============= Actions ============= */}
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={loading || !firmName}
              className="dark-button inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-md px-4 text-xs font-medium tracking-wide disabled:opacity-60 sm:flex-none"
            >
              {loading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Construindo…
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Construir site
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={loading}
              className="inline-flex h-11 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-4 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-60"
            >
              <RotateCcw className="h-3 w-3" /> Limpar
            </button>
          </div>
        </form>

        {/* ===================== Coluna direita — Preview ===================== */}
        <div className="lg:col-span-7 xl:col-span-8">
          <SitePreview
            html={html}
            onHtmlChange={setHtml}
            loading={loading}
            error={error}
            firmName={firmName}
          />
        </div>
      </div>
    </>
  )
}

/* ============================== Bits ============================== */

const inputCls =
  "h-10 w-full rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-foreground/40"

function Field({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  )
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string
  hint: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="group flex items-center justify-between gap-3 rounded-md px-1.5 py-2 text-left transition-colors hover:bg-background/60"
    >
      <span className="flex min-w-0 flex-col">
        <span className="text-sm text-foreground">{label}</span>
        <span className="text-[11px] leading-tight text-muted-foreground">
          {hint}
        </span>
      </span>
      <span
        aria-hidden
        className={
          "relative h-5 w-9 shrink-0 rounded-full transition-colors " +
          (checked ? "bg-foreground" : "bg-secondary")
        }
      >
        <span
          className={
            "absolute top-0.5 h-4 w-4 rounded-full bg-background shadow-sm transition-all " +
            (checked ? "left-[18px]" : "left-0.5")
          }
        />
      </span>
    </button>
  )
}
