import Link from "next/link"
import { SignupForm } from "./signup-form"

export const metadata = {
  title: "Solicitar demonstração — Specter",
  description: "Solicite seu acesso à plataforma Specter.",
}

/**
 * Página de solicitação de demonstração na estética editorial cream Specter.
 * Mesmo split editorial da /login: formulário à esquerda, manifesto à direita.
 */
export default function SignupPage() {
  return (
    <main className="relative grid min-h-svh w-full grid-cols-1 bg-background text-foreground lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)]">
      {/* ── Coluna esquerda: formulário ───────────────────────────── */}
      <section className="relative flex min-h-svh flex-col px-6 py-7 sm:px-10 lg:px-14 xl:px-20">
        <header className="flex items-center justify-between">
          <Link
            href="/"
            aria-label="Specter — início"
            className="font-serif text-[22px] leading-none tracking-[-0.01em] text-foreground"
          >
            Specter
          </Link>
          <Link
            href="/login"
            className="text-[12px] tracking-[0.005em] text-muted-foreground transition-colors hover:text-foreground"
          >
            Já tenho conta →
          </Link>
        </header>

        <div className="flex flex-1 items-center py-12">
          <div className="w-full max-w-[460px]">
            <span className="text-[10.5px] uppercase tracking-[0.28em] text-muted-foreground">
              Solicitar demonstração
            </span>
            <h1 className="mt-5 font-serif text-[44px] leading-[1.04] tracking-[-0.02em] text-foreground sm:text-[52px]">
              Reivindicar acesso.
            </h1>
            <p className="mt-4 max-w-[44ch] text-pretty text-[15px] leading-[1.6] text-muted-foreground">
              Apresentamos a Specter exclusivamente a escritórios e
              departamentos jurídicos qualificados. Preencha os dados
              abaixo e nossa equipe entrará em contato.
            </p>

            <div className="mt-10">
              <SignupForm />
            </div>

            <p className="mt-10 text-[11px] uppercase tracking-[0.24em] text-muted-foreground/85">
              Sessão criptografada · LGPD compliant
            </p>
          </div>
        </div>

        <footer className="text-[10.5px] uppercase tracking-[0.28em] text-muted-foreground">
          © 2026 Specter · OAB-grade security
        </footer>
      </section>

      {/* ── Coluna direita: manifesto editorial ───────────────────── */}
      <aside
        aria-hidden
        className="relative hidden overflow-hidden bg-foreground text-background lg:block"
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at 60% 30%, oklch(0.28 0.012 80 / 0.6) 0%, transparent 60%), radial-gradient(ellipse at 30% 90%, oklch(0.22 0.008 70 / 0.5) 0%, transparent 60%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage:
              "linear-gradient(oklch(0.95 0.005 80) 1px, transparent 1px), linear-gradient(90deg, oklch(0.95 0.005 80) 1px, transparent 1px)",
            backgroundSize: "64px 64px",
            maskImage:
              "radial-gradient(ellipse 80% 70% at 60% 40%, black 30%, transparent 80%)",
            WebkitMaskImage:
              "radial-gradient(ellipse 80% 70% at 60% 40%, black 30%, transparent 80%)",
          }}
        />

        <div className="relative z-10 flex h-full flex-col justify-between px-14 py-12 xl:px-20">
          <span className="text-[10.5px] uppercase tracking-[0.28em] text-background/55">
            Os escritórios que nos escolhem
          </span>

          <blockquote className="max-w-[28ch]">
            <p className="font-serif text-[40px] italic leading-[1.06] tracking-[-0.02em] text-background xl:text-[52px]">
              Bancas que não toleram aproximação.
            </p>
            <footer className="mt-8 text-[12.5px] tracking-[0.005em] text-background/65">
              Six módulos. Uma plataforma. Auditável em cada decisão.
            </footer>
          </blockquote>

          <div className="grid grid-cols-2 gap-y-3 text-[10.5px] uppercase tracking-[0.28em] text-background/45">
            <span>I · Ross</span>
            <span>II · Harvey</span>
            <span>III · Louis</span>
            <span>IV · Saul</span>
            <span>V · Sherlock</span>
            <span>VI · Architect</span>
          </div>
        </div>
      </aside>
    </main>
  )
}
