import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { LegalShell } from "@/components/marketing/legal-shell"
import { getLegalDoc, legalDocList } from "@/lib/site-pages/legal"

/**
 * Página jurídica genérica do Specter.
 *
 * Slug-driven: /legal/termos-de-uso, /legal/privacidade, /legal/lgpd,
 * /legal/conformidade-oab. O conteúdo vive em lib/site-pages/legal.ts e
 * a apresentação é delegada ao LegalShell, que segue a referência do
 * Harvey (Privacy Policy) com sumário lateral e tipografia editorial.
 */

type Params = { doc: string }

export function generateStaticParams(): Params[] {
  return legalDocList.map((d) => ({ doc: d.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>
}): Promise<Metadata> {
  const { doc } = await params
  const data = getLegalDoc(doc)
  if (!data) return { title: "Specter" }
  return {
    title: `${data.title} · Specter`,
    description: data.intro.slice(0, 180),
  }
}

export default async function LegalDocPage({
  params,
}: {
  params: Promise<Params>
}) {
  const { doc } = await params
  const data = getLegalDoc(doc)
  if (!data) notFound()

  return <LegalShell doc={data} />
}
