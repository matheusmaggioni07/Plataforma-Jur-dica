import { ArrowLeft } from "lucide-react"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"

import { PecaEditorClient } from "./peca-editor-client"
import { createClient } from "@/lib/supabase/server"
import { MODULE_LABEL } from "@/lib/activity/logger"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

interface PageProps {
  params: Promise<{ eventId: string }>
}

const MODULE_LINK: Record<string, string> = {
  ross: "/dashboard/closer",
  harvey: "/dashboard/julgador",
  louis: "/dashboard/calculo",
  saul: "/dashboard/scanner",
  sherlock: "/dashboard/dossie",
  architect: "/dashboard/architect",
  conselho: "/dashboard/chat",
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64)
}

export default async function PecaPage({ params }: PageProps) {
  const { eventId } = await params
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect("/auth/login?redirect=/dashboard/peca/" + eventId)
  }

  const { data: event } = await supabase
    .from("activity_events")
    .select("id, module, kind, title, detail, meta, created_at")
    .eq("user_id", user.id)
    .eq("id", eventId)
    .maybeSingle()

  if (!event) notFound()

  const { data: peca } = await supabase
    .from("peca_documents")
    .select("id, module, peca_type, title, content, meta, created_at")
    .eq("user_id", user.id)
    .eq("event_id", eventId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle()

  const moduleId = (event.module as keyof typeof MODULE_LABEL) ?? "ross"
  const moduleLabel = MODULE_LABEL[moduleId] ?? event.module.toUpperCase()
  const moduleLink = MODULE_LINK[event.module] ?? "/dashboard"

  const documentTitle = peca?.title ?? event.title
  const filenameBase = slugify(
    `${event.module}-${peca?.peca_type ?? event.kind}-${event.title}`,
  )

  // Quando o evento corresponde a uma peça do Ross com conteúdo
  // persistido, abrimos o editor real (mesma tela da Etapa 6 do Ross)
  // para que o advogado consiga editar de verdade — toolbar, chat,
  // export, com auto-save no Supabase. Caso contrário (cálculos,
  // análises de áudio etc.), mostramos o fallback existente.
  if (peca?.content) {
    return (
      <PecaEditorClient
        pecaDocId={peca.id}
        initialContent={peca.content}
        pecaLabel={documentTitle}
        pecaSlug={filenameBase || "specter"}
      />
    )
  }

  return (
    <div className="flex flex-col gap-6 px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
      <div className="flex flex-col gap-3">
        <Link
          href="/dashboard"
          className="inline-flex w-fit items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          Voltar à visão geral
        </Link>

        <h1 className="font-serif text-3xl tracking-tight text-foreground sm:text-4xl">
          {documentTitle}
        </h1>
        {event.detail ? (
          <p className="max-w-3xl text-pretty text-sm leading-relaxed text-muted-foreground">
            {event.detail}
          </p>
        ) : null}
      </div>

      <div className="glass-card flex flex-col gap-4 rounded-2xl p-6 text-pretty text-sm leading-relaxed text-muted-foreground">
        <p>
          Esta operação ficou registrada na sua linha do tempo, mas não
          gerou um documento de texto persistido (cálculos numéricos,
          análises de áudio e consultas curtas não armazenam corpo
          textual completo).
        </p>
        <Link
          href={moduleLink}
          className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-background px-4 py-2 text-[11px] uppercase tracking-[0.18em] text-foreground transition-colors hover:bg-muted"
        >
          Reabrir módulo {moduleLabel}
          <ArrowLeft className="h-3.5 w-3.5 rotate-180" aria-hidden />
        </Link>
      </div>
    </div>
  )
}
