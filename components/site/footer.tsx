const groups = [
  {
    title: "Plataforma",
    links: ["The Closer", "Mente do Julgador", "Cálculo Letal", "Scanner", "Dossiê Total", "Architect"],
  },
  {
    title: "Banca",
    links: ["Manifesto", "Segurança", "Casos de uso", "Imprensa", "Carreiras"],
  },
  {
    title: "Legal",
    links: ["Termos", "Privacidade", "Conformidade LGPD", "Ética e OAB"],
  },
]

export function SiteFooter() {
  return (
    <footer
      id="contato"
      className="relative border-t border-border/60 bg-background"
      aria-label="Rodapé"
    >
      <div className="mx-auto w-full max-w-7xl px-6 py-20 lg:px-10">
        <div className="grid gap-14 md:grid-cols-12">
          {/* Brand */}
          <div className="md:col-span-5">
            <a href="#" className="flex items-center gap-2.5">
              <span className="relative flex h-7 w-7 items-center justify-center rounded-full border border-gold/40 bg-gold/5">
                <span className="h-1.5 w-1.5 rounded-full bg-gold shadow-[0_0_10px_2px_oklch(0.78_0.13_85_/_0.6)]" />
              </span>
              <span className="font-serif text-lg tracking-tight text-foreground">
                Better Call <span className="italic text-gold">AI</span>
              </span>
            </a>
            <p className="mt-6 max-w-sm text-pretty text-sm leading-relaxed text-muted-foreground">
              Inteligência jurídica para quem joga para ganhar. Construído na
              América Latina, para a advocacia que define o ritmo do mercado.
            </p>

            <div className="mt-8 flex items-center gap-3">
              {["X", "in", "@"].map((s) => (
                <a
                  key={s}
                  href="#"
                  aria-label={`Better Call AI no ${s}`}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-border/70 text-xs text-muted-foreground transition-colors hover:border-gold/40 hover:text-foreground"
                >
                  {s}
                </a>
              ))}
            </div>
          </div>

          {/* Link groups */}
          <div className="grid gap-10 md:col-span-7 md:grid-cols-3">
            {groups.map((g) => (
              <div key={g.title} className="flex flex-col gap-4">
                <h3 className="text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
                  {g.title}
                </h3>
                <ul className="flex flex-col gap-2.5">
                  {g.links.map((l) => (
                    <li key={l}>
                      <a
                        href="#"
                        className="text-sm text-foreground/80 transition-colors hover:text-foreground"
                      >
                        {l}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="hairline mt-16" />

        <div className="mt-8 flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} Better Call AI. Todos os direitos reservados.
          </p>
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
            Forjado em silêncio · Operado em silêncio
          </p>
        </div>
      </div>

      {/* giant signature */}
      <div className="relative mx-auto mt-8 w-full max-w-7xl overflow-hidden px-6 pb-10 lg:px-10">
        <p
          aria-hidden
          className="select-none bg-[linear-gradient(180deg,oklch(0.18_0_0)_0%,oklch(0.06_0_0)_100%)] bg-clip-text text-center font-serif text-[18vw] leading-[0.9] tracking-tighter text-transparent"
        >
          Better Call AI
        </p>
      </div>
    </footer>
  )
}
