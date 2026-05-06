"use server"

import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { sendConfirmationEmail } from "@/lib/email/resend"
import { getPublicSiteUrl } from "@/lib/site-url"
import { validateOAB } from "@/lib/oab/validate"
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

/**
 * Traduz a mensagem do Resend em algo acionável para o usuário.
 * O caso mais comum hoje é o sender de sandbox (`onboarding@resend.dev`)
 * tentando entregar para um destinatário diferente do dono da conta
 * Resend — nessa situação o Resend devolve um erro com "you can only
 * send testing emails to your own email address".
 */
function friendlyResendError(message: string): string {
  const msg = message.toLowerCase()
  if (
    msg.includes("you can only send testing emails") ||
    msg.includes("verify a domain")
  ) {
    return (
      "O envio de e-mails ainda está em modo de teste. Avise a equipe " +
      "Specter para verificar o domínio do remetente — sua conta só " +
      "pode ser ativada após esse passo."
    )
  }
  if (msg.includes("api key") || msg.includes("unauthorized")) {
    return "Erro de configuração no servidor de e-mails. Tente novamente em instantes."
  }
  if (msg.includes("rate")) {
    return "Muitas tentativas em sequência. Aguarde 60 segundos e tente novamente."
  }
  if (msg.includes("invalid") && msg.includes("to")) {
    return "E-mail inválido. Verifique e tente novamente."
  }
  return "Falhamos ao enviar o e-mail de confirmação. Tente novamente em instantes."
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
  const oabUf = String(formData.get("oabUf") ?? "")
    .trim()
    .toUpperCase()
  const oabNumber = String(formData.get("oabNumber") ?? "")
    .trim()
    .replace(/\D/g, "")
  const password = String(formData.get("password") ?? "")
  const confirmPassword = String(formData.get("confirmPassword") ?? "")

  const values = { name, email, oabUf, oabNumber }

  if (!name || !email || !password || !confirmPassword) {
    return {
      ok: false,
      error: "Preencha nome, e-mail e as duas senhas.",
      values,
    }
  }
  if (!oabUf || !oabNumber) {
    return {
      ok: false,
      error: "Informe a UF e o número da OAB para criar sua conta.",
      errorField: "oab",
      values,
    }
  }
  if (password.length < 6) {
    return {
      ok: false,
      error: "A senha deve ter no mínimo 6 caracteres.",
      errorField: "password",
      values,
    }
  }
  if (password !== confirmPassword) {
    return {
      ok: false,
      error: "As senhas não coincidem.",
      errorField: "password",
      values,
    }
  }

  // ----------------------------------------------------------------
  // 1. Valida a OAB no CNA (Cadastro Nacional dos Advogados).
  //    Bloqueia números obviamente inválidos e inscrições que o CNA
  //    confirmou não existir. Em caso de CNA fora do ar, permite
  //    seguir como verified=false (ver lib/oab/validate.ts).
  // ----------------------------------------------------------------
  const oabCheck = await validateOAB({ uf: oabUf, number: oabNumber })
  if (!oabCheck.ok) {
    return {
      ok: false,
      error: oabCheck.reason,
      errorField: "oab",
      values,
    }
  }

  const oabNormalized = `${oabCheck.ufNormalized}-${oabCheck.numberNormalized}`
  const verifiedName = oabCheck.verified ? oabCheck.name : undefined

  // URL pública estável (NEXT_PUBLIC_SITE_URL em produção).
  const siteUrl = await getPublicSiteUrl()

  const admin = createAdminClient()
  if (!admin) {
    return {
      ok: false,
      error:
        "Configuração de servidor incompleta. Tente novamente em instantes.",
      values,
    }
  }

  // ----------------------------------------------------------------
  // 2. Garante que a OAB ainda não pertence a outra conta.
  //    A unicidade é também aplicada por UNIQUE INDEX na tabela
  //    public.lawyer_profiles, mas checamos antes para devolver
  //    uma mensagem amigável.
  // ----------------------------------------------------------------
  const { data: existingProfile, error: profileLookupErr } = await admin
    .from("lawyer_profiles")
    .select("user_id")
    .eq("oab_normalized", oabNormalized)
    .maybeSingle()
  if (profileLookupErr) {
    console.log(
      "[v0] signup: lookup lawyer_profiles falhou:",
      profileLookupErr.message,
    )
  }
  if (existingProfile) {
    return {
      ok: false,
      error:
        "Esta OAB já está vinculada a outra conta. Se for sua, faça login ou recupere a senha.",
      errorField: "oab",
      values,
    }
  }

  // ----------------------------------------------------------------
  // 3. Verifica se e-mail já existe em auth.users.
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
    if (existing.email_confirmed_at) {
      return {
        ok: false,
        error:
          "Este e-mail já está cadastrado. Faça login ou recupere sua senha.",
        errorField: "email",
        values,
      }
    }

    // E-mail existe mas NÃO foi confirmado: tratamos como reenvio.
    userId = existing.id
    const { error: updErr } = await admin.auth.admin.updateUserById(userId, {
      password,
      user_metadata: {
        full_name: name,
        oab: oabNormalized,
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
    // 4. Cria usuário com email_confirm: false.
    //    `admin.createUser` NÃO dispara o e-mail SMTP do Supabase.
    // ----------------------------------------------------------------
    const { data: created, error: createErr } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: false,
        user_metadata: {
          full_name: name,
          oab: oabNormalized,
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
  // 5. Insere/atualiza o lawyer_profile.
  //    Usamos upsert por user_id porque um reenvio do signup pode
  //    ter trocado a OAB digitada (raro, mas possível).
  // ----------------------------------------------------------------
  const { error: profileErr } = await admin
    .from("lawyer_profiles")
    .upsert(
      {
        user_id: userId,
        full_name: verifiedName || name,
        oab_uf: oabCheck.ufNormalized,
        oab_number: oabCheck.numberNormalized,
        oab_verified: oabCheck.verified,
        oab_verified_at: oabCheck.verified ? new Date().toISOString() : null,
      },
      { onConflict: "user_id" },
    )
  if (profileErr) {
    // Tentativa de duplicar OAB que escapou da checagem (race condition).
    const m = profileErr.message.toLowerCase()
    if (
      m.includes("duplicate key") ||
      m.includes("oab_normalized") ||
      m.includes("unique")
    ) {
      return {
        ok: false,
        error:
          "Esta OAB já está vinculada a outra conta. Se for sua, faça login ou recupere a senha.",
        errorField: "oab",
        values,
      }
    }
    console.log(
      "[v0] signup: insert lawyer_profiles falhou:",
      profileErr.message,
    )
    return {
      ok: false,
      error: "Não foi possível concluir o cadastro. Tente novamente.",
      values,
    }
  }

  // ----------------------------------------------------------------
  // 6. Gera token próprio em public.email_confirmations.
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
  // 7. Envia o e-mail pelo Resend. Único transport de e-mail do app.
  // ----------------------------------------------------------------
  try {
    await sendConfirmationEmail({
      to: email,
      name,
      confirmationUrl,
    })
  } catch (sendErr) {
    const detail =
      sendErr instanceof Error ? sendErr.message : String(sendErr)
    console.log("[v0] resend send failed:", detail)
    return {
      ok: false,
      error: friendlyResendError(detail),
      values,
    }
  }

  redirect("/signup/success")
}
