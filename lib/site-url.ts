import { headers } from "next/headers"

/**
 * Resolve a URL PÚBLICA do site para uso em links externos
 * (e-mails de confirmação, redirecionamentos OAuth, webhooks).
 *
 * Por que isso existe:
 *  - Em preview deployments da Vercel, a URL é `*.vercel.app` e
 *    fica protegida pelo SSO do time. Se mandarmos esse domínio
 *    em um e-mail de confirmação, o destinatário cai numa tela
 *    "Access Required — Log in with a different Vercel Account",
 *    em vez de chegar em `/auth/confirm`.
 *  - Em produção sem domínio próprio configurado, `host` pode
 *    apontar para a URL gerada pela Vercel, idem o problema.
 *
 * Ordem de prioridade (a primeira existente vence):
 *   1. `NEXT_PUBLIC_SITE_URL` — domínio público estável, sempre
 *      definido em produção (ex.: https://specter.app).
 *   2. `SITE_URL` — alias server-side para o mesmo valor, útil em
 *      ambientes onde a public env não está disponível.
 *   3. Header `origin` da requisição atual — usado em dev local.
 *   4. `http://localhost:3000` — último fallback.
 *
 * Esta função NUNCA usa `VERCEL_URL` ou `NEXT_PUBLIC_VERCEL_URL`,
 * justamente porque essas envs apontam para o domínio interno da
 * deploy que pode estar atrás do SSO.
 */
export async function getPublicSiteUrl(): Promise<string> {
  const fromEnv =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.SITE_URL?.trim() ||
    ""

  if (fromEnv) {
    return stripTrailingSlash(ensureProtocol(fromEnv))
  }

  // Fallback: tenta o `origin` (preserva proto + host real do request).
  // Em dev local, isso vira `http://localhost:3000` automaticamente.
  try {
    const h = await headers()
    const origin = h.get("origin")
    if (origin) return stripTrailingSlash(origin)

    const host = h.get("x-forwarded-host") ?? h.get("host")
    if (host) {
      const proto = h.get("x-forwarded-proto") ?? "https"
      return `${proto}://${host}`
    }
  } catch {
    // headers() pode falhar em contextos não-request — segue para fallback.
  }

  return "http://localhost:3000"
}

function ensureProtocol(url: string): string {
  if (/^https?:\/\//i.test(url)) return url
  return `https://${url}`
}

function stripTrailingSlash(url: string): string {
  return url.endsWith("/") ? url.slice(0, -1) : url
}
