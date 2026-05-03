"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { toast } from "sonner"
import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Globe,
  Link2,
  Loader2,
  Monitor,
  RefreshCw,
  Save,
  Smartphone,
  Tablet,
  Trash2,
  Upload,
} from "lucide-react"

type Viewport = "desktop" | "tablet" | "mobile"
type Mode = "preview" | "code"

interface Props {
  /** HTML completo (controlado pelo pai). */
  html: string
  /** Atualiza o HTML quando o usuário edita o código manualmente. */
  onHtmlChange: (html: string) => void
  loading: boolean
  error: string | null
  firmName: string
}

/** Linha persistida em localStorage para "Meus sites publicados". */
interface PublishedRecord {
  slug: string
  url: string
  ownerToken: string
  firmName: string
  publishedAt: number
  updatedAt: number
}

const PUBLISHED_KEY = "specter:architect:published"

/* =========================== Storage helpers =========================== */

function loadPublished(): PublishedRecord[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(PUBLISHED_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (r): r is PublishedRecord =>
        r &&
        typeof r.slug === "string" &&
        typeof r.url === "string" &&
        typeof r.ownerToken === "string" &&
        typeof r.firmName === "string" &&
        typeof r.publishedAt === "number" &&
        typeof r.updatedAt === "number",
    )
  } catch {
    return []
  }
}

function savePublished(records: PublishedRecord[]) {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(PUBLISHED_KEY, JSON.stringify(records.slice(0, 50)))
  } catch {
    /* quota - silencioso */
  }
}

/* =========================== Estatísticas =========================== */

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

/* =========================== Component =========================== */

