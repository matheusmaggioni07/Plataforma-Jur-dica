"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, Loader2, Sparkles } from "lucide-react"
import { createClient } from "@/lib/supabase/client"

export function SignupForm() {
  const router = useRouter()

  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [oab, setOab] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)

    const trimmedEmail = email.trim().toLowerCase()
    const trimmedName = name.trim()

    if (!trimmedName || !trimmedEmail || !password || !confirmPassword) {
      setError("Preencha nome, e-mail e as duas senhas.")
      return
    }
    if (password.length < 6) {
      setError("A senha deve ter no mínimo 6 caracteres.")
      return
    }
    if (password !== confirmPassword) {
      setError("As senhas não coincidem. Verifique e tente novamente.")
      return
    }

    setIsLoading(true)
    try {
      const supabase = createClient()
      const { error: authError } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          emailRedirectTo:
            process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ??
            `${window.location.origin}/auth/callback?next=/dashboard`,
          data: {
            full_name: trimmedName,
            oab: oab.trim() || null,
          },
        },
      })

      if (authError) {
        const msg = authError.message.toLowerCase()
        if (msg.includes("registered") || msg.includes("exists")) {
          setError("Este e-mail já está cadastrado. Faça login.")
        } else if (msg.includes("password")) {
          setError("Senha inválida. Use ao menos 6 caracteres.")
        } else if (msg.includes("invalid") && msg.includes("email")) {
          setError("E-mail inválido. Verifique e tente novamente.")
        } else if (msg.includes("rate")) {
          setError("Muitas tentativas. Aguarde alguns segundos.")
        } else {
          setError(authError.message)
        }
        setIsLoading(false)
        return
      }

      router.replace("/signup/success")
    } catch (err) {
      console.log("[v0] signup error:", err)
      setError("Falha de conexão. Tente novamente.")
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="relative z-10 flex flex-col gap-5">
      {/* Nome */}
      <div className="flex flex-col gap-2">
        <label
          htmlFor="name"
          className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground"
        >
          Nome completo
        </label>
        <input
          id="name"
          name="name"
          type="text"
          autoComplete="name"
          placeholder="Saul Goodman"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="h-12 rounded-lg border border-border/80 bg-background/60 px-4 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-all focus:border-gold/50 focus:ring-2 focus:ring-gold/20"
          required
          disabled={isLoading}
        />
      </div>

      {/* Email */}
      <div className="flex flex-col gap-2">
        <label
          htmlFor="email"
          className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground"
        >
          E-mail profissional
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="advogado@escritorio.adv.br"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-12 rounded-lg border border-border/80 bg-background/60 px-4 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-all focus:border-gold/50 focus:ring-2 focus:ring-gold/20"
          required
          disabled={isLoading}
        />
      </div>

      {/* OAB opcional */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <label
            htmlFor="oab"
            className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground"
          >
            Número da OAB
          </label>
          <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground/60">
            Opcional
          </span>
        </div>
        <input
          id="oab"
          name="oab"
          type="text"
          autoComplete="off"
          placeholder="Ex.: SP-123456"
          value={oab}
          onChange={(e) => setOab(e.target.value)}
          className="h-12 rounded-lg border border-border/80 bg-background/60 px-4 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-all focus:border-gold/50 focus:ring-2 focus:ring-gold/20"
          disabled={isLoading}
        />
      </div>

      {/* Senha */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <label
            htmlFor="password"
            className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground"
          >
            Senha
          </label>
          <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground/60">
            Mín. 6 caracteres
          </span>
        </div>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="••••••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-12 w-full rounded-lg border border-border/80 bg-background/60 px-4 pr-12 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-all focus:border-gold/50 focus:ring-2 focus:ring-gold/20"
            required
            minLength={6}
            disabled={isLoading}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute inset-y-0 right-0 flex items-center justify-center px-3 text-muted-foreground transition-colors hover:text-foreground focus:text-foreground focus:outline-none"
            aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
            aria-pressed={showPassword}
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Confirmar senha */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <label
            htmlFor="confirmPassword"
            className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground"
          >
            Confirmar senha
          </label>
          {confirmPassword.length > 0 && (
            <span
              className={
                "text-[10px] uppercase tracking-[0.22em] " +
                (password === confirmPassword
                  ? "text-emerald-400/80"
                  : "text-destructive/80")
              }
            >
              {password === confirmPassword ? "Coincide" : "Não coincide"}
            </span>
          )}
        </div>
        <div className="relative">
          <input
            id="confirmPassword"
            name="confirmPassword"
            type={showConfirm ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Repita a senha"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="h-12 w-full rounded-lg border border-border/80 bg-background/60 px-4 pr-12 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-all focus:border-gold/50 focus:ring-2 focus:ring-gold/20"
            required
            minLength={6}
            disabled={isLoading}
          />
          <button
            type="button"
            onClick={() => setShowConfirm((v) => !v)}
            className="absolute inset-y-0 right-0 flex items-center justify-center px-3 text-muted-foreground transition-colors hover:text-foreground focus:text-foreground focus:outline-none"
            aria-label={showConfirm ? "Ocultar confirmação" : "Mostrar confirmação"}
            aria-pressed={showConfirm}
          >
            {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive-foreground"
        >
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={isLoading}
        className="gold-button mt-2 inline-flex h-12 items-center justify-center gap-2 rounded-lg text-sm font-medium tracking-wide text-black disabled:opacity-70"
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Criando conta…
          </>
        ) : (
          <>
            <Sparkles className="h-4 w-4" />
            Reivindicar acesso
          </>
        )}
      </button>

      <p className="text-center text-xs text-muted-foreground">
        Já tem conta?{" "}
        <Link
          href="/login"
          className="font-medium text-foreground underline-offset-4 transition-colors hover:text-gold hover:underline"
        >
          Entrar
        </Link>
      </p>

      <p className="text-center text-[10px] leading-relaxed text-muted-foreground">
        Ao criar sua conta você concorda com os Termos de Uso e a Política de
        Privacidade.
      </p>
    </form>
  )
}
