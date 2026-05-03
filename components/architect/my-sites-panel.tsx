"use client"

import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import {
  CircleCheck,
  Clock,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  RefreshCcw,
  Trash2,
} from "lucide-react"

export interface ArchitectSiteSummary {
  id: string
  slug: string
  firmName: string
  ownerToken: string
  isPublished: boolean
  templateId: string | null
  viewCount: number
  createdAt: string
  updatedAt: string
  publicUrl: string | null
}

interface Props {
  /** ID do site atualmente carregado no editor (destacado na lista). */
  activeSiteId: string | null
  /** Disparado ao clicar em um site → o pai carrega via /api/architect/sites?id=. */
  onLoadSite: (id: string) => void
  /** Recarrega a lista — disparado também após auto-save / publicar / remover. */
  reloadKey: number
}

function formatRelative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const min = Math.round(diff / 60000)
  if (min < 1) return "agora"
  if (min < 60) return `${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `${h} h`
  const d = Math.round(h / 24)
  return `${d} d`
}

export function MySitesPanel({ activeSiteId, onLoadSite, reloadKey }: Props) {
  const [sites, setSites] = useState<ArchitectSiteSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/architect/sites", { cache: "no-store" })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(data?.error || "Falha ao carregar.")
      }
      setSites((data?.sites ?? []) as ArchitectSiteSummary[])
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setError(msg)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load, reloadKey])

  const handleDelete = useCallback(
    async (site: ArchitectSiteSummary) => {
      if (
        !window.confirm(
          `Excluir "${site.firmName}"? ${site.isPublished ? `O link ${site.publicUrl} deixará de funcionar.` : "Esta ação não pode ser desfeita."}`,
        )
      ) {
        return
      }
      try {
        const res = await fetch(
          `/api/architect/sites?id=${encodeURIComponent(site.id)}`,
          { method: "DELETE" },
        )
        const data = await res.json().catch(() => null)
        if (!res.ok) throw new Error(data?.error || "Falha ao excluir.")
        setSites((prev) => prev.filter((s) => s.id !== site.id))
        toast.success("Site excluído.")
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Falha ao excluir.")
      }
    },
    [],
  )

  const handleCopyLink = useCallback(async (site: ArchitectSiteSummary) => {
    if (!site.publicUrl) return
    try {
      await navigator.clipboard.writeText(site.publicUrl)
      toast.success("Link copiado.", { description: site.publicUrl })
    } catch {
      toast.error("Não foi possível copiar.")
    }
  }, [])

  // Primeira carga: nada visível (não mostra spinner gigante atrapalhando o
  // form de criação que aparece logo abaixo).
  if (loading && sites.length === 0 && !error) {
    return null
  }

  // Erro: banner DISCRETO (não bloqueia a página). Usuário ainda pode usar
  // todo o resto do Architect mesmo sem conseguir ver o histórico.
  if (error && sites.length === 0) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-border/60 bg-secondary/30 p-3 text-[11px] text-muted-foreground">
        <span className="truncate">
          Histórico de sites indisponível no momento.
        </span>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border/70 px-2 py-1 transition-colors hover:border-foreground/40 hover:text-foreground"
        >
          <RefreshCcw className="h-3 w-3" /> Tentar de novo
        </button>
      </div>
    )
  }

  if (sites.length === 0) {
    return null // sem sites → não mostra o painel
  }

  return (
    <section
      aria-label="Meus sites"
      className="flex flex-col gap-2.5 rounded-2xl border border-border/60 bg-secondary/30 p-4"
    >
      <header className="flex items-center justify-between">
        <h2 className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          Meus sites · {sites.length}{" "}
          <span className="font-mono text-muted-foreground/60">
            (rascunhos + publicados)
          </span>
        </h2>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex h-6 items-center gap-1 rounded-full border border-border/60 px-2 text-[10px] uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
          aria-label="Atualizar lista"
        >
          <RefreshCcw className="h-2.5 w-2.5" />
          Atualizar
        </button>
      </header>

      <ul className="flex flex-col gap-1.5">
        {sites.map((site) => {
          const active = site.id === activeSiteId
          return (
            <li
              key={site.id}
              className={
                "group flex items-center gap-2 rounded-lg border px-3 py-2.5 transition-colors " +
                (active
                  ? "border-foreground/40 bg-background/80"
                  : "border-border/60 bg-background/40 hover:border-foreground/30 hover:bg-background/60")
              }
            >
              <button
                type="button"
                onClick={() => onLoadSite(site.id)}
                className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
              >
                <span
                  aria-hidden
                  className={
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border " +
                    (site.isPublished
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                      : "border-border/70 bg-secondary/60 text-muted-foreground")
                  }
                >
                  {site.isPublished ? (
                    <Globe className="h-3 w-3" />
                  ) : (
                    <FileText className="h-3 w-3" />
                  )}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-[12.5px] font-medium text-foreground">
                      {site.firmName}
                    </span>
                    {active ? (
                      <CircleCheck className="h-3 w-3 shrink-0 text-foreground" />
                    ) : null}
                  </span>
                  <span className="flex items-center gap-2 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                    <span className="inline-flex items-center gap-0.5">
                      <Clock className="h-2.5 w-2.5" />
                      {formatRelative(site.updatedAt)}
                    </span>
                    {site.isPublished ? (
                      <>
                        <span aria-hidden>·</span>
                        <span className="text-emerald-700 dark:text-emerald-500">
                          Publicado
                        </span>
                        {site.viewCount > 0 ? (
                          <>
                            <span aria-hidden>·</span>
                            <span>{site.viewCount} views</span>
                          </>
                        ) : null}
                      </>
                    ) : (
                      <>
                        <span aria-hidden>·</span>
                        <span>Rascunho</span>
                      </>
                    )}
                  </span>
                </span>
              </button>

              {site.isPublished && site.publicUrl ? (
                <a
                  href={site.publicUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-foreground/[0.05] hover:text-foreground"
                  aria-label={`Abrir ${site.firmName} em nova aba`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : null}
              {site.isPublished && site.publicUrl ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    void handleCopyLink(site)
                  }}
                  className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-foreground/[0.05] hover:text-foreground"
                  aria-label="Copiar link"
                  title="Copiar link"
                >
                  <Globe className="h-3 w-3" />
                </button>
              ) : null}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  void handleDelete(site)
                }}
                className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                aria-label={`Excluir ${site.firmName}`}
                title="Excluir"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
