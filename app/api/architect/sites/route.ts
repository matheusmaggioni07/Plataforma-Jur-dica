/**
 * Gerenciamento de sites do Architect (drafts + publicados).
 *
 * GET    /api/architect/sites           → lista todos os sites do usuário autenticado
 * POST   /api/architect/sites           → cria draft (chamado pelo /api/architect também)
 * PATCH  /api/architect/sites           → atualiza um site existente { id, html?, firmName?, input?, isPublished? }
 * DELETE /api/architect/sites?id=...    → remove (qualquer status)
 *
 * Autorização:
 *  - Se houver usuário logado (Supabase auth) → exige `user_id` igual.
 *  - Se não houver usuário logado → exige `ownerToken` UUID (compat com fluxo
 *    anônimo). Para POST anônimo, gera token novo e devolve.
 *
 * Drafts e sites publicados moram na MESMA tabela `published_sites`,
 * diferenciados pelo flag `is_published`. Um draft tem slug pré-gerado para
 * que ao publicar não seja necessário mover de tabela — basta flipar o flag.
 */

import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/* --------------------------- Helpers --------------------------- */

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
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789"
  let out = ""
  const bytes = new Uint8Array(len)
  crypto.getRandomValues(bytes)
  for (let i = 0; i < len; i++) out += alphabet[bytes[i] % alphabet.length]
  return out
}

function buildSlug(firmName: string): string {
  const base = slugifyFirm(firmName) || "site"
  return `${base}-${randomSuffix(6)}`
}

const HTML_LIMIT = 1_500_000

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID_RE.test(v)
}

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

async function getUserId(): Promise<string | null> {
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

/* --------------------------- GET (list ou single) --------------------------- */

export async function GET(req: Request) {
  const admin = createAdminClient()
  if (!admin) {
    return NextResponse.json(
      { error: "Indisponível: configuração do Supabase ausente." },
      { status: 503 },
    )
  }

  const { searchParams } = new URL(req.url)
  const idParam = searchParams.get("id")
  const tokenParam = searchParams.get("ownerToken")
  const userId = await getUserId()
  const origin = originFrom(req)

  /* ---- Caso 1: GET ?id=... → retorna um site completo (com html) ---- */
  if (idParam) {
    if (!isUuid(idParam)) {
      return NextResponse.json({ error: "id inválido." }, { status: 400 })
    }
    let q = admin
      .from("published_sites")
      .select(
        "id, slug, firm_name, owner_token, is_published, template_id, input, html, view_count, created_at, updated_at, user_id",
      )
      .eq("id", idParam)

    // Permissão: se logado, exige user_id. Se não, exige ownerToken.
    if (userId) {
      q = q.eq("user_id", userId)
    } else if (isUuid(tokenParam)) {
      q = q.eq("owner_token", tokenParam)
    } else {
      return NextResponse.json(
        { error: "Sem credencial." },
        { status: 401 },
      )
    }

    const { data, error } = await q.maybeSingle()
    if (error) {
      console.log("[v0] sites get by id error:", error)
      return NextResponse.json(
        { error: "Falha ao carregar site." },
        { status: 500 },
      )
    }
    if (!data) {
      return NextResponse.json(
        { error: "Site não encontrado." },
        { status: 404 },
      )
    }
    return NextResponse.json({
      site: {
        id: data.id,
        slug: data.slug,
        firmName: data.firm_name,
        ownerToken: data.owner_token,
        isPublished: data.is_published,
        templateId: data.template_id,
        input: data.input,
        html: data.html,
        viewCount: data.view_count,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
        publicUrl: data.is_published
          ? origin
            ? `${origin}/s/${data.slug}`
            : `/s/${data.slug}`
          : null,
      },
    })
  }

  /* ---- Caso 2: GET sem params → lista do usuário logado ---- */
  if (!userId) {
    return NextResponse.json({ sites: [], loggedIn: false })
  }

  const { data, error } = await admin
    .from("published_sites")
    .select(
      "id, slug, firm_name, owner_token, is_published, template_id, view_count, created_at, updated_at",
    )
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(100)

  if (error) {
    console.log("[v0] sites list error:", error)
    return NextResponse.json(
      { error: "Não foi possível carregar a lista." },
      { status: 500 },
    )
  }

  const sites = (data ?? []).map((row) => ({
    id: row.id,
    slug: row.slug,
    firmName: row.firm_name,
    ownerToken: row.owner_token,
    isPublished: row.is_published,
    templateId: row.template_id,
    viewCount: row.view_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    publicUrl: row.is_published
      ? origin
        ? `${origin}/s/${row.slug}`
        : `/s/${row.slug}`
      : null,
  }))

  return NextResponse.json({ sites, loggedIn: true })
}

/* --------------------------- POST (create draft) --------------------------- */

export async function POST(req: Request) {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 })
  }

  const { html, firmName, templateId, input, slug: requestedSlug } = body as {
    html?: unknown
    firmName?: unknown
    templateId?: unknown
    input?: unknown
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
      { error: "HTML excede o tamanho máximo (1.5 MB)." },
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
      { error: "Persistência indisponível." },
      { status: 503 },
    )
  }

  const userId = await getUserId()

  // Slug único — gera novo se nenhum válido foi pedido
  let slug =
    typeof requestedSlug === "string" && /^[a-z0-9](?:[a-z0-9-]{0,80}[a-z0-9])?$/.test(requestedSlug)
      ? requestedSlug
      : buildSlug(firmName)

  for (let attempt = 0; attempt < 5; attempt++) {
    const { data: existing } = await admin
      .from("published_sites")
      .select("id")
      .eq("slug", slug)
      .maybeSingle()
    if (!existing) break
    slug = buildSlug(firmName)
  }

  const { data, error } = await admin
    .from("published_sites")
    .insert({
      slug,
      firm_name: firmName.trim().slice(0, 200),
      html,
      user_id: userId,
      is_published: false,
      template_id: typeof templateId === "string" ? templateId : null,
      input: input && typeof input === "object" ? input : null,
    })
    .select(
      "id, slug, owner_token, is_published, created_at, updated_at",
    )
    .single()

  if (error || !data) {
    console.log("[v0] sites insert error:", error)
    return NextResponse.json(
      { error: "Não foi possível salvar o site." },
      { status: 500 },
    )
  }

  return NextResponse.json({
    id: data.id,
    slug: data.slug,
    ownerToken: data.owner_token,
    isPublished: data.is_published,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  })
}

