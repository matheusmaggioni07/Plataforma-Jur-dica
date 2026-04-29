"use client"

import { useMemo, useState } from "react"
import {
  Code2,
  Copy,
  Check,
  Download,
  ExternalLink,
  Eye,
  Loader2,
  Monitor,
  Smartphone,
  Tablet,
} from "lucide-react"

type Viewport = "desktop" | "tablet" | "mobile"
type Mode = "preview" | "code"

interface Props {
  /** HTML já completo e renderizado pelo skeleton no servidor. */
  html: string
  loading: boolean
  error: string | null
  firmName: string
}

/* Estatísticas computadas a partir do HTML completo */
function getSiteStats(html: string) {
  const lines = html ? html.split("\n").length : 0
  const kb = html ? (new Blob([html]).size / 1024).toFixed(1) : "0"
  const sectionMatches = html.match(/<section\b/gi)
  const sections = sectionMatches?.length ?? 0
  return { lines, kb, sections }
}

function extractTitle(html: string, fallback: string) {
  const m = html.match(/<title>([^<]+)<\/title>/i)
  return m?.[1]?.trim() || fallback
}

const VIEWPORTS: Record<
  Viewport,
  { label: string; icon: typeof Monitor; width: string }
> = {
  desktop: { label: "Desktop", icon: Monitor, width: "100%" },
  tablet: { label: "Tablet", icon: Tablet, width: "820px" },
  mobile: { label: "Mobile", icon: Smartphone, width: "390px" },
}

