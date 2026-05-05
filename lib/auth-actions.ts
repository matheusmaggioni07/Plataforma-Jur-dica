"use server"

import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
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
    msg.includes("user already")
  ) {
    return "Este e-mail já está cadastrado. Faça login."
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

  const supabase = await createClient()

  const h = await headers()
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000"
  const proto = h.get("x-forwarded-proto") ?? "https"
  const origin = `${proto}://${host}`

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=/dashboard`,
      data: {
        full_name: name,
        oab: oab || null,
      },
    },
  })

  if (error) {
    return { ok: false, error: friendlyError(error.message), values }
  }

  // ----------------------------------------------------------------
  // Detecção de e-mail duplicado.
  //
  // Quando "Confirm email" está ATIVO no projeto Supabase (padrão da
  // plataforma e do nosso projeto), `auth.signUp()` NÃO retorna erro
  // se o e-mail já existe — é a proteção anti-enumeration documentada
  // pelo Supabase. A pista canônica é o array `identities` do user
  // retornado vir VAZIO.
  //
  // Sem essa checagem, qualquer pessoa com o e-mail de outro usuário
  // veria a tela "confirme seu e-mail" e poderia acreditar que criou
  // uma conta. Aqui bloqueamos: devolvemos um erro claro pedindo
  // login (ou recuperação de senha).
  //
  // Referência: https://supabase.com/docs/reference/javascript/auth-signup
  // ----------------------------------------------------------------
  const identities = data.user?.identities
  if (data.user && Array.isArray(identities) && identities.length === 0) {
    return {
      ok: false,
      error:
        "Este e-mail já está cadastrado. Faça login ou recupere sua senha.",
      values,
    }
  }

  // Com "Confirm email" ativo, signUp() de e-mail novo NÃO devolve
  // sessão — o usuário precisa clicar no link enviado por e-mail e
  // só assim cai na rota /auth/callback que troca o code por sessão.
  // Se por algum motivo a confirmação estiver desativada e vier
  // sessão, ainda assim mandamos para /signup/success para reforçar
  // o fluxo "confirme seu e-mail antes de entrar".
  redirect("/signup/success")
}
