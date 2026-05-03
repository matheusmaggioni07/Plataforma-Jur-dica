/**
 * Publicação de sites do Architect.
 *
 * POST   { html, firmName, slug? }                     → cria site público
 * PATCH  { slug, ownerToken, html?, firmName? }        → atualiza
 * DELETE { slug, ownerToken }                          → remove
 *
 * Resposta de POST/PATCH inclui `ownerToken` (UUID).
 * O cliente persiste esse token no localStorage para autorizar
 * edições futuras — assim não precisamos de auth de usuário,
 * mas garantimos que apenas quem publicou pode editar/excluir.
 *
 * URL pública = `${origin}/s/${slug}`.
 */

import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"

async function getUserIdSafely(): Promise<string | null> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    return user?.id ?? null
  } catch {
    return null
  }
}

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/* ---------------- Helpers ---------------- */

function slugifyFirm(firmName: string): string {
  return firmName
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 40)
}

function randomSuffix(len = 6): string {
  // base36 [a-z0-9] sem ambiguidade visual.
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789"
  let out = ""
  const bytes = new Uint8Array(len)
  crypto.getRandomValues(bytes)
  for (let i = 0; i < len; i++) out += alphabet[bytes[i] % alphabet.length]
  return out
}

function buildSlug(firmName: string, fallback: string): string {
  const base = slugifyFirm(firmName) || fallback || "site"
  return `${base}-${randomSuffix(6)}`
}

const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{0,80}[a-z0-9])?$/

function isUuid(v: unknown): v is string {
  return (
    typeof v === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
  )
}

const HTML_LIMIT = 1_500_000 // 1.5 MB — site institucional autocontido cabe folgado

function originFrom(req: Request): string {
  const xfp = req.headers.get("x-forwarded-proto")
  const xfh = req.headers.get("x-forwarded-host")
  if (xfp && xfh) return `${xfp}://${xfh}`
  try {
    return new URL(req.url).origin
  } catch {
    return ""
  }
}

/* ---------------- POST: publicar ---------------- */

export async function POST(req: Request) {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 })
  }

  const { html, firmName, slug: requestedSlug } = body as {
    html?: unknown
    firmName?: unknown
    slug?: unknown
  }

  if (typeof html !== "string" || html.length < 200) {
    return NextResponse.json(
      { error: "HTML ausente ou muito curto." },
      { status: 400 },
    )
  }
  if (html.length > HTML_LIMIT) {
    return NextResponse.json(
      { error: "HTML excede o tamanho máximo permitido (1.5 MB)." },
      { status: 413 },
    )
  }
  if (typeof firmName !== "string" || firmName.trim().length < 2) {
    return NextResponse.json(
      { error: "Nome da banca obrigatório." },
      { status: 400 },
    )
  }

  const admin = createAdminClient()
  if (!admin) {
    return NextResponse.json(
      { error: "Publicação indisponível: configuração do Supabase ausente." },
      { status: 503 },
    )
  }

  // Slug: se cliente fornecer um slug específico (ex.: edição que já tinha
  // sido movida para outra row), valida; senão gera novo.
  let slug =
    typeof requestedSlug === "string" && SLUG_RE.test(requestedSlug)
      ? requestedSlug
      : buildSlug(firmName, "site")

  // Garante unicidade — em caso raro de colisão, regenera com novo sufixo.
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: existing } = await admin
      .from("published_sites")
      .select("id")
      .eq("slug", slug)
      .maybeSingle()
    if (!existing) break
    slug = buildSlug(firmName, "site")
  }

  // Se o usuário está logado, anexamos user_id — assim o site aparece no painel
  // "Meus sites" do Architect.  Usuários anônimos continuam tendo apenas o
  // owner_token como credencial (compat retroativa).
  const userId = await getUserIdSafely()

  const { data, error } = await admin
    .from("published_sites")
    .insert({
      slug,
      firm_name: firmName.trim().slice(0, 200),
      html,
      user_id: userId,
      is_published: true,
    })
    .select("slug, owner_token, created_at")
    .single()

  if (error || !data) {
    console.log("[v0] publish insert error:", error)
    return NextResponse.json(
      { error: "Não foi possível publicar o site." },
      { status: 500 },
    )
  }

  const origin = originFrom(req)
  return NextResponse.json({
    slug: data.slug,
    ownerToken: data.owner_token,
    url: origin ? `${origin}/s/${data.slug}` : `/s/${data.slug}`,
    createdAt: data.created_at,
  })
}

