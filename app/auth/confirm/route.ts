import { NextResponse, type NextRequest } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"

/**
 * GET /auth/confirm?token=<uuid>
 *
 * Valida o token de confirmação criado em `public.email_confirmations`,
 * marca o e-mail como confirmado em `auth.users` via admin API e
 * redireciona o usuário para `/login?confirmed=1`.
 *
 * Esta rota substitui o endpoint nativo do Supabase (que dispararia o
 * SMTP do Supabase). Como o Supabase nunca enxerga este token, ele
 * também nunca envia e-mail — o único transport é o Resend.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const url = request.nextUrl
  const token = url.searchParams.get("token")?.trim()

  const fail = (reason: string) => {
    const u = url.clone()
    u.pathname = "/auth/error"
    u.search = ""
    u.searchParams.set("reason", reason)
    return NextResponse.redirect(u)
  }

  if (!token) {
    return fail("token-missing")
  }

  const admin = createAdminClient()
  if (!admin) {
    return fail("server-misconfigured")
  }

  // 1. Busca a token. Index parcial em (token) WHERE consumed_at IS NULL
  //    deixa esse lookup O(1) mesmo com milhões de registros.
  const { data: row, error: selErr } = await admin
    .from("email_confirmations")
    .select("id, user_id, email, expires_at, consumed_at")
    .eq("token", token)
    .maybeSingle()

  if (selErr || !row) {
    return fail("token-invalid")
  }
  if (row.consumed_at) {
    // Token já usado: redireciona para login com mensagem amigável.
    // Não tratamos como erro porque é normal o usuário clicar duas
    // vezes (ou abrir o link em outro navegador).
    const u = url.clone()
    u.pathname = "/login"
    u.search = ""
    u.searchParams.set("confirmed", "1")
    return NextResponse.redirect(u)
  }
  if (new Date(row.expires_at).getTime() < Date.now()) {
    return fail("token-expired")
  }

  // 2. Marca o e-mail como confirmado em auth.users.
  //    `email_confirm: true` no updateUserById é o sinal canônico
  //    do Supabase para "este e-mail está validado".
  const { error: updErr } = await admin.auth.admin.updateUserById(row.user_id, {
    email_confirm: true,
  })
  if (updErr) {
    return fail("update-failed")
  }

  // 3. Marca o token como consumido.
  //    Se essa atualização falhar, o pior cenário é o usuário poder
  //    confirmar de novo (idempotente do lado de auth.users).
  await admin
    .from("email_confirmations")
    .update({ consumed_at: new Date().toISOString() })
    .eq("id", row.id)

  // 4. Redireciona para o login. O usuário precisa entrar com
  //    e-mail e senha — não criamos sessão automática para evitar
  //    sessão "fantasma" se o link for aberto em outro navegador.
  const u = url.clone()
  u.pathname = "/login"
  u.search = ""
  u.searchParams.set("confirmed", "1")
  return NextResponse.redirect(u)
}
