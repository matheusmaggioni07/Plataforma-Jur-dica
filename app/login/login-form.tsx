"use client"

import { useActionState, useState } from "react"
import Link from "next/link"
import { useFormStatus } from "react-dom"
import { Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react"
import { loginAction } from "@/lib/auth-actions"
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
          Autenticando…
        </>
      ) : (
        <>
          <ShieldCheck className="h-4 w-4" />
          Entrar no Terminal
        </>
      )}
    </button>
  )
}

export function LoginForm({ fromPath = "/dashboard" }: { fromPath?: string }) {
  const [state, formAction] = useActionState(loginAction, initialAuthState)
  const [showPassword, setShowPassword] = useState(false)

  return (
    <form
      action={formAction}
      className="relative z-10 flex flex-col gap-5"
      noValidate
    >
      <input type="hidden" name="next" value={fromPath} />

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
            autoComplete="current-password"
            placeholder="••••••••••••"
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

      {/* Error */}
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
        Ainda não tem acesso?{" "}
        <Link
          href="/signup"
          className="font-medium text-foreground underline-offset-4 transition-colors hover:text-gold hover:underline"
        >
          Criar conta
        </Link>
      </p>
    </form>
  )
}
