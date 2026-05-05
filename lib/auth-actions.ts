"use server"

import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { sendConfirmationEmail } from "@/lib/email/resend"
import { getPublicSiteUrl } from "@/lib/site-url"
import type { AuthState } from "@/lib/auth-types"

function friendlyError(message: string): string {
  const msg = message.toLowerCase()
  if (msg.includes("invalid login") || msg.includes("invalid credentials")) {
    return "E-mail ou senha incorretos."
  }
  if (msg.includes("email not confirmed") || msg.includes("not confirmed")) {
    return "Confirme seu e-mail antes de entrar no Terminal."
  }
  if (
    msg.includes("already registered") ||
    msg.includes("already exists") ||
    msg.includes("user already") ||
    msg.includes("email_exists")
  ) {
    return "Este e-mail já está cadastrado. Faça login ou recupere sua senha."
  }
  if (
    msg.includes("password should") ||
    msg.includes("password must") ||
    msg.includes("weak password")
  ) {
    return "Senha fraca. Use pelo menos 6 caracteres."
  }
  if (msg.includes("invalid email")) {
    return "E-mail inválido. Verifique e tente novamente."
  }
  if (msg.includes("rate") || msg.includes("too many")) {
    return "Muitas tentativas. Aguarde alguns segundos e tente novamente."
  }
  return message
}

export async function loginAction(
  _prev: AuthState | undefined,
  formData: FormData,
): Promise<AuthState> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase()
  const password = String(formData.get("password") ?? "")
  const next = String(formData.get("next") ?? "/dashboard")

  if (!email || !password) {
    return { ok: false, error: "Preencha e-mail e senha.", values: { email } }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    return { ok: false, error: friendlyError(error.message), values: { email } }
  }

  redirect(next)
}

export async function signupAction(
  _prev: AuthState | undefined,
  formData: FormData,
): Promise<AuthState> {
  const name = String(formData.get("name") ?? "").trim()
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase()
  const oab = String(formData.get("oab") ?? "").trim()
  const password = String(formData.get("password") ?? "")
  const confirmPassword = String(formData.get("confirmPassword") ?? "")

  const values = { name, email, oab }

  if (!name || !email || !password || !confirmPassword) {
    return {
      ok: false,
      error: "Preencha nome, e-mail e as duas senhas.",
      values,
    }
  }
  if (password.length < 6) {
    return {
      ok: false,
      error: "A senha deve ter no mínimo 6 caracteres.",
      values,
    }
  }
  if (password !== confirmPassword) {
    return { ok: false, error: "As senhas não coincidem.", values }
  }

  // URL pública estável (NEXT_PUBLIC_SITE_URL em produção). Nunca
  // usa o host da preview deployment, que está atrás de SSO da Vercel
  // e quebraria o link de confirmação enviado por e-mail.
  const siteUrl = await getPublicSiteUrl()

  const admin = createAdminClient()
  if (!admin) {
    // Sem service-role não conseguimos criar usuário sem disparar SMTP.
    // Falhar explícito é mais correto que cair em fallback que envia
    // dois e-mails (Supabase + Resend).
    return {
      ok: false,
      error:
        "Configuração de servidor incompleta. Tente novamente em instantes.",
      values,
    }
  }

  // ----------------------------------------------------------------
  // 1. Verifica se e-mail já existe em auth.users.
  //    A admin API não tem getUserByEmail, então consultamos via
  //    listUsers e filtramos. Em produção com muitos usuários,
  //    paginamos — aqui basta a primeira página (1000 registros).
  //    Para escalar, trocar por uma view materializada ou RPC.
  // ----------------------------------------------------------------
  const { data: list, error: listErr } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  })
  if (listErr) {
    return { ok: false, error: friendlyError(listErr.message), values }
  }
  const existing = list?.users.find(
    (u) => (u.email ?? "").toLowerCase() === email,
  )

  let userId: string

  if (existing) {
    // E-mail já confirmado → cadastro de fato duplicado, bloqueamos.
    if (existing.email_confirmed_at) {
      return {
        ok: false,
        error:
          "Este e-mail já está cadastrado. Faça login ou recupere sua senha.",
        values,
      }
    }

    // E-mail existe mas NÃO foi confirmado: tratamos como reenvio do
    // link de confirmação. Atualizamos a senha (caso o usuário tenha
    // esquecido o que digitou da primeira vez) e os metadados,
    // invalidamos tokens antigos e geramos um novo.
    userId = existing.id
    const { error: updErr } = await admin.auth.admin.updateUserById(userId, {
      password,
      user_metadata: {
        full_name: name,
        oab: oab || null,
      },
    })
    if (updErr) {
      return { ok: false, error: friendlyError(updErr.message), values }
    }

    // Invalida tokens não consumidos anteriores.
    await admin
      .from("email_confirmations")
      .update({ consumed_at: new Date().toISOString() })
      .eq("user_id", userId)
      .is("consumed_at", null)
  } else {
    // ----------------------------------------------------------------
    // 2. Cria usuário com email_confirm: false.
    //    `admin.createUser` NÃO dispara o e-mail SMTP do Supabase
    //    (diferente de signUp() e generateLink()). Esse é o motivo
    //    de toda esta arquitetura existir.
    // ----------------------------------------------------------------
    const { data: created, error: createErr } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: false,
        user_metadata: {
          full_name: name,
          oab: oab || null,
        },
      })
    if (createErr || !created.user) {
      return {
        ok: false,
        error: friendlyError(
          createErr?.message ?? "Não foi possível criar a conta.",
        ),
        values,
      }
    }
    userId = created.user.id
  }

  // ----------------------------------------------------------------
  // 3. Gera token próprio em public.email_confirmations.
  //    A coluna `token` é uuid com default gen_random_uuid(),
  //    então não precisamos calcular nada do lado do app — basta
  //    inserir e ler de volta o token gerado.
  // ----------------------------------------------------------------
  const { data: tokenRow, error: tokenErr } = await admin
    .from("email_confirmations")
    .insert({
      user_id: userId,
      email,
    })
    .select("token")
    .single()

  if (tokenErr || !tokenRow?.token) {
    return {
      ok: false,
      error:
        "Não foi possível gerar o link de confirmação. Tente novamente em instantes.",
      values,
    }
  }

  const confirmationUrl = `${siteUrl}/auth/confirm?token=${tokenRow.token}`

  // ----------------------------------------------------------------
  // 4. Envia o e-mail pelo Resend. Único transport de e-mail do app.
  // ----------------------------------------------------------------
  try {
    await sendConfirmationEmail({
      to: email,
      name,
      confirmationUrl,
    })
  } catch (sendErr) {
    console.log(
      "[v0] resend send failed:",
      sendErr instanceof Error ? sendErr.message : sendErr,
    )
    return {
      ok: false,
      error:
        "Falhamos ao enviar o e-mail de confirmação. Tente novamente em instantes.",
      values,
    }
  }

  redirect("/signup/success")
}
