import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { MarketingShell } from "@/components/marketing/marketing-shell"
import { LegalShell } from "@/components/marketing/legal-shell"
import { LEGAL_DOCS, getLegalDoc } from "@/lib/site-pages/legal"

/**
 * Rota dinâmica para todos os documentos jurídicos textuais da Specter:
 *  /legal/termos-de-uso
 *  /legal/privacidade
 *  /legal/lgpd
 *  /legal/conformidade-oab
 *
 * Cada um é renderizado pelo `LegalShell`, que aplica:
 *   - Breadcrumb "Jurídico / [doc]"
 *   - Título serifado gigante
 *   - Última atualização
 *   - Coluna principal (corpo) + TOC lateral fixa com scroll-spy
 *
 * O `MarketingShell` envolve o `LegalShell` para herdar o header sólido,
 * o footer dark e o espaçamento da topbar utility — exatamente como
 * harvey.ai/legal/privacy faz.
 */

export function generateStaticParams() {
  return LEGAL_DOCS.map((d) => ({ slug: d.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const doc = getLegalDoc(slug)
  if (!doc) return { title: "Specter" }
  return {
    title: `${doc.title} · Specter`,
    description: doc.summary,
  }
}

export default async function LegalPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const doc = getLegalDoc(slug)
  if (!doc) notFound()

  // Outros documentos jurídicos como atalhos no topo da TOC.
  const related = LEGAL_DOCS.filter((d) => d.slug !== doc.slug).map((d) => ({
    label: d.shortLabel,
    href: `/legal/${d.slug}`,
  }))

  return (
    <MarketingShell>
      <LegalShell
        category={doc.category}
        title={doc.title}
        lastUpdated={doc.lastUpdated}
        intro={doc.intro}
        sections={doc.sections}
        related={related}
      />
    </MarketingShell>
  )
}
