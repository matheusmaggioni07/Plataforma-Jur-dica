"use client"

import { useState, useTransition } from "react"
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
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      try {
        const supabase = createClient()
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo:
              process.env.NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL ??
              `${window.location.origin}/auth/callback?next=/dashboard`,
            data: {
              full_name: name.trim() || null,
              oab: oab.trim() || null,
            },
          },
        })
        if (error) {
          if (error.message.toLowerCase().includes("registered")) {
            setError("Este e-mail já está cadastrado. Faça login.")
          } else if (error.message.toLowerCase().includes("password")) {
            setError("Senha inválida. Use ao menos 6 caracteres.")
          } else {
            setError(error.message)
          }
          return
        }
        router.push("/signup/success")
      } catch {
        setError("Falha de conexão. Tente novamente.")
      }
    })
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
          disabled={isPending}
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
          disabled={isPending}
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
          disabled={isPending}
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
            disabled={isPending}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
            aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
            tabIndex={-1}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" />
            ) : (
              <Eye className="h-4 w-4" />
            )}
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
        disabled={isPending}
        className="gold-button mt-2 inline-flex h-12 items-center justify-center gap-2 rounded-lg text-sm font-medium tracking-wide text-black disabled:opacity-70"
      >
        {isPending ? (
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
