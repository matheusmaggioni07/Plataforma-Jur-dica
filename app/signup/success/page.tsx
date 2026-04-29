import Link from "next/link"
import { MailCheck } from "lucide-react"

export const metadata = {
  title: "Confirme seu e-mail — Specter",
}

/**
 * Página de sucesso pós-cadastro, na estética editorial cream Specter.
 * Mensagem centrada com selo discreto e duas opções de continuação.
 */
export default function SignupSuccessPage() {
  return (
    <main className="relative flex min-h-svh items-center justify-center bg-background px-6 text-foreground">
      <div className="relative z-10 flex w-full max-w-[520px] flex-col items-center text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full border border-border bg-card text-foreground">
          <MailCheck className="h-5 w-5" aria-hidden="true" />
        </span>

        <span className="mt-8 text-[10.5px] uppercase tracking-[0.28em] text-muted-foreground">
          Tudo certo
        </span>

        <h1 className="mt-3 font-serif text-[40px] leading-[1.05] tracking-[-0.02em] text-foreground sm:text-[48px]">
          Sua solicitação foi recebida.
        </h1>

        <p className="mt-5 max-w-[44ch] text-pretty text-[15px] leading-[1.6] text-muted-foreground">
          Enviamos um link de confirmação para o seu e-mail. Após confirmar,
          você poderá acessar a plataforma. Nossa equipe pode entrar em
          contato para qualificar seu escritório.
        </p>

        <div className="mt-10 flex items-center gap-5">
          <Link
            href="/login"
            className="dark-button inline-flex h-11 items-center rounded-md px-5 text-[12.5px] font-medium tracking-[0.005em]"
          >
            Ir para o login
          </Link>
          <Link
            href="/"
            className="text-[12.5px] tracking-[0.005em] text-muted-foreground transition-colors hover:text-foreground"
          >
            Voltar ao site
          </Link>
        </div>

        <p className="mt-12 text-[10.5px] uppercase tracking-[0.28em] text-muted-foreground/80">
          © 2026 Specter · LGPD
        </p>
      </div>
    </main>
  )
}
