"use server"

import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { sendConfirmationEmail } from "@/lib/email/resend"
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

  const h = await headers()
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000"
  const proto = h.get("x-forwarded-proto") ?? "https"
  const origin = `${proto}://${host}`
  const redirectTo = `${origin}/auth/callback?next=/dashboard`

  // ----------------------------------------------------------------
  // Caminho preferencial: criar usuário + gerar link via SERVICE_ROLE
  // e enviar o e-mail pelo Resend. Mantém a Supabase como fonte da
  // verdade (auth.users) e troca apenas o transport de e-mail —
  // ganhamos deliverability, branding e ausência do rate-limit do
  // SMTP gratuito do Supabase.
  // ----------------------------------------------------------------
  const admin = createAdminClient()

  if (admin) {
    const { data, error } = await admin.auth.admin.generateLink({
      type: "signup",
      email,
      password,
      options: {
        redirectTo,
        data: {
          full_name: name,
          oab: oab || null,
        },
      },
    })

    // Erros explícitos da admin API (ex: "User already registered",
    // "email_exists", domínio inválido). A admin API NÃO faz a
    // proteção anti-enumeration que `signUp()` faz, então um erro
    // aqui de email duplicado é confiável.
    if (error) {
      return { ok: false, error: friendlyError(error.message), values }
    }

    const actionLink = data?.properties?.action_link
    if (!actionLink) {
      return {
        ok: false,
        error: "Não foi possível gerar o link de confirmação. Tente novamente.",
        values,
      }
    }

    try {
      await sendConfirmationEmail({
        to: email,
        name,
        confirmationUrl: actionLink,
      })
    } catch (sendErr) {
      // O usuário foi criado em `auth.users`, mas o e-mail falhou.
      // Não confirmamos o cadastro: devolvemos erro pra que o usuário
      // tente novamente (a próxima tentativa cai no caminho "email
      // existe & não confirmado", o que apenas reenvia o link).
      console.log(
        "[v0] resend send failed:",
        sendErr instanceof Error ? sendErr.message : sendErr,
      )
      return {
        ok: false,
        error:
          "Cadastro registrado, mas falhamos ao enviar o e-mail de confirmação. Tente novamente em instantes.",
        values,
      }
    }

    redirect("/signup/success")
  }

  // ----------------------------------------------------------------
  // Fallback: SUPABASE_SERVICE_ROLE_KEY indisponível.
  // Cai no `signUp()` padrão (que envia via SMTP do Supabase) para
  // não bloquear o cadastro em ambientes sem service role.
  // ----------------------------------------------------------------
  const supabase = await createClient()
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: redirectTo,
      data: {
        full_name: name,
        oab: oab || null,
      },
    },
  })

  if (error) {
    return { ok: false, error: friendlyError(error.message), values }
  }

  // Detecção anti-enumeration do `signUp()`: identities vazio = email já existe.
  // Ver https://supabase.com/docs/reference/javascript/auth-signup
  const identities = data.user?.identities
  if (data.user && Array.isArray(identities) && identities.length === 0) {
    return {
      ok: false,
      error:
        "Este e-mail já está cadastrado. Faça login ou recupere sua senha.",
      values,
    }
  }

  redirect("/signup/success")
}
