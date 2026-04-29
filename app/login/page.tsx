import Link from "next/link"
import { LoginForm } from "./login-form"

export const metadata = {
  title: "Entrar — Specter",
  description: "Acesso à plataforma Specter.",
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>
}) {
  const params = await searchParams
  const from = params?.from ?? "/dashboard"

  return (
    <main className="relative min-h-svh w-full overflow-hidden bg-background text-foreground">
      {/* Background grid + glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.05]"
        style={{
          backgroundImage:
            "linear-gradient(oklch(0.18 0.005 80) 1px, transparent 1px), linear-gradient(90deg, oklch(0.18 0.005 80) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          maskImage:
            "radial-gradient(ellipse 80% 60% at 50% 40%, black 30%, transparent 80%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 80% 60% at 50% 40%, black 30%, transparent 80%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,oklch(0.62_0.11_70_/_0.10)_0%,transparent_70%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute right-1/4 top-1/3 h-[400px] w-[400px] rounded-full bg-[radial-gradient(circle,oklch(0.78_0.13_85_/_0.10)_0%,transparent_70%)]"
      />
      <div className="grain" />

      <div className="relative z-10 flex min-h-svh flex-col">
        {/* Top bar */}
        <header className="flex items-center justify-between px-6 py-6 lg:px-10">
          <Link href="/" className="group flex items-center gap-2.5" aria-label="Specter — início">
            <span className="font-serif text-[22px] leading-none tracking-[-0.01em] text-foreground">
              Specter
            </span>
          </Link>
          <Link
            href="/"
            className="text-xs uppercase tracking-[0.22em] text-muted-foreground transition-colors hover:text-foreground"
          >
            ← Voltar ao site
          </Link>
        </header>

        {/* Centered card */}
        <div className="flex flex-1 items-center justify-center px-6 pb-16 pt-4 lg:px-10">
          <div className="w-full max-w-md">
            <div className="mb-10 flex flex-col items-center text-center">
              <span className="text-[10px] uppercase tracking-[0.32em] text-muted-foreground">
                Acesso à plataforma
              </span>
              <h1 className="mt-4 font-serif text-4xl leading-tight tracking-tight md:text-5xl">
                Entre na <span className="italic text-foreground/55">Specter</span>
              </h1>
              <p className="mt-4 max-w-sm text-pretty text-sm leading-relaxed text-muted-foreground">
                Identifique-se com seu e-mail profissional para acessar a
                plataforma de inteligência jurídica mais avançada do Brasil.
              </p>
            </div>

            <div className="glass-card relative overflow-hidden rounded-2xl p-8">
              <span
                aria-hidden
                className="pointer-events-none absolute -right-24 -top-24 h-56 w-56 rounded-full bg-[radial-gradient(circle,oklch(0.78_0.13_85_/_0.18)_0%,transparent_70%)]"
              />
              <LoginForm fromPath={from} />
            </div>

            <p className="mt-6 text-center text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
              Sessão criptografada · Auditoria forense ativa
            </p>
          </div>
        </div>

        <footer className="px-6 pb-8 text-center text-[10px] uppercase tracking-[0.3em] text-muted-foreground lg:px-10">
          © 2026 Specter · LGPD compliant
        </footer>
      </div>
    </main>
  )
}