/* --------------------------- PATCH (update) --------------------------- */

export async function PATCH(req: Request) {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "Corpo inválido." }, { status: 400 })
  }

  const { id, ownerToken, html, firmName, input, templateId, isPublished } =
    body as {
      id?: unknown
      ownerToken?: unknown
      html?: unknown
      firmName?: unknown
      input?: unknown
      templateId?: unknown
      isPublished?: unknown
    }

  if (!isUuid(id)) {
    return NextResponse.json({ error: "id inválido." }, { status: 400 })
  }

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  }
  if (typeof html === "string") {
    if (html.length < 200) {
      return NextResponse.json({ error: "HTML muito curto." }, { status: 400 })
    }
    if (html.length > HTML_LIMIT) {
      return NextResponse.json(
        { error: "HTML excede 1.5 MB." },
        { status: 413 },
      )
    }
    updates.html = html
  }
  if (typeof firmName === "string" && firmName.trim().length >= 2) {
    updates.firm_name = firmName.trim().slice(0, 200)
  }
  if (typeof templateId === "string") updates.template_id = templateId
  if (input !== undefined) updates.input = input
  if (typeof isPublished === "boolean") updates.is_published = isPublished

  if (Object.keys(updates).length === 1) {
    return NextResponse.json({ error: "Nada a atualizar." }, { status: 400 })
  }

  const admin = createAdminClient()
  if (!admin) {
    return NextResponse.json(
      { error: "Persistência indisponível." },
      { status: 503 },
    )
  }

  const userId = await getUserId()

  // Authorization: ou o user_id bate (login) ou o ownerToken bate (anônimo).
  let query = admin.from("published_sites").update(updates).eq("id", id)
  if (userId) {
    query = query.eq("user_id", userId)
  } else if (isUuid(ownerToken)) {
    query = query.eq("owner_token", ownerToken)
  } else {
    return NextResponse.json(
      { error: "Sem credencial: faça login ou informe ownerToken." },
      { status: 401 },
    )
  }

  const { data, error } = await query
    .select("id, slug, is_published, updated_at")
    .maybeSingle()

  if (error) {
    console.log("[v0] sites patch error:", error)
    return NextResponse.json(
      { error: "Falha ao atualizar." },
      { status: 500 },
    )
  }
  if (!data) {
    return NextResponse.json(
      { error: "Site não encontrado ou sem permissão." },
      { status: 404 },
    )
  }

  const origin = originFrom(req)
  return NextResponse.json({
    id: data.id,
    slug: data.slug,
    isPublished: data.is_published,
    updatedAt: data.updated_at,
    publicUrl: data.is_published
      ? origin
        ? `${origin}/s/${data.slug}`
        : `/s/${data.slug}`
      : null,
  })
}

/* --------------------------- DELETE --------------------------- */

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url)
  let id = searchParams.get("id") || ""
  let ownerToken = searchParams.get("ownerToken") || ""
  if (!id) {
    try {
      const body = (await req.json()) as {
        id?: unknown
        ownerToken?: unknown
      }
      if (typeof body.id === "string") id = body.id
      if (typeof body.ownerToken === "string") ownerToken = body.ownerToken
    } catch {
      /* body opcional */
    }
  }

  if (!isUuid(id)) {
    return NextResponse.json({ error: "id inválido." }, { status: 400 })
  }

  const admin = createAdminClient()
  if (!admin) {
    return NextResponse.json(
      { error: "Operação indisponível." },
      { status: 503 },
    )
  }

  const userId = await getUserId()
  let query = admin.from("published_sites").delete().eq("id", id)
  if (userId) {
    query = query.eq("user_id", userId)
  } else if (isUuid(ownerToken)) {
    query = query.eq("owner_token", ownerToken)
  } else {
    return NextResponse.json(
      { error: "Sem credencial." },
      { status: 401 },
    )
  }

  const { data, error } = await query.select("id").maybeSingle()

  if (error) {
    console.log("[v0] sites delete error:", error)
    return NextResponse.json({ error: "Falha ao remover." }, { status: 500 })
  }
  if (!data) {
    return NextResponse.json(
      { error: "Site não encontrado ou sem permissão." },
      { status: 404 },
    )
  }

  return NextResponse.json({ ok: true, id: data.id })
}
