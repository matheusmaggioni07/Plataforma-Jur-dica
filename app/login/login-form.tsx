"use client"

import { useState, useTransition } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react"

export function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const fromPath = searchParams.get("from") || "/dashboard"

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
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ oab, password }),
        })
        if (!res.ok) {
          const data = await res.json().catch(() => ({}))
          setError(data?.error ?? "Não foi possível entrar.")
          return
        }
        router.push(fromPath)
        router.refresh()
      } catch {
        setError("Falha de conexão. Tente novamente.")
      }
    })
  }

  function fillDemo() {
    setOab("SP-123456")
    setPassword("better-call-ai")
  }

  return (
    <form onSubmit={handleSubmit} className="relative z-10 flex flex-col gap-5">
      {/* OAB */}
      <div className="flex flex-col gap-2">
        <label
          htmlFor="oab"
          className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground"
        >
          Número da OAB
        </label>
        <input
          id="oab"
          name="oab"
          type="text"
          autoComplete="username"
          placeholder="Ex.: SP-123456"
          value={oab}
          onChange={(e) => setOab(e.target.value)}
          className="h-12 rounded-lg border border-border/80 bg-background/60 px-4 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-all focus:border-gold/50 focus:ring-2 focus:ring-gold/20"
          required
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
          <button
            type="button"
            className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground transition-colors hover:text-gold"
          >
            Esqueci
          </button>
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
            disabled={isPending}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
            aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
            tabIndex={-1}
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
        disabled={isPending}
        className="gold-button mt-2 inline-flex h-12 items-center justify-center gap-2 rounded-lg text-sm font-medium tracking-wide text-black disabled:opacity-70"
      >
        {isPending ? (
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

      {/* Demo */}
      <div className="mt-2 rounded-lg border border-dashed border-border/80 bg-secondary/30 p-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-[0.22em] text-gold/80">
              Acesso de demonstração
            </span>
            <span className="mt-1 text-xs text-muted-foreground">
              OAB: <span className="text-foreground/80">SP-123456</span> · Senha:{" "}
              <span className="text-foreground/80">better-call-ai</span>
            </span>
          </div>
          <button
            type="button"
            onClick={fillDemo}
            disabled={isPending}
            className="shrink-0 rounded-md border border-border/80 bg-background/40 px-3 py-1.5 text-[10px] uppercase tracking-[0.22em] text-foreground transition-colors hover:border-gold/40"
          >
            Preencher
          </button>
        </div>
      </div>
    </form>
  )
}
