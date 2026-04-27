import Link from "next/link"
import { AlertTriangle } from "lucide-react"

export const metadata = {
  title: "Falha de autenticação — Better Call AI",
}

export default function AuthErrorPage() {
  return (
    <main className="relative flex min-h-svh items-center justify-center bg-background px-6 text-foreground">
      <div className="grain pointer-events-none absolute inset-0" />
      <div className="relative z-10 flex w-full max-w-md flex-col items-center text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full border border-destructive/40 bg-destructive/10 text-destructive-foreground">
          <AlertTriangle className="h-5 w-5" />
        </span>
        <h1 className="mt-6 font-serif text-3xl tracking-tight">
          Não foi possível autenticar
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Seu link expirou ou já foi utilizado. Tente entrar novamente — caso o
          problema persista, contate o suporte do Terminal.
        </p>
        <div className="mt-8 flex items-center gap-3">
          <Link
            href="/login"
            className="gold-button inline-flex h-10 items-center rounded-md px-5 text-xs font-medium uppercase tracking-[0.22em] text-black"
          >
            Voltar ao login
          </Link>
          <Link
            href="/"
            className="text-xs uppercase tracking-[0.22em] text-muted-foreground transition-colors hover:text-foreground"
          >
            Ir para o site
          </Link>
        </div>
      </div>
    </main>
  )
}
