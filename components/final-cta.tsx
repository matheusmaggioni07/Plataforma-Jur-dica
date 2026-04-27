import { ArrowRight } from "lucide-react"

export function FinalCta() {
  return (
    <section
      id="acesso"
      className="relative scroll-mt-24 overflow-hidden px-6 py-32"
    >
      <div className="mx-auto max-w-5xl">
        <div className="relative overflow-hidden rounded-3xl border border-border/70 bg-card/60 p-10 backdrop-blur-xl sm:p-16">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-32 left-1/2 h-[400px] w-[600px] -translate-x-1/2 rounded-full opacity-30 blur-[100px]"
            style={{
              background:
                "radial-gradient(circle, oklch(0.78 0.13 85 / 0.5) 0%, transparent 60%)",
            }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-40 right-0 h-[300px] w-[400px] rounded-full opacity-25 blur-[100px]"
            style={{
              background:
                "radial-gradient(circle, oklch(0.55 0.22 295 / 0.6) 0%, transparent 60%)",
            }}
          />

          <div className="relative z-10 flex flex-col items-start gap-10 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-xl">
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-gold">
                Acesso por convite
              </span>
              <h2 className="mt-4 text-balance font-serif text-4xl leading-[1.05] tracking-tight text-foreground sm:text-5xl">
                A próxima vitória{" "}
                <span className="italic text-muted-foreground">começa</span>{" "}
                <span className="gold-text">no terminal.</span>
              </h2>
              <p className="mt-5 text-pretty text-sm leading-relaxed text-muted-foreground">
                Vagas limitadas para escritórios e advogados autônomos.
                Onboarding personalizado, migração de acervo e treinamento da
                IA com o seu estilo de atuação.
              </p>
            </div>

            <form className="flex w-full max-w-md flex-col gap-3">
              <label
                htmlFor="email"
                className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground"
              >
                Email profissional
              </label>
              <div className="flex items-center gap-2 rounded-md border border-border bg-background/80 p-1.5 backdrop-blur-md focus-within:border-foreground/40">
                <input
                  id="email"
                  type="email"
                  required
                  placeholder="advogado@escritorio.adv.br"
                  className="flex-1 bg-transparent px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none"
                />
                <button
                  type="submit"
                  className="gold-button group inline-flex h-10 items-center gap-2 rounded-sm px-4 text-[13px] font-medium tracking-wide text-black"
                >
                  Solicitar
                  <ArrowRight
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                    strokeWidth={2}
                  />
                </button>
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground/70">
                Ao solicitar, você concorda com os Termos de Uso e a Política
                de Privacidade. Acesso sujeito a verificação de OAB.
              </p>
            </form>
          </div>
        </div>
      </div>
    </section>
  )
}
