export function Manifesto() {
  return (
    <section
      id="manifesto"
      className="relative scroll-mt-24 overflow-hidden px-6 py-40"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-25 blur-[120px]"
        style={{
          background:
            "radial-gradient(circle, oklch(0.78 0.13 85 / 0.4) 0%, transparent 60%)",
        }}
      />

      <figure className="mx-auto max-w-4xl text-center">
        <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-gold">
          Manifesto
        </span>
        <blockquote className="mt-6">
          <p className="text-balance font-serif text-3xl leading-[1.15] tracking-tight text-foreground sm:text-4xl md:text-5xl lg:text-[56px]">
            <span className="italic text-muted-foreground">
              {"\u201C"}A advocacia não premia quem sabe o direito.
            </span>{" "}
            <span className="text-foreground">
              Premia quem chega antes, mira melhor
            </span>{" "}
            <span className="gold-text">e não erra o gatilho.{"\u201D"}</span>
          </p>
        </blockquote>
        <figcaption className="mt-10 flex items-center justify-center gap-3">
          <span className="h-px w-10 bg-border" />
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            Better Call AI — Doutrina Interna
          </span>
          <span className="h-px w-10 bg-border" />
        </figcaption>
      </figure>
    </section>
  )
}