export function SitePreview({
  html,
  onHtmlChange,
  loading,
  error,
  firmName,
}: Props) {
  const [viewport, setViewport] = useState<Viewport>("desktop")
  const [mode, setMode] = useState<Mode>("preview")
  const [copied, setCopied] = useState(false)
  const [linkCopied, setLinkCopied] = useState(false)

  // Identifica qual site publicado está vinculado ao HTML atual.
  // Quando o usuário publica, salvamos slug+token e marcamos esse registro
  // como "current" — assim o botão muda de "Publicar" para "Atualizar".
  const [published, setPublished] = useState<PublishedRecord[]>([])
  const [hydrated, setHydrated] = useState(false)
  const [activeSlug, setActiveSlug] = useState<string | null>(null)

  const [publishing, setPublishing] = useState(false)
  const [updating, setUpdating] = useState(false)
  const [unpublishing, setUnpublishing] = useState(false)

  // Hidrata uma vez no client
  useEffect(() => {
    setPublished(loadPublished())
    setHydrated(true)
  }, [])

  // Persiste sempre que muda
  useEffect(() => {
    if (hydrated) savePublished(published)
  }, [published, hydrated])

  // Quando o HTML muda (nova geração), perdemos o vínculo com o slug
  // anterior — exceto se o usuário escolheu explicitamente "carregar
  // este site para editar". O Architect page chama setHtml ao gerar,
  // então monitoramos isso reseta o activeSlug se o HTML deixar de bater
  // com o registro ativo. Mas como não armazenamos HTML por slug aqui,
  // simplificamos: activeSlug só existe enquanto o usuário não gerar
  // novamente. Ao chegar HTML *novo* (length muda muito), zera.
  const lastHtmlLenRef = useRef(0)
  useEffect(() => {
    const len = html.length
    if (activeSlug && Math.abs(len - lastHtmlLenRef.current) > 5000) {
      // mudança grande de HTML = nova geração → desvincula
      setActiveSlug(null)
    }
    lastHtmlLenRef.current = len
  }, [html, activeSlug])

  const stats = useMemo(() => getSiteStats(html), [html])
  const activeRecord = useMemo(
    () => (activeSlug ? published.find((p) => p.slug === activeSlug) : null) ?? null,
    [activeSlug, published],
  )

  const empty = !html && !loading && !error
  const building = loading && !html
  const hasHtml = Boolean(html) && !building

  /* ----------------------- Ações simples ----------------------- */

  const handleCopy = useCallback(() => {
    if (!html) return
    navigator.clipboard
      .writeText(html)
      .then(() => {
        setCopied(true)
        setTimeout(() => setCopied(false), 1800)
      })
      .catch(() => toast.error("Não foi possível copiar."))
  }, [html])

  const handleDownload = useCallback(() => {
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
  }, [html, firmName])

  const handleOpenLocal = useCallback(() => {
    if (!html) return
    const blob = new Blob([html], { type: "text/html;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    window.open(url, "_blank", "noopener,noreferrer")
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }, [html])

  /* ----------------------- Publicação ----------------------- */

  const handlePublish = useCallback(async () => {
    if (!html || publishing) return
    setPublishing(true)
    try {
      const res = await fetch("/api/architect/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ html, firmName: firmName || "Site" }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.slug || !data?.ownerToken || !data?.url) {
        throw new Error(data?.error || "Falha ao publicar.")
      }
      const record: PublishedRecord = {
        slug: data.slug,
        url: data.url,
        ownerToken: data.ownerToken,
        firmName: firmName || "Site",
        publishedAt: Date.now(),
        updatedAt: Date.now(),
      }
      setPublished((prev) => [record, ...prev.filter((p) => p.slug !== record.slug)])
      setActiveSlug(record.slug)
      // copia URL automaticamente
      try {
        await navigator.clipboard.writeText(record.url)
        toast.success("Site publicado.", {
          description: `Link copiado: ${record.url}`,
          action: {
            label: "Abrir",
            onClick: () => window.open(record.url, "_blank", "noopener,noreferrer"),
          },
        })
      } catch {
        toast.success("Site publicado.", {
          description: record.url,
          action: {
            label: "Abrir",
            onClick: () => window.open(record.url, "_blank", "noopener,noreferrer"),
          },
        })
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Falha ao publicar."
      toast.error(msg)
    } finally {
      setPublishing(false)
    }
  }, [html, firmName, publishing])

  const handleUpdate = useCallback(async () => {
    if (!activeRecord || !html || updating) return
    setUpdating(true)
    try {
      const res = await fetch("/api/architect/publish", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: activeRecord.slug,
          ownerToken: activeRecord.ownerToken,
          html,
          firmName: firmName || activeRecord.firmName,
        }),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || "Falha ao atualizar.")
      setPublished((prev) =>
        prev.map((p) =>
          p.slug === activeRecord.slug
            ? {
                ...p,
                updatedAt: Date.now(),
                firmName: firmName || p.firmName,
              }
            : p,
        ),
      )
      toast.success("Site atualizado.", {
        description: "As alterações já estão online.",
        action: {
          label: "Abrir",
          onClick: () =>
            window.open(activeRecord.url, "_blank", "noopener,noreferrer"),
        },
      })
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Falha ao atualizar."
      toast.error(msg)
    } finally {
      setUpdating(false)
    }
  }, [activeRecord, html, firmName, updating])

  const handleUnpublish = useCallback(async () => {
    if (!activeRecord || unpublishing) return
    if (
      !window.confirm(
        `Despublicar "${activeRecord.firmName}"? O link ${activeRecord.url} deixará de funcionar imediatamente.`,
      )
    )
      return
    setUnpublishing(true)
    try {
      const res = await fetch(
        `/api/architect/publish?slug=${encodeURIComponent(activeRecord.slug)}&ownerToken=${encodeURIComponent(activeRecord.ownerToken)}`,
        { method: "DELETE" },
      )
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new Error(data?.error || "Falha ao despublicar.")
      setPublished((prev) => prev.filter((p) => p.slug !== activeRecord.slug))
      setActiveSlug(null)
      toast.success("Site despublicado.")
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Falha ao despublicar."
      toast.error(msg)
    } finally {
      setUnpublishing(false)
    }
  }, [activeRecord, unpublishing])

  const handleCopyLink = useCallback(async () => {
    if (!activeRecord) return
    try {
      await navigator.clipboard.writeText(activeRecord.url)
      setLinkCopied(true)
      setTimeout(() => setLinkCopied(false), 1800)
      toast.success("Link copiado.", { description: activeRecord.url })
    } catch {
      toast.error("Não foi possível copiar o link.")
    }
  }, [activeRecord])

  const handleDeletePublished = useCallback(
    async (record: PublishedRecord) => {
      if (
        !window.confirm(
          `Despublicar "${record.firmName}"? O link ${record.url} deixará de funcionar.`,
        )
      )
        return
      try {
        const res = await fetch(
          `/api/architect/publish?slug=${encodeURIComponent(record.slug)}&ownerToken=${encodeURIComponent(record.ownerToken)}`,
          { method: "DELETE" },
        )
        if (!res.ok) {
          const data = await res.json().catch(() => null)
          throw new Error(data?.error || "Falha ao despublicar.")
        }
        setPublished((prev) => prev.filter((p) => p.slug !== record.slug))
        if (activeSlug === record.slug) setActiveSlug(null)
        toast.success("Site despublicado.")
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Falha ao despublicar."
        toast.error(msg)
      }
    },
    [activeSlug],
  )

  return (
    <div className="flex flex-col gap-4">
      <div className="flex h-full min-h-[640px] flex-col overflow-hidden rounded-2xl border border-border/70 bg-background/60">
        {/* ============================ Topbar ============================ */}
        <div className="flex flex-wrap items-center gap-2 border-b border-border/70 bg-secondary/30 px-3 py-2.5 sm:px-4">
          {/* Mode toggle */}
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

          {/* Stats / status */}
          <div className="ml-auto flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-muted-foreground sm:gap-3">
            {loading ? (
              <span className="inline-flex items-center gap-1.5 text-foreground">
                <Loader2 className="h-3 w-3 animate-spin" />
                <span>Construindo</span>
              </span>
            ) : activeRecord ? (
              <span className="inline-flex items-center gap-1.5 text-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span>Publicado</span>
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
                <span className="hidden md:inline">{stats.sections} seções</span>
              </>
            ) : null}
          </div>

          {/* Actions secundárias (Copiar / Abrir local / Baixar) */}
          {hasHtml ? (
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
                onClick={handleOpenLocal}
                className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-full border border-border/70 bg-background/70 px-3 text-[11px] uppercase tracking-[0.14em] text-foreground transition-colors hover:border-foreground/40 sm:flex-none"
                aria-label="Abrir preview em nova aba"
                title="Abrir preview local em nova aba"
              >
                <ExternalLink className="h-3 w-3" />
                <span className="hidden sm:inline">Abrir</span>
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-full border border-border/70 bg-background/70 px-3 text-[11px] uppercase tracking-[0.14em] text-foreground transition-colors hover:border-foreground/40 sm:flex-none"
                aria-label="Baixar HTML"
              >
                <Download className="h-3 w-3" />
                <span className="hidden sm:inline">Baixar</span>
              </button>
            </div>
          ) : null}
        </div>

        {/* ============================ Body ============================ */}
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
                style={{ maxWidth: VIEWPORTS[viewport].width }}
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
            <CodeEditor
              value={html}
              onChange={onHtmlChange}
              firmName={firmName}
            />
          )}
        </div>
      </div>

      {/* ============================ Publish bar ============================ */}
      {hasHtml ? (
        <PublishBar
          activeRecord={activeRecord}
          publishing={publishing}
          updating={updating}
          unpublishing={unpublishing}
          linkCopied={linkCopied}
          onPublish={handlePublish}
          onUpdate={handleUpdate}
          onUnpublish={handleUnpublish}
          onCopyLink={handleCopyLink}
        />
      ) : null}

      {/* ============================ Lista persistida ============================ */}
      {hydrated && published.length > 0 ? (
        <PublishedList
          records={published}
          activeSlug={activeSlug}
          onSetActive={(slug) => setActiveSlug(slug)}
          onDelete={handleDeletePublished}
        />
      ) : null}
    </div>
  )
}

