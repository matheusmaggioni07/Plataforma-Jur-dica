import type { MetadataRoute } from "next"

/**
 * Sitemap dinâmico do site Specter.
 *
 * É servido em https://specter.ia.br/sitemap.xml e é exatamente esse
 * URL que deve ser submetido no Google Search console (campo "Adicionar
 * um novo sitemap" → digitar `sitemap.xml` e ENVIAR).
 *
 * Construímos a lista programaticamente a partir das mesmas fontes de
 * verdade usadas pelas rotas dinâmicas (`lib/site-pages/*`), então
 * qualquer página nova adicionada lá já entra no sitemap automaticamente.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://specter.ia.br"
  const lastModified = new Date()

  // Slugs das rotas dinâmicas. Mantemos hard-coded aqui (em vez de
  // importar dos arquivos `lib/site-pages/*.ts`) para evitar criar uma
  // dependência circular de build entre `app/sitemap.ts` e código que
  // referencia componentes — o sitemap deve ser o mais leve possível.
  const platformSlugs = [
    "ross",
    "harvey",
    "louis",
    "saul",
    "sherlock",
    "architect",
  ]
  const solutionSlugs = [
    "bancas-full-service",
    "boutiques-de-litigio",
    "departamentos-juridicos",
    "tributario-e-empresarial",
  ]
  const legalSlugs = [
    "termos-de-uso",
    "privacidade",
    "lgpd",
    "conformidade-oab",
  ]

  // Páginas estáticas de marketing/empresa/recursos.
  const staticRoutes: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }[] = [
    { path: "", priority: 1.0, changeFrequency: "weekly" },
    { path: "/manifesto", priority: 0.8, changeFrequency: "monthly" },
    { path: "/clientes", priority: 0.7, changeFrequency: "monthly" },
    { path: "/carreiras", priority: 0.7, changeFrequency: "weekly" },
    { path: "/imprensa", priority: 0.6, changeFrequency: "monthly" },
    { path: "/central-de-ajuda", priority: 0.6, changeFrequency: "monthly" },
    { path: "/documentacao", priority: 0.6, changeFrequency: "monthly" },
    { path: "/status", priority: 0.5, changeFrequency: "daily" },
    { path: "/seguranca", priority: 0.7, changeFrequency: "monthly" },
  ]

  return [
    ...staticRoutes.map((r) => ({
      url: `${baseUrl}${r.path}`,
      lastModified,
      changeFrequency: r.changeFrequency,
      priority: r.priority,
    })),
    ...platformSlugs.map((slug) => ({
      url: `${baseUrl}/plataforma/${slug}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.9,
    })),
    ...solutionSlugs.map((slug) => ({
      url: `${baseUrl}/solucoes/${slug}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...legalSlugs.map((slug) => ({
      url: `${baseUrl}/legal/${slug}`,
      lastModified,
      changeFrequency: "yearly" as const,
      priority: 0.3,
    })),
  ]
}
