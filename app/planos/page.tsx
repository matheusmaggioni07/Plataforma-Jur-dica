import Link from "next/link"
import type { Metadata } from "next"
import { ArrowLeft } from "lucide-react"
import { PlansGrid } from "@/components/planos/plans-grid"
import { ComparisonTable } from "@/components/planos/comparison-table"
import { PlanosFaq } from "@/components/planos/planos-faq"

export const metadata: Metadata = {
  title: "Planos · Specter",
  description:
    "Quatro terminais calibrados para advogado solo, banca em crescimento e departamentos jurídicos. Preços transparentes, sem letra miúda.",
}

export default function PlanosPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header simples — coerente com a landing pública */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-background/80 px-6 backdrop-blur-xl lg:px-10">
        <Link
          href="/"
          className="font-serif text-xl tracking-tight text-foreground"
        >
          Specter
        </Link>
        <nav className="flex items-center gap-6">
          <Link
            href="/dashboard"
            className="hidden items-center gap-2 text-xs uppercase tracking-[0.22em] text-muted-foreground transition-colors hover:text-foreground sm:inline-flex"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Voltar ao terminal
          </Link>
          <Link
            href="/auth/login"
            className="text-xs uppercase tracking-[0.22em] text-muted-foreground transition-colors hover:text-foreground"
          >
            Entrar
          </Link>
          <Link
            href="/auth/sign-up"
            className="inline-flex h-9 items-center rounded-full bg-foreground px-4 text-[11px] font-medium uppercase tracking-[0.22em] text-background transition-colors hover:bg-foreground/90"
          >
            Solicitar demonstração
          </Link>
        </nav>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-col gap-24 px-6 py-16 lg:px-10 lg:py-24">
        {/* Hero */}
        <section className="flex flex-col items-center gap-6 text-center">
          <span className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
            Planos · Specter
          </span>
          <h1 className="text-balance font-serif text-5xl leading-[0.95] tracking-tight text-foreground md:text-6xl lg:text-7xl">
            Escolha o terminal proporcional à sua banca.
          </h1>
          <p className="mx-auto max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground md:text-lg">
            Quatro tiers calibrados pelo que você realmente vai operar — não pelo
            que parece bonito numa apresentação. Comece pequeno, escale com a
            demanda. Cancele quando quiser.
          </p>
        </section>

        {/* Grid de planos */}
        <PlansGrid />

        {/* Tabela comparativa */}
        <ComparisonTable />

        {/* FAQ */}
        <PlanosFaq />

        {/* CTA final */}
        <section className="flex flex-col items-center gap-6 rounded-3xl border border-border bg-card px-6 py-16 text-center md:px-12">
          <span className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
            Ainda em dúvida
          </span>
          <h2 className="text-balance font-serif text-3xl leading-tight tracking-tight text-foreground md:text-5xl">
            Agende 30 minutos com nosso time.
          </h2>
          <p className="max-w-xl text-pretty text-sm leading-relaxed text-muted-foreground md:text-base">
            Mostramos a plataforma rodando com um caso real seu, dimensionamos o
            plano certo e te liberamos 7 dias do Profissional sem cartão.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              href="/auth/sign-up"
              className="inline-flex h-12 items-center justify-center rounded-full bg-foreground px-6 text-xs font-medium uppercase tracking-[0.22em] text-background transition-colors hover:bg-foreground/90"
            >
              Começar 7 dias grátis
            </Link>
            <Link
              href="/contato"
              className="inline-flex h-12 items-center justify-center rounded-full border border-border bg-card px-6 text-xs font-medium uppercase tracking-[0.22em] text-foreground transition-colors hover:bg-muted"
            >
              Solicitar demonstração
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-4 px-6 py-8 text-[10px] uppercase tracking-[0.22em] text-muted-foreground sm:flex-row lg:px-10">
          <span>© 2026 Specter · Todos os direitos reservados</span>
          <div className="flex items-center gap-6">
            <Link href="/termos" className="transition-colors hover:text-foreground">
              Termos
            </Link>
            <Link href="/privacidade" className="transition-colors hover:text-foreground">
              Privacidade
            </Link>
            <Link href="/contato" className="transition-colors hover:text-foreground">
              Contato
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
