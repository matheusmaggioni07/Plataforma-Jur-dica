"use client"

import { useActionState, useState } from "react"
import Link from "next/link"
import { useFormStatus } from "react-dom"
import { Eye, EyeOff, Loader2, Sparkles } from "lucide-react"
import { signupAction } from "@/lib/auth-actions"
import { initialAuthState } from "@/lib/auth-types"

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      className="gold-button mt-2 inline-flex h-12 items-center justify-center gap-2 rounded-lg text-sm font-medium tracking-wide text-black disabled:opacity-70"
    >
      {pending ? (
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
  )
}

export function SignupForm() {
  const [state, formAction] = useActionState(signupAction, initialAuthState)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")

  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword
  const passwordsMismatch =
    confirmPassword.length > 0 && password !== confirmPassword

  return (
    <form
      action={formAction}
      className="relative z-10 flex flex-col gap-5"
      noValidate
    >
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
          defaultValue={state?.values?.name ?? ""}
          className="h-12 rounded-lg border border-border/80 bg-background/60 px-4 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-all focus:border-gold/50 focus:ring-2 focus:ring-gold/20"
          required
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
          defaultValue={state?.values?.email ?? ""}
          className="h-12 rounded-lg border border-border/80 bg-background/60 px-4 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-all focus:border-gold/50 focus:ring-2 focus:ring-gold/20"
          required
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
          defaultValue={state?.values?.oab ?? ""}
          className="h-12 rounded-lg border border-border/80 bg-background/60 px-4 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-all focus:border-gold/50 focus:ring-2 focus:ring-gold/20"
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
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute inset-y-0 right-0 z-20 flex items-center justify-center px-3 text-muted-foreground transition-colors hover:text-foreground focus:text-foreground focus:outline-none"
            aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
            aria-pressed={showPassword}
            tabIndex={0}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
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
                (passwordsMatch ? "text-emerald-400/80" : "text-destructive/80")
              }
            >
              {passwordsMatch ? "Coincide" : "Não coincide"}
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
            className={
              "h-12 w-full rounded-lg border bg-background/60 px-4 pr-12 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-all focus:ring-2 " +
              (passwordsMismatch
                ? "border-destructive/60 focus:border-destructive focus:ring-destructive/20"
                : "border-border/80 focus:border-gold/50 focus:ring-gold/20")
            }
            required
            minLength={6}
          />
          <button
            type="button"
            onClick={() => setShowConfirm((v) => !v)}
            className="absolute inset-y-0 right-0 z-20 flex items-center justify-center px-3 text-muted-foreground transition-colors hover:text-foreground focus:text-foreground focus:outline-none"
            aria-label={showConfirm ? "Ocultar confirmação" : "Mostrar confirmação"}
            aria-pressed={showConfirm}
            tabIndex={0}
          >
            {showConfirm ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Erro vindo da server action */}
      {state?.error && (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive-foreground"
        >
          {state.error}
        </div>
      )}

      <SubmitButton />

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
