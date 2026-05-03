/**
 * Site público publicado pelo Architect.
 *
 * GET /s/:slug → retorna o HTML autocontido como `text/html; charset=utf-8`.
 *
 * Por que Route Handler em vez de page.tsx?
 *  - O HTML armazenado é um documento completo (`<!doctype html>…</html>`).
 *    Renderizar como string dentro de um Server Component embute esse
 *    documento dentro do <body> do app — quebra a tag canonical, duplica
 *    head, cria DOM inválido. Servir como response HTTP "raw" é o caminho
 *    natural: a URL `/s/slug` se comporta exatamente como hospedagem
 *    estática, e o browser renderiza o documento como página própria.
 *  - Performance: sem React, sem hydration, sem JS de framework — só
 *    HTML cacheado pelo CDN da Vercel.
 *
 * Slug inválido ou inexistente → 404 com página jurídica de erro.
 */

import { createAdminClient } from "@/lib/supabase/admin"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,80}[a-z0-9])?$/

function notFound(message = "Site não encontrado.") {
  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta name="robots" content="noindex" />
<title>404 — ${escapeHtml(message)}</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  body {
    background: #f6f3ee; color: #1a1a1a;
    font-family: 'Times New Roman', Times, serif;
    min-height: 100vh; display: grid; place-items: center; padding: 32px;
  }
  .card { max-width: 520px; text-align: center; }
  .eyebrow {
    font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
    font-size: 11px; letter-spacing: 0.32em; text-transform: uppercase;
    color: #777; margin: 0 0 24px;
  }
  h1 { font-size: 56px; font-weight: 400; line-height: 1.05; margin: 0 0 18px; letter-spacing: -0.01em; }
  p  { font-family: ui-sans-serif, system-ui, sans-serif; font-size: 14px; line-height: 1.6; color: #555; margin: 0 0 24px; }
  a  {
    font-family: ui-sans-serif, system-ui, sans-serif;
    font-size: 12px; letter-spacing: 0.18em; text-transform: uppercase;
    color: #1a1a1a; text-decoration: none; border-bottom: 1px solid #1a1a1a;
    padding-bottom: 2px;
  }
</style>
</head>
<body>
  <main class="card">
    <p class="eyebrow">404 · Specter Architect</p>
    <h1>${escapeHtml(message)}</h1>
    <p>O endereço que você acessou pode ter sido despublicado pelo proprietário ou contém um identificador inválido.</p>
    <a href="/">Voltar ao início</a>
  </main>
</body>
</html>`

  return new Response(html, {
    status: 404,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    },
  })
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ slug: string }> },
) {
  const { slug } = await ctx.params

  if (!slug || !SLUG_RE.test(slug)) {
    return notFound("Endereço inválido.")
  }

  const admin = createAdminClient()
  if (!admin) {
    return notFound("Serviço de publicação indisponível.")
  }

  const { data, error } = await admin
    .from("published_sites")
    .select("html, firm_name, view_count")
    .eq("slug", slug)
    .maybeSingle()

  if (error || !data) {
    return notFound()
  }

  // Fire-and-forget — incrementa contador de visualizações sem bloquear
  // a entrega do HTML. Falha silenciosamente; perder uma view
  // ocasional é aceitável.
  void admin
    .from("published_sites")
    .update({ view_count: (data.view_count ?? 0) + 1 })
    .eq("slug", slug)
    .then(() => undefined)

  return new Response(data.html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      // Cache curto — permite ver atualizações rápido após PATCH,
      // mas reduz drasticamente leitura no Supabase em viralização.
      "cache-control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300",
      "x-firm-name": encodeURIComponent(data.firm_name || ""),
      // Robots: site é público mas evitamos indexação até o usuário
      // configurar domínio próprio (decisão conservadora — pode ser
      // re-habilitado quando expusermos toggle).
      "x-robots-tag": "noindex, nofollow",
    },
  })
}
