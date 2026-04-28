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

interface ArchitectResponse {
  html: string
  usedModel: string
  templateLabel: string
}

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
  const [usedModel, setUsedModel] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!firmName.trim() || !areas.trim()) {
      setError("Informe o nome da banca e pelo menos uma área de atuação.")
      return
    }
    setError(null)
    setLoading(true)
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

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data?.error || `Erro ${res.status} ao gerar site`)
      }

      const data = (await res.json()) as ArchitectResponse
      setHtml(data.html)
      setUsedModel(data.usedModel)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado")
    } finally {
      setLoading(false)
    }
  }

  function handleReset() {
    setFirmName("")
    setAreas("")
    setAudience("")
    setEdge("")
    setContactEmail("")
    setContactPhone("")
    setContactCity("")
    setHtml("")
    setError(null)
    setUsedModel(null)
  }

  const selectedTemplate = TEMPLATES.find((t) => t.id === templateId)!

  return (
    <>
      <DashboardTopbar subtitle="Módulo VI · Architect" />
      <PageHeader
        index="VI"
        eyebrow="Architect"
        title={
          <>
            Sites institucionais de{" "}
            <span className="gold-text italic">elite jurídica</span>.
          </>
        }
        description="Skeletons premium codificados à mão + IA escrevendo a copy. Layout, animações, tipografia e responsividade garantidos. Resultado em ~15s, autocontido, pronto para deploy."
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
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-gold/40 bg-gold/10 text-gold"
            >
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="font-serif text-base text-foreground">
                Geração de site
              </p>
              <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Skeleton premium · IA injeta conteúdo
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
            <p className="text-[10px] leading-relaxed text-muted-foreground">
              <span className="text-foreground">{selectedTemplate.label}</span>
              {" — "}
              {selectedTemplate.vibe}
            </p>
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
                maxLength={80}
              />
            </Field>

            <Field label="[03] Áreas de atuação">
              <input
                type="text"
                value={areas}
                onChange={(e) => setAreas(e.target.value)}
                placeholder="Ex.: Empresarial, Tributário, Trabalhista"
                className={inputCls}
                maxLength={200}
                required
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
                  maxLength={60}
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
                maxLength={120}
              />
            </Field>

            <Field label="[07] Diferencial / posicionamento">
              <textarea
                value={edge}
                onChange={(e) => setEdge(e.target.value)}
                rows={4}
                placeholder="Ex.: Banca boutique que combina litígio agressivo com consultivo preventivo orientado a dados"
                className={`${inputCls} resize-none py-2.5 leading-relaxed`}
                maxLength={500}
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
                maxLength={120}
              />
              <input
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="(11) 3000-0000"
                className={inputCls}
                maxLength={30}
              />
            </div>
          </fieldset>

          {error ? (
            <p className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-[11px] leading-relaxed text-destructive-foreground">
              {error}
            </p>
          ) : null}

          {/* ============= Actions ============= */}
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={loading || !firmName}
              className="gold-button inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-md px-4 text-xs font-medium tracking-wide text-black disabled:opacity-60 sm:flex-none"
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
              className="inline-flex h-11 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-4 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-gold/40 hover:text-foreground disabled:opacity-60"
            >
              <RotateCcw className="h-3 w-3" /> Limpar
            </button>
          </div>

          {usedModel ? (
            <p className="text-[10px] leading-relaxed text-muted-foreground">
              IA: <span className="text-foreground">{prettyModel(usedModel)}</span>
            </p>
          ) : null}
        </form>

        {/* ===================== Coluna direita — Preview ===================== */}
        <div className="lg:col-span-7 xl:col-span-8">
          <SitePreview
            html={html}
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
  "h-10 w-full rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-gold/50"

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
          (checked ? "bg-gold" : "bg-secondary")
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

function prettyModel(used: string) {
  // "openrouter:nvidia/llama-3.1-nemotron-70b-instruct:free" -> "nemotron-70b"
  const slug = used.split(":").slice(1).join(":")
  const last = slug.split("/").pop() || slug
  return last.replace(/:free$/, "").replace(/-instruct$/, "")
}
