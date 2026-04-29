import Link from "next/link"
import { SignupForm } from "./signup-form"

export const metadata = {
  title: "Criar conta — Specter",
  description: "Solicite seu acesso à plataforma Specter.",
}

export default function SignupPage() {
  return (
    <main className="relative min-h-svh w-full overflow-hidden bg-background text-foreground">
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
        className="pointer-events-none absolute left-1/3 top-1/3 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,oklch(0.62_0.11_70_/_0.10)_0%,transparent_70%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/3 top-1/3 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,oklch(0.62_0.25_295_/_0.18)_0%,transparent_70%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute right-1/3 top-2/3 h-[400px] w-[400px] rounded-full bg-[radial-gradient(circle,oklch(0.78_0.13_85_/_0.10)_0%,transparent_70%)]"
      />
      <div className="grain" />

      <div className="relative z-10 flex min-h-svh flex-col">
        <header className="flex items-center justify-between px-6 py-6 lg:px-10">
          <Link href="/" className="group" aria-label="Specter — início">
            <span className="font-serif text-[22px] leading-none tracking-[-0.01em] text-foreground">
              Specter
            </span>
          </Link>
          <Link
            href="/login"
            className="text-xs uppercase tracking-[0.22em] text-muted-foreground transition-colors hover:text-foreground"
          >
            Já tenho conta →
          </Link>
        </header>

        <div className="flex flex-1 items-center justify-center px-6 pb-16 pt-4 lg:px-10">
          <div className="w-full max-w-md">
            <div className="mb-10 flex flex-col items-center text-center">
              <span className="text-[10px] uppercase tracking-[0.32em] text-muted-foreground">
                Cadastro institucional
              </span>
              <h1 className="mt-4 font-serif text-4xl leading-tight tracking-tight md:text-5xl">
                Crie sua{" "}
                <span className="italic text-foreground/55">conta Specter</span>
              </h1>
              <p className="mt-4 max-w-sm text-pretty text-sm leading-relaxed text-muted-foreground">
                Solicite acesso à plataforma de IA construída para os
                escritórios de advocacia mais exigentes do Brasil.
                OAB é opcional nesta fase.
              </p>
            </div>

            <div className="glass-card relative overflow-hidden rounded-2xl p-8">
              <span
                aria-hidden
                className="pointer-events-none absolute -right-24 -top-24 h-56 w-56 rounded-full bg-[radial-gradient(circle,oklch(0.78_0.13_85_/_0.18)_0%,transparent_70%)]"
              />
              <SignupForm />
            </div>

            <p className="mt-6 text-center text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
              Sessão criptografada · LGPD compliant
            </p>
          </div>
        </div>

        <footer className="px-6 pb-8 text-center text-[10px] uppercase tracking-[0.3em] text-muted-foreground lg:px-10">
          © 2026 Specter · OAB-grade security
        </footer>
      </div>
    </main>
  )
}
