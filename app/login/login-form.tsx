"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react"
import { createClient } from "@/lib/supabase/client"

export function LoginForm({ fromPath = "/dashboard" }: { fromPath?: string }) {
  const router = useRouter()

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)

    const trimmedEmail = email.trim().toLowerCase()
    if (!trimmedEmail || !password) {
      setError("Preencha e-mail e senha.")
      return
    }

    setIsLoading(true)
    try {
      const supabase = createClient()
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      })

      if (authError) {
        const msg = authError.message.toLowerCase()
        if (msg.includes("invalid")) {
          setError("E-mail ou senha incorretos.")
        } else if (msg.includes("confirm") || msg.includes("not confirmed")) {
          setError("Confirme seu e-mail antes de entrar no Terminal.")
        } else if (msg.includes("rate")) {
          setError("Muitas tentativas. Aguarde alguns segundos.")
        } else {
          setError(authError.message)
        }
        setIsLoading(false)
        return
      }

      router.replace(fromPath)
      router.refresh()
    } catch (err) {
      console.log("[v0] login error:", err)
      setError("Falha de conexão. Tente novamente.")
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="relative z-10 flex flex-col gap-5">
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

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive-foreground"
        >
          {error}
        </div>
      )}

      {/* Submit */}
      <button
        type="submit"
        disabled={isLoading}
        className="gold-button mt-2 inline-flex h-12 items-center justify-center gap-2 rounded-lg text-sm font-medium tracking-wide text-black disabled:opacity-70"
      >
        {isLoading ? (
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