/* =========================== Code Editor =========================== */

function CodeEditor({
  value,
  onChange,
  firmName,
}: {
  value: string
  onChange: (v: string) => void
  firmName: string
}) {
  // Sincroniza com mudanças externas (ex.: nova geração) sem perder
  // foco quando o usuário está digitando.
  const [draft, setDraft] = useState(value)
  useEffect(() => {
    setDraft(value)
  }, [value])

  // Debounce: o pai recebe a edição depois que o usuário pausa.
  // Evita re-render do iframe a cada tecla.
  useEffect(() => {
    if (draft === value) return
    const t = setTimeout(() => onChange(draft), 350)
    return () => clearTimeout(t)
  }, [draft, value, onChange])

  return (
    <div className="flex h-full w-full flex-col bg-background">
      <div className="flex items-center justify-between gap-2 border-b border-border/60 bg-secondary/20 px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Code2 className="h-3 w-3" />
          {firmName ? `${firmName} · index.html` : "index.html"}
        </span>
        <span className="hidden sm:inline">Editável · alterações refletem no preview</span>
      </div>
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        spellCheck={false}
        className="h-full w-full flex-1 resize-none border-0 bg-background p-4 font-mono text-[11.5px] leading-relaxed text-foreground outline-none focus:ring-0 sm:p-5"
        aria-label="Editor de código HTML"
      />
    </div>
  )
}

/* =========================== Publish Bar =========================== */

