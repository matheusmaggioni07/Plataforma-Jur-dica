"use server"

import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"

export type AuthState = {
  ok: boolean
  error: string | null
  values?: {
    email?: string
    name?: string
    oab?: string
  }
}

const initialState: AuthState = { ok: false, error: null }

function friendlyError(message: string): string {
  const msg = message.toLowerCase()
  if (msg.includes("invalid login") || msg.includes("invalid credentials")) {
    return "E-mail ou senha incorretos."
  }
  if (msg.includes("email not confirmed") || msg.includes("not confirmed")) {
    return "Confirme seu e-mail antes de entrar no Terminal."
  }
  if (msg.includes("already registered") || msg.includes("already exists") || msg.includes("user already")) {
    return "Este e-mail já está cadastrado. Faça login."
  }
  if (msg.includes("password should") || msg.includes("password must") || msg.includes("weak password")) {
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
  const email = String(formData.get("email") ?? "").trim().toLowerCase()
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
  const email = String(formData.get("email") ?? "").trim().toLowerCase()
  const oab = String(formData.get("oab") ?? "").trim()
  const password = String(formData.get("password") ?? "")
  const confirmPassword = String(formData.get("confirmPassword") ?? "")

  const values = { name, email, oab }

  if (!name || !email || !password || !confirmPassword) {
    return { ok: false, error: "Preencha nome, e-mail e as duas senhas.", values }
  }
  if (password.length < 6) {
    return { ok: false, error: "A senha deve ter no mínimo 6 caracteres.", values }
  }
  if (password !== confirmPassword) {
    return { ok: false, error: "As senhas não coincidem.", values }
  }

  const supabase = await createClient()

  // Build absolute redirect URL for email confirmation.
  // Falls back to a sane default when called server-side without the request URL.
  const headers = await import("next/headers").then((m) => m.headers())
  const host = headers.get("x-forwarded-host") ?? headers.get("host") ?? "localhost:3000"
  const proto = headers.get("x-forwarded-proto") ?? "https"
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

  // If session is returned immediately (email confirmation disabled), go to dashboard.
  if (data.session) {
    redirect("/dashboard")
  }

  // Otherwise redirect to "check your email" page.
  redirect("/signup/success")
}

export const initialAuthState = initialState
