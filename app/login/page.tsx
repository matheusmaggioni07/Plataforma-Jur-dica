import Link from "next/link"
import { LoginForm } from "./login-form"

export const metadata = {
  title: "Entrar — Specter",
  description: "Acesso à plataforma Specter.",
}

/**
 * Página de login na estética editorial cream da Specter.
 * Layout dividido em duas colunas:
 *   - Esquerda (formulário): cream, formulário compacto, headline serif.
 *   - Direita (testemunho): banda escura com citação institucional.
 *     Some em mobile.
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; confirmed?: string }>
}) {
  const params = await searchParams
  const from = params?.from ?? "/dashboard"
  const justConfirmed = params?.confirmed === "1"

  return (
    <main className="relative grid min-h-svh w-full grid-cols-1 bg-background text-foreground lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)]">
      {/* ── Coluna esquerda: formulário ───────────────────────────── */}
      <section className="relative flex min-h-svh flex-col px-6 py-7 sm:px-10 lg:px-14 xl:px-20">
        {/* Top bar */}
        <header className="flex items-center justify-between">
          <Link
            href="/"
            aria-label="Specter — início"
            className="font-serif text-[22px] leading-none tracking-[-0.01em] text-foreground"
          >
            Specter
          </Link>
          <Link
            href="/"
            className="text-[12px] tracking-[0.005em] text-muted-foreground transition-colors hover:text-foreground"
          >
            ← Voltar ao site
          </Link>
        </header>

        {/* Centro */}
        <div className="flex flex-1 items-center">
          <div className="w-full max-w-[440px]">
            <span className="text-[10.5px] uppercase tracking-[0.28em] text-muted-foreground">
              Acesso à plataforma
            </span>
            <h1 className="mt-5 font-serif text-[44px] leading-[1.04] tracking-[-0.02em] text-foreground sm:text-[52px]">
              Entrar.
            </h1>
            <p className="mt-4 max-w-[44ch] text-pretty text-[15px] leading-[1.6] text-muted-foreground">
              Acesse com seu e-mail profissional.
            </p>

            {justConfirmed && (
              <div
                role="status"
                className="mt-8 rounded-md border border-foreground/15 bg-foreground/[0.04] px-4 py-3 text-[13px] leading-[1.55] text-foreground"
              >
                <span className="text-[10.5px] uppercase tracking-[0.24em] text-muted-foreground">
                  E-mail confirmado
                </span>
                <p className="mt-1.5 text-[13.5px] text-foreground">
                  Sua conta está ativa. Entre com e-mail e senha para acessar o
                  Terminal.
                </p>
              </div>
            )}

            <div className="mt-10">
              <LoginForm fromPath={from} />
            </div>

            <p className="mt-10 text-[11px] uppercase tracking-[0.24em] text-muted-foreground/85">
              Sessão criptografada · Auditoria forense ativa
            </p>
          </div>
        </div>

        {/* Footer */}
        <footer className="text-[10.5px] uppercase tracking-[0.28em] text-muted-foreground">
          © 2026 Specter · LGPD
        </footer>
      </section>

      {/* ── Coluna direita: citação editorial em banda escura ─────── */}
      <aside
        aria-hidden
        className="relative hidden overflow-hidden bg-foreground text-background lg:block"
      >
        {/* Vinheta sutil de profundidade */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at 60% 30%, oklch(0.28 0.012 80 / 0.6) 0%, transparent 60%), radial-gradient(ellipse at 30% 90%, oklch(0.22 0.008 70 / 0.5) 0%, transparent 60%)",
          }}
        />
        {/* Grid sutil */}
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
            Manifesto Specter
          </span>

          <blockquote className="max-w-[28ch]">
            <p className="font-serif text-[40px] italic leading-[1.06] tracking-[-0.02em] text-background xl:text-[52px]">
              A prática leva à perfeição.
            </p>
          </blockquote>

          <div className="flex items-baseline gap-8 text-[10.5px] uppercase tracking-[0.28em] text-background/45">
            <span>São Paulo</span>
            <span>Brasília</span>
            <span>Rio de Janeiro</span>
            <span>Lisboa</span>
            <span>Miami</span>
          </div>
        </div>
      </aside>
    </main>
  )
}