function PublishBar({
  activeRecord,
  publishing,
  updating,
  unpublishing,
  linkCopied,
  onPublish,
  onUpdate,
  onUnpublish,
  onCopyLink,
}: {
  activeRecord: PublishedRecord | null
  publishing: boolean
  updating: boolean
  unpublishing: boolean
  linkCopied: boolean
  onPublish: () => void
  onUpdate: () => void
  onUnpublish: () => void
  onCopyLink: () => void
}) {
  if (!activeRecord) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border/70 bg-background/60 px-4 py-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-foreground/20 bg-foreground/[0.04] text-foreground">
            <Globe className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="font-serif text-[15px] leading-tight text-foreground">
              Publique online em segundos.
            </p>
            <p className="text-[11.5px] leading-relaxed text-muted-foreground">
              Hospedamos seu site numa URL pública pronta para compartilhar.
              Você pode editar e despublicar a qualquer momento.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onPublish}
          disabled={publishing}
          className="dark-button inline-flex h-10 items-center gap-2 rounded-md px-4 text-xs font-medium tracking-wide disabled:opacity-60"
        >
          {publishing ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Publicando…
            </>
          ) : (
            <>
              <Upload className="h-3.5 w-3.5" />
              Publicar online
            </>
          )}
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-foreground/15 bg-background/70 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-emerald-500/40 bg-emerald-500/[0.08] text-emerald-700 dark:text-emerald-400">
          <Globe className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-[0.22em] text-emerald-700 dark:text-emerald-400">
            Publicado
          </p>
          <a
            href={activeRecord.url}
            target="_blank"
            rel="noopener noreferrer"
            className="block truncate font-mono text-[12.5px] text-foreground underline-offset-4 hover:underline"
            title={activeRecord.url}
          >
            {activeRecord.url}
          </a>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={onCopyLink}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border/70 bg-background/70 px-3 text-[11.5px] uppercase tracking-[0.16em] text-foreground transition-colors hover:border-foreground/40"
        >
          {linkCopied ? (
            <>
              <Check className="h-3.5 w-3.5" /> Link copiado
            </>
          ) : (
            <>
              <Link2 className="h-3.5 w-3.5" /> Copiar link
            </>
          )}
        </button>
        <a
          href={activeRecord.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border/70 bg-background/70 px-3 text-[11.5px] uppercase tracking-[0.16em] text-foreground transition-colors hover:border-foreground/40"
        >
          <ExternalLink className="h-3.5 w-3.5" /> Abrir
        </a>
        <button
          type="button"
          onClick={onUpdate}
          disabled={updating}
          className="dark-button inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-[11.5px] font-medium uppercase tracking-[0.16em] disabled:opacity-60"
          title="Atualizar versão online com o HTML atual"
        >
          {updating ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Salvando…
            </>
          ) : (
            <>
              <Save className="h-3.5 w-3.5" />
              Salvar mudanças
            </>
          )}
        </button>
        <button
          type="button"
          onClick={onUnpublish}
          disabled={unpublishing}
          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border/70 bg-background/70 px-3 text-[11.5px] uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:border-destructive/40 hover:text-destructive disabled:opacity-60"
          title="Despublicar este site"
        >
          {unpublishing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Trash2 className="h-3.5 w-3.5" />
          )}
        </button>
      </div>
    </div>
  )
}

/* =========================== Published list =========================== */

function PublishedList({
  records,
  activeSlug,
  onSetActive,
  onDelete,
}: {
  records: PublishedRecord[]
  activeSlug: string | null
  onSetActive: (slug: string) => void
  onDelete: (r: PublishedRecord) => void
}) {
  return (
    <div className="rounded-2xl border border-border/70 bg-background/60 px-4 py-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          Sites publicados ({records.length})
        </span>
      </div>
      <ul className="flex flex-col gap-1">
        {records.map((r) => {
          const isActive = r.slug === activeSlug
          return (
            <li
              key={r.slug}
              className={
                "group flex items-center gap-3 rounded-lg px-2 py-2 transition-colors " +
                (isActive
                  ? "bg-foreground/[0.04]"
                  : "hover:bg-foreground/[0.03]")
              }
            >
              <button
                type="button"
                onClick={() => onSetActive(r.slug)}
                className="flex min-w-0 flex-1 items-start gap-3 text-left"
                title="Vincular ao HTML atual para editar/atualizar"
              >
                <span
                  className={
                    "mt-1 h-1.5 w-1.5 shrink-0 rounded-full " +
                    (isActive ? "bg-emerald-500" : "bg-muted-foreground/40")
                  }
                  aria-hidden
                />
                <span className="min-w-0">
                  <span className="block truncate text-[13px] text-foreground">
                    {r.firmName}
                  </span>
                  <span className="block truncate font-mono text-[11px] text-muted-foreground">
                    {r.url}
                  </span>
                </span>
              </button>
              <a
                href={r.url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground"
                title="Abrir site"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard
                    .writeText(r.url)
                    .then(() =>
                      toast.success("Link copiado.", { description: r.url }),
                    )
                    .catch(() => toast.error("Não foi possível copiar."))
                }}
                className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground"
                title="Copiar link"
              >
                <Link2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(r)}
                className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                title="Despublicar"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          )
        })}
      </ul>
      <p className="mt-2 px-1 text-[10.5px] leading-relaxed text-muted-foreground">
        <RefreshCw className="mb-0.5 mr-1 inline-block h-2.5 w-2.5" />
        Selecione um site da lista para vincular este HTML a ele e atualizar a versão online.
      </p>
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
        Informe a marca da banca, escolha um template e o Architect compila um site institucional{" "}
        <span className="font-serif italic text-foreground">completo</span>.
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
          área, depoimentos — enquanto o skeleton premium cuida do design. Cerca de 15s.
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
