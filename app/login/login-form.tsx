"use client"

import { useActionState, useState } from "react"
import Link from "next/link"
import { useFormStatus } from "react-dom"
import { Eye, EyeOff, Loader2 } from "lucide-react"
import { loginAction } from "@/lib/auth-actions"
import { initialAuthState } from "@/lib/auth-types"

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      className="dark-button mt-2 inline-flex h-12 items-center justify-center gap-2 rounded-md text-[13.5px] font-medium tracking-[0.005em] disabled:cursor-not-allowed disabled:opacity-70"
    >
      {pending ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          Autenticando…
        </>
      ) : (
        <>Entrar na Specter</>
      )}
    </button>
  )
}

export function LoginForm({ fromPath = "/dashboard" }: { fromPath?: string }) {
  const [state, formAction] = useActionState(loginAction, initialAuthState)
  const [showPassword, setShowPassword] = useState(false)

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="next" value={fromPath} />

      {/* E-mail */}
      <div className="flex flex-col gap-2">
        <label
          htmlFor="email"
          className="text-[10.5px] uppercase tracking-[0.24em] text-muted-foreground"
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
          className="h-12 rounded-md border border-border bg-card px-4 text-[14px] text-foreground placeholder:text-muted-foreground/55 outline-none transition-all focus:border-foreground/40 focus:ring-2 focus:ring-foreground/10"
          required
        />
      </div>

      {/* Senha */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <label
            htmlFor="password"
            className="text-[10.5px] uppercase tracking-[0.24em] text-muted-foreground"
          >
            Senha
          </label>
          <Link
            href="#"
            className="text-[10.5px] uppercase tracking-[0.24em] text-muted-foreground transition-colors hover:text-foreground"
          >
            Esqueci
          </Link>
        </div>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="••••••••••••"
            className="h-12 w-full rounded-md border border-border bg-card px-4 pr-12 text-[14px] text-foreground placeholder:text-muted-foreground/55 outline-none transition-all focus:border-foreground/40 focus:ring-2 focus:ring-foreground/10"
            required
            minLength={6}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute inset-y-0 right-0 z-20 flex items-center justify-center px-3 text-muted-foreground transition-colors hover:text-foreground focus:text-foreground focus:outline-none"
            aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
            aria-pressed={showPassword}
          >
            {showPassword ? (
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
          className="rounded-md border border-destructive/35 bg-destructive/[0.06] px-3.5 py-2.5 text-[12.5px] leading-snug text-destructive"
        >
          {state.error}
        </div>
      )}

      <SubmitButton />

      <p className="mt-1 text-[12.5px] text-muted-foreground">
        Ainda não tem acesso?{" "}
        <Link
          href="/signup"
          className="font-medium text-foreground underline-offset-4 transition-colors hover:underline"
        >
          Solicitar demonstração
        </Link>
      </p>
    </form>
  )
}