/* ---------------- PATCH: atualizar ---------------- */

export async function PATCH(req: Request) {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 })
  }

  const { slug, ownerToken, html, firmName } = body as {
    slug?: unknown
    ownerToken?: unknown
    html?: unknown
    firmName?: unknown
  }

  if (typeof slug !== "string" || !SLUG_RE.test(slug)) {
    return NextResponse.json({ error: "Slug inválido." }, { status: 400 })
  }
  if (!isUuid(ownerToken)) {
    return NextResponse.json(
      { error: "Token de proprietário inválido." },
      { status: 401 },
    )
  }

  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() }

  if (typeof html === "string") {
    if (html.length < 200) {
      return NextResponse.json({ error: "HTML muito curto." }, { status: 400 })
    }
    if (html.length > HTML_LIMIT) {
      return NextResponse.json(
        { error: "HTML excede o tamanho máximo (1.5 MB)." },
        { status: 413 },
      )
    }
    updates.html = html
  }
  if (typeof firmName === "string" && firmName.trim().length >= 2) {
    updates.firm_name = firmName.trim().slice(0, 200)
  }

  if (Object.keys(updates).length === 1) {
    return NextResponse.json(
      { error: "Nada a atualizar." },
      { status: 400 },
    )
  }

  const admin = createAdminClient()
  if (!admin) {
    return NextResponse.json(
      { error: "Publicação indisponível." },
      { status: 503 },
    )
  }

  const { data, error } = await admin
    .from("published_sites")
    .update(updates)
    .eq("slug", slug)
    .eq("owner_token", ownerToken)
    .select("slug, updated_at")
    .maybeSingle()

  if (error) {
    console.log("[v0] publish patch error:", error)
    return NextResponse.json(
      { error: "Falha ao atualizar." },
      { status: 500 },
    )
  }
  if (!data) {
    return NextResponse.json(
      { error: "Site não encontrado ou token inválido." },
      { status: 404 },
    )
  }

  const origin = originFrom(req)
  return NextResponse.json({
    slug: data.slug,
    url: origin ? `${origin}/s/${data.slug}` : `/s/${data.slug}`,
    updatedAt: data.updated_at,
  })
}

/* ---------------- DELETE: despublicar ---------------- */

export async function DELETE(req: Request) {
  // Aceita query string OU body JSON — alguns clients tem dificuldade com body em DELETE.
  const { searchParams } = new URL(req.url)
  let slug = searchParams.get("slug") || ""
  let ownerToken = searchParams.get("ownerToken") || ""

  if (!slug || !ownerToken) {
    try {
      const body = (await req.json()) as { slug?: unknown; ownerToken?: unknown }
      if (typeof body.slug === "string") slug = body.slug
      if (typeof body.ownerToken === "string") ownerToken = body.ownerToken
    } catch {
      // body opcional
    }
  }

  if (!SLUG_RE.test(slug)) {
    return NextResponse.json({ error: "Slug inválido." }, { status: 400 })
  }
  if (!isUuid(ownerToken)) {
    return NextResponse.json({ error: "Token inválido." }, { status: 401 })
  }

  const admin = createAdminClient()
  if (!admin) {
    return NextResponse.json(
      { error: "Operação indisponível." },
      { status: 503 },
    )
  }

  const { data, error } = await admin
    .from("published_sites")
    .delete()
    .eq("slug", slug)
    .eq("owner_token", ownerToken)
    .select("slug")
    .maybeSingle()

  if (error) {
    console.log("[v0] publish delete error:", error)
    return NextResponse.json({ error: "Falha ao despublicar." }, { status: 500 })
  }
  if (!data) {
    return NextResponse.json(
      { error: "Site não encontrado ou token inválido." },
      { status: 404 },
    )
  }

  return NextResponse.json({ ok: true, slug: data.slug })
}
