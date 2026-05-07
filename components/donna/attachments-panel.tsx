"use client"

import { useRef, useState } from "react"
import useSWR, { mutate } from "swr"
import {
  Download,
  File as FileIcon,
  FileImage,
  FileText,
  Loader2,
  Paperclip,
  Trash2,
  Upload,
} from "lucide-react"
import type { DonnaDocument } from "@/lib/donna/types"
import { fmtDateTime } from "@/lib/donna/utils"

const fetcher = (url: string) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error("fetch_failed")
    return r.json()
  })

/**
 * Donna · Painel de anexos (Sprint 1).
 *
 * Exibe a lista de documentos do escopo informado (workflow|item|client)
 * e oferece um campo de upload. Os arquivos são gravados em Vercel
 * Blob privado — o download é proxado por `/api/donna/documents/file`
 * para preservar autenticação.
 *
 * UX:
 * - Drag-and-drop para upload (com fallback para botão).
 * - Limite de 25MB definido na rota; aqui só damos feedback.
 * - Ícone por mime type (image/pdf/genérico).
 */
export function AttachmentsPanel({
  workflowId,
  itemId,
  clientId,
}: {
  workflowId?: string
  itemId?: string
  clientId?: string
}) {
  const queryParts: string[] = []
  if (workflowId) queryParts.push(`workflow=${workflowId}`)
  if (itemId) queryParts.push(`item=${itemId}`)
  if (clientId) queryParts.push(`client=${clientId}`)
  const listUrl = `/api/donna/documents${queryParts.length ? `?${queryParts.join("&")}` : ""}`

  const { data, isLoading } = useSWR<{ documents: DonnaDocument[] }>(
    listUrl,
    fetcher,
  )
  const docs = data?.documents ?? []

  const inputRef = useRef<HTMLInputElement | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)

  async function uploadFiles(files: FileList | File[]) {
    setError(null)
    setUploading(true)
    try {
      // Sequencial para feedback claro e para evitar pico no Blob.
      for (const file of Array.from(files)) {
        const fd = new FormData()
        fd.append("file", file)
        if (workflowId) fd.append("workflow_id", workflowId)
        if (itemId) fd.append("item_id", itemId)
        if (clientId) fd.append("client_id", clientId)
        const res = await fetch("/api/donna/documents", {
          method: "POST",
          body: fd,
        })
        if (!res.ok) {
          const body = await res.json().catch(() => ({}))
          if (res.status === 413) {
            setError(`"${file.name}" excede o limite de 25 MB.`)
          } else {
            setError(
              `Falha ao enviar "${file.name}"${body?.error ? ` (${body.error})` : ""}.`,
            )
          }
          break
        }
      }
      mutate(listUrl)
      // Revalida a timeline, se estiver aberta.
      if (clientId) mutate(`/api/donna/clients/${clientId}/events`)
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  async function remove(id: string) {
    if (!confirm("Remover este anexo? Esta ação é permanente.")) return
    await fetch(`/api/donna/documents/${id}`, { method: "DELETE" })
    mutate(listUrl)
    if (clientId) mutate(`/api/donna/clients/${clientId}/events`)
  }

  return (
    <section className="glass-card rounded-2xl p-5">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-secondary/60 text-foreground">
            <Paperclip className="h-4 w-4" />
          </span>
          <h3 className="font-serif text-lg tracking-tight text-foreground">
            Anexos
          </h3>
        </div>
        <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          {isLoading ? "—" : `${docs.length} arquivo${docs.length === 1 ? "" : "s"}`}
        </span>
      </header>

      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          if (e.dataTransfer.files.length > 0) uploadFiles(e.dataTransfer.files)
        }}
        className={`mt-4 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors ${
          dragOver
            ? "border-foreground bg-secondary/60"
            : "border-border bg-secondary/20"
        }`}
      >
        <Upload className="h-5 w-5 text-muted-foreground" />
        <p className="text-xs text-muted-foreground">
          Arraste arquivos aqui ou
        </p>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="inline-flex h-9 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-3 text-[11px] uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-60"
        >
          {uploading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Upload className="h-3.5 w-3.5" />
          )}
          {uploading ? "Enviando…" : "Selecionar arquivo"}
        </button>
        <p className="mt-1 text-[10px] text-muted-foreground/80">
          PDF, DOCX, imagens · até 25 MB cada
        </p>
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              uploadFiles(e.target.files)
            }
          }}
        />
      </div>

      {error ? (
        <p className="mt-3 text-xs text-destructive">{error}</p>
      ) : null}

      {isLoading ? (
        <div className="mt-4 flex flex-col gap-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="h-12 animate-pulse rounded-lg bg-secondary/50" />
          ))}
        </div>
      ) : docs.length === 0 ? (
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Nenhum anexo ainda.
        </p>
      ) : (
        <ul className="mt-4 flex flex-col gap-2">
          {docs.map((d) => (
            <li
              key={d.id}
              className="group flex items-center gap-3 rounded-lg border border-border/60 bg-card/40 p-3"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-secondary/40 text-muted-foreground">
                <DocIcon mime={d.mime_type} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-foreground">{d.name}</p>
                <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                  {humanSize(d.size_bytes)} · {fmtDateTime(d.created_at)}
                </p>
              </div>
              <a
                href={`/api/donna/documents/file?id=${d.id}`}
                target="_blank"
                rel="noopener"
                className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                aria-label={`Baixar ${d.name}`}
              >
                <Download className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={() => remove(d.id)}
                className="rounded-md p-2 text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
                aria-label={`Remover ${d.name}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function DocIcon({ mime }: { mime: string }) {
  if (mime.startsWith("image/")) return <FileImage className="h-4 w-4" />
  if (mime === "application/pdf") return <FileText className="h-4 w-4" />
  return <FileIcon className="h-4 w-4" />
}

function humanSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}
