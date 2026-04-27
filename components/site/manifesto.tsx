export function Manifesto() {
  return (
    <section
      id="manifesto"
      aria-label="Manifesto Better Call AI"
      className="relative mx-auto w-full max-w-7xl px-6 py-32 lg:px-10 lg:py-40"
    >
      <div className="grid gap-16 md:grid-cols-12">
        <div className="md:col-span-4">
          <span className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
            01 — Manifesto
          </span>
          <div className="hairline mt-4" />
        </div>

        <div className="md:col-span-8">
          <h2 className="font-serif text-3xl leading-tight tracking-tight text-foreground text-balance md:text-5xl">
            A advocacia mudou.
            <br />
            <span className="italic text-muted-foreground">
              O escritório que ainda não percebeu,
            </span>{" "}
            <span className="gold-text italic">já perdeu.</span>
          </h2>

          <p className="mt-8 max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground md:text-lg">
            Better Call AI não é um assistente. É uma vantagem injusta. Uma
            camada de inteligência sobre toda a jurisprudência brasileira, o
            comportamento histórico de cada magistrado e a leitura forense
            de provas em tempo real. Construído por advogados, para advogados
            que não aceitam empate.
          </p>

          <div className="mt-12 grid gap-8 sm:grid-cols-3">
            {[
              { value: "12.4M+", label: "Peças e acórdãos indexados" },
              { value: "98%", label: "Precisão em cálculos forenses" },
              { value: "< 4s", label: "Latência média por consulta" },
            ].map((stat) => (
              <div key={stat.label} className="flex flex-col gap-2">
                <span className="font-serif text-4xl tracking-tight text-foreground md:text-5xl">
                  {stat.value}
                </span>
                <span className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                  {stat.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
