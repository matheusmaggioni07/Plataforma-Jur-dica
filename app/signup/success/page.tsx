import Link from "next/link"
import { MailCheck } from "lucide-react"

export const metadata = {
  title: "Confirme seu e-mail — Specter",
}

export default function SignupSuccessPage() {
  return (
    <main className="relative flex min-h-svh items-center justify-center bg-background px-6 text-foreground">
      <div className="grain pointer-events-none absolute inset-0" />
      <div className="relative z-10 flex w-full max-w-md flex-col items-center text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full border border-gold/40 bg-gold/10 text-gold">
          <MailCheck className="h-5 w-5" />
        </span>
        <h1 className="mt-6 font-serif text-3xl tracking-tight">
          Conta criada com <span className="gold-text italic">sucesso</span>
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Enviamos um link de confirmação para o seu e-mail. Clique no link para
          ativar sua conta e entrar na plataforma Specter.
        </p>
        <div className="mt-8 flex items-center gap-3">
          <Link
            href="/login"
            className="gold-button inline-flex h-10 items-center rounded-md px-5 text-xs font-medium uppercase tracking-[0.22em] text-black"
          >
            Ir para o login
          </Link>
          <Link
            href="/"
            className="text-xs uppercase tracking-[0.22em] text-muted-foreground transition-colors hover:text-foreground"
          >
            Voltar ao site
          </Link>
        </div>
      </div>
    </main>
  )
}