export function SitePreview({ html, loading, error, firmName }: Props) {
  const [viewport, setViewport] = useState<Viewport>("desktop")
  const [mode, setMode] = useState<Mode>("preview")
  const [copied, setCopied] = useState(false)

  const stats = useMemo(() => getSiteStats(html), [html])

  const empty = !html && !loading && !error
  const building = loading && !html

  function handleCopy() {
    if (!html) return
    navigator.clipboard.writeText(html).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    })
  }

  function handleDownload() {
    if (!html) return
    const safeName = (firmName || "architect-site")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
    const blob = new Blob([html], { type: "text/html;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${safeName || "architect-site"}.html`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  function handleOpenInNewTab() {
    if (!html) return
    const blob = new Blob([html], { type: "text/html;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    window.open(url, "_blank", "noopener,noreferrer")
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  return (
    <div className="flex h-full min-h-[640px] flex-col overflow-hidden rounded-2xl border border-border/70 bg-background/60">
      {/* Topbar — estilo "browser chrome" */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border/70 bg-secondary/30 px-3 py-2.5 sm:px-4">
        {/* Mode toggle: Preview / Code */}
        <div className="inline-flex h-8 items-center rounded-full border border-border/70 bg-background/70 p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setMode("preview")}
            className={
              "inline-flex h-7 items-center gap-1.5 rounded-full px-3 transition-colors " +
              (mode === "preview"
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground")
            }
          >
            <Eye className="h-3 w-3" />
            <span className="hidden sm:inline">Preview</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("code")}
            className={
              "inline-flex h-7 items-center gap-1.5 rounded-full px-3 transition-colors " +
              (mode === "code"
                ? "bg-foreground text-background"
                : "text-muted-foreground hover:text-foreground")
            }
          >
            <Code2 className="h-3 w-3" />
            <span className="hidden sm:inline">Código</span>
          </button>
        </div>

        {/* Viewport switcher (só faz sentido em modo preview) */}
        {mode === "preview" ? (
          <div className="inline-flex h-8 items-center rounded-full border border-border/70 bg-background/70 p-0.5">
            {(Object.keys(VIEWPORTS) as Viewport[]).map((v) => {
              const { label, icon: Icon } = VIEWPORTS[v]
              const active = v === viewport
              return (
                <button
                  key={v}
                  type="button"
                  onClick={() => setViewport(v)}
                  aria-pressed={active}
                  title={label}
                  className={
                    "inline-flex h-7 w-8 items-center justify-center rounded-full transition-colors " +
                    (active
                      ? "bg-foreground text-background"
                      : "text-muted-foreground hover:text-foreground")
                  }
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              )
            })}
          </div>
        ) : null}

        {/* Stats (lado direito) */}
        <div className="ml-auto flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-muted-foreground sm:gap-3">
          {loading ? (
            <span className="inline-flex items-center gap-1.5 text-foreground">
              <Loader2 className="h-3 w-3 animate-spin" />
              <span>Construindo</span>
            </span>
          ) : html ? (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>Pronto</span>
            </span>
          ) : null}
          {html ? (
            <>
              <span className="hidden sm:inline">{stats.lines} linhas</span>
              <span>{stats.kb} KB</span>
              <span className="hidden md:inline">
                {stats.sections} seções
              </span>
            </>
          ) : null}
        </div>

        {/* Actions */}
        {html ? (
          <div className="flex w-full items-center gap-1.5 sm:ml-3 sm:w-auto">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-full border border-border/70 bg-background/70 px-3 text-[11px] uppercase tracking-[0.14em] text-foreground transition-colors hover:border-foreground/40 sm:flex-none"
              aria-label="Copiar código HTML"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3" />
                  <span className="hidden sm:inline">Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span className="hidden sm:inline">Copiar</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleOpenInNewTab}
              className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-full border border-border/70 bg-background/70 px-3 text-[11px] uppercase tracking-[0.14em] text-foreground transition-colors hover:border-foreground/40 sm:flex-none"
              aria-label="Abrir em nova aba"
            >
              <ExternalLink className="h-3 w-3" />
              <span className="hidden sm:inline">Abrir</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="dark-button inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-[11px] font-medium tracking-[0.14em] sm:flex-none"
              aria-label="Baixar HTML"
            >
              <Download className="h-3 w-3" />
              <span>Baixar HTML</span>
            </button>
          </div>
        ) : null}
      </div>

      {/* Body */}
      <div className="relative flex-1 overflow-hidden bg-[oklch(0.96_0.005_80)] dark:bg-[oklch(0.18_0.005_80)]">
        {empty ? (
          <EmptyState />
        ) : error ? (
          <ErrorState error={error} />
        ) : building ? (
          <BuildingState title={extractTitle(html, firmName || "Seu site")} />
        ) : mode === "preview" ? (
          <div className="flex h-full w-full items-start justify-center overflow-auto p-3 sm:p-4">
            <div
              className="h-full w-full origin-top overflow-hidden rounded-md border border-border/60 bg-white shadow-lg transition-[max-width] duration-300"
              style={{
                maxWidth: VIEWPORTS[viewport].width,
              }}
            >
              <iframe
                title="Preview do site"
                srcDoc={html}
                className="h-full min-h-[600px] w-full"
                sandbox="allow-scripts allow-same-origin"
              />
            </div>
          </div>
        ) : (
          <pre className="h-full w-full overflow-auto bg-background p-4 font-mono text-[11px] leading-relaxed text-foreground sm:p-5">
            <code>{html}</code>
          </pre>
        )}
      </div>
    </div>
  )
}

/* =========================== Estados auxiliares =========================== */

function EmptyState() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
      <span className="font-serif text-[10px] uppercase tracking-[0.32em] text-muted-foreground">
        Prancheta vazia
      </span>
      <p className="max-w-md text-pretty font-serif text-2xl leading-tight tracking-tight text-foreground">
        Informe a marca da banca, escolha um template e o Architect compila um
        site institucional <span className="font-serif italic text-foreground">completo</span>.
      </p>
      <p className="max-w-sm text-pretty text-xs leading-relaxed text-muted-foreground">
        Hero, sobre, áreas, pilares, equipe, depoimentos, contato e SEO — em
        HTML autocontido pronto para subir em qualquer hospedagem.
      </p>
    </div>
  )
}

function BuildingState({ title }: { title: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="relative h-12 w-12">
        <div className="absolute inset-0 rounded-full border-2 border-foreground/15" />
        <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-foreground" />
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-[10px] uppercase tracking-[0.32em] text-foreground">
          Compilando posicionamento
        </span>
        <p className="font-serif text-lg tracking-tight text-foreground">
          Esculpindo {title}…
        </p>
        <p className="max-w-sm text-pretty text-xs leading-relaxed text-muted-foreground">
          A IA está redigindo a copy editorial — tagline, hero, descrições de
          área, depoimentos — enquanto o skeleton premium cuida do design.
          Cerca de 15s.
        </p>
      </div>
    </div>
  )
}

function ErrorState({ error }: { error: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
      <span className="text-[10px] uppercase tracking-[0.32em] text-destructive">
        Erro ao construir
      </span>
      <p className="max-w-md text-pretty text-sm leading-relaxed text-foreground">
        {error}
      </p>
    </div>
  )
}
