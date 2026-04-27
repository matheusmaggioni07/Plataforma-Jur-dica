const quotes = [
  {
    quote:
      "Em duas semanas o Better Call AI me devolveu cento e quarenta horas. Cento e quarenta. Eu nunca mais perdi um prazo, nunca mais errei um cálculo. Virou meu segundo cérebro.",
    author: "Dra. Helena Vidal",
    role: "Sócia · Vidal & Associados",
  },
  {
    quote:
      "A análise do magistrado mudou a forma como eu entro em audiência. É como jogar xadrez sabendo o próximo lance do adversário.",
    author: "Dr. Rafael Brunelli",
    role: "Criminalista · Brunelli Law",
  },
  {
    quote:
      "Substituiu três paralegais e dobrou minha taxa de êxito em recursos. Não é hype. É vantagem competitiva pura.",
    author: "Dra. Mariana Reis",
    role: "Tributarista · Reis · Pereira · Costa",
  },
]

export function Testimonials() {
  return (
    <section
      aria-label="Depoimentos"
      className="relative mx-auto w-full max-w-7xl px-6 py-24 lg:px-10 lg:py-32"
    >
      <div className="mb-16 flex flex-col gap-4">
        <span className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
          04 — Veredito do mercado
        </span>
        <h2 className="max-w-3xl font-serif text-4xl leading-tight tracking-tight text-foreground text-balance md:text-5xl">
          A elite da advocacia brasileira{" "}
          <span className="italic text-muted-foreground">já está dentro.</span>
        </h2>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        {quotes.map((q) => (
          <figure
            key={q.author}
            className="glass-card flex h-full flex-col justify-between gap-8 rounded-2xl p-7"
          >
            <svg
              aria-hidden
              viewBox="0 0 28 24"
              className="h-7 w-7 text-gold/60"
              fill="currentColor"
            >
              <path d="M0 13.4C0 6.6 4.4 1.6 11 0l1.4 3.2C8.4 4.6 6 7.4 6 10.6h5.2v13.4H0V13.4zm15.6 0c0-6.8 4.4-11.8 11-13.4L28 3.2c-4 1.4-6.4 4.2-6.4 7.4h5.2V24H15.6V13.4z" />
            </svg>
            <blockquote className="text-pretty text-base leading-relaxed text-foreground/90">
              &ldquo;{q.quote}&rdquo;
            </blockquote>
            <figcaption className="flex flex-col gap-1 border-t border-border/60 pt-5">
              <span className="font-serif text-base tracking-tight text-foreground">
                {q.author}
              </span>
              <span className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                {q.role}
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  )
}
