import type { MetadataRoute } from "next"

/**
 * `/robots.txt` gerado pelo Next.js.
 *
 * - Permite a indexação total do marketing site (raiz aberta).
 * - Bloqueia as áreas internas (autenticação, app, painel) que não
 *   devem aparecer no Google.
 * - Aponta o sitemap canônico em https://specter.ia.br/sitemap.xml.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/admin/", "/dashboard/", "/app/", "/login"],
      },
    ],
    sitemap: "https://specter.ia.br/sitemap.xml",
    host: "https://specter.ia.br",
  }
}
