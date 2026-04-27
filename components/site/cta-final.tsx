export function CtaFinal() {
  return (
    <section
      id="cta"
      aria-label="Solicitar acesso ao Better Call AI"
      className="relative mx-auto w-full max-w-7xl px-6 py-32 lg:px-10 lg:py-40"
    >
      <div className="relative overflow-hidden rounded-3xl border border-border/70 bg-card/40 p-10 backdrop-blur-xl md:p-20">
        {/* glow */}
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(80%_60%_at_50%_0%,oklch(0.78_0.13_85_/_0.18)_0%,transparent_60%)]"
        />
        <div
          aria-hidden
          className="absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_100%,oklch(0.55_0.22_295_/_0.18)_0%,transparent_60%)]"
        />
        <div className="grain" />

        <div className="relative z-10 flex flex-col items-center text-center">
          <span className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
            05 — Acesso restrito
          </span>
          <h2 className="mt-6 max-w-3xl font-serif text-4xl leading-[1.05] tracking-tight text-foreground text-balance md:text-6xl lg:text-7xl">
            Pare de litigar como{" "}
            <span className="italic text-muted-foreground">amador.</span>
            <br />
            <span className="gold-text italic">Entre no Terminal.</span>
          </h2>

          <p className="mt-8 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground md:text-lg">
            Better Call AI opera por convite e curadoria. Solicite acesso e
            nossa equipe entrará em contato em até 24h para uma demonstração
            privada com seu caso real.
          </p>

          <form
            action="#"
            className="mt-10 flex w-full max-w-md flex-col gap-3 sm:flex-row"
            aria-label="Formulário de solicitação de acesso"
          >
            <label htmlFor="cta-email" className="sr-only">
              Email profissional
            </label>
            <input
              id="cta-email"
              name="email"
              type="email"
              required
              placeholder="seu@escritorio.adv.br"
              className="h-12 flex-1 rounded-full border border-border/80 bg-background/60 px-5 text-sm text-foreground placeholder:text-muted-foreground/70 backdrop-blur transition-colors focus:border-gold/60 focus:outline-none focus:ring-2 focus:ring-gold/20"
            />
            <button
              type="submit"
              className="gold-button group inline-flex h-12 items-center justify-center gap-2 rounded-full px-7 text-sm font-semibold tracking-wide text-background transition-all hover:-translate-y-0.5"
            >
              Entrar no Terminal
              <svg
                viewBox="0 0 16 16"
                className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden
              >
                <path
                  d="M3 8h10m-3.5-3.5L13 8l-3.5 3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </form>

          <p className="mt-5 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Acesso por convite · Confidencialidade NDA · OAB-grade security
          </p>
        </div>
      </div>
    </section>
  )
}
