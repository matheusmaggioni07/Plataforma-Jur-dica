const steps = [
  {
    n: "01",
    title: "Você define a peça.",
    body: "Escolha o tipo exato de peça no catálogo do Ross e preencha os parâmetros do caso. O terminal absorve tudo em segundos.",
  },
  {
    n: "02",
    title: "Ross escreve.",
    body: "O redator forense gera a peça impecável, com base legal, súmulas, doutrina e jurisprudência pertinentes — pronta para protocolo.",
  },
  {
    n: "03",
    title: "Harvey calibra.",
    body: "O refinador jurimétrico lê o DNA decisório do magistrado — DataJud, raspagem de portais, doutrina de estimação e taxa de reforma — e refina a peça do Ross para falar a língua exata do julgador.",
  },
  {
    n: "04",
    title: "Você assina e ganha.",
    body: "Revisão final com alertas forenses, exportação para o sistema do tribunal e dossiê pronto para audiência.",
  },
]

export function Workflow() {
  return (
    <section
      aria-label="Como funciona"
      className="relative mx-auto w-full max-w-7xl px-6 py-24 lg:px-10 lg:py-32"
    >
      <div className="mb-16 flex flex-col gap-4">
        <span className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
          03 — Fluxo de combate
        </span>
        <h2 className="max-w-3xl font-serif text-4xl leading-tight tracking-tight text-foreground text-balance md:text-5xl">
          Da intimação à <span className="gold-text italic">vitória</span>,
          em quatro movimentos.
        </h2>
      </div>

      <ol className="grid gap-px overflow-hidden rounded-2xl border border-border/60 bg-border/60 md:grid-cols-2 lg:grid-cols-4">
        {steps.map((step) => (
          <li
            key={step.n}
            className="group relative flex flex-col gap-4 bg-background p-8 transition-colors hover:bg-card"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs tracking-widest text-muted-foreground">
                {step.n}
              </span>
              <span className="h-1.5 w-1.5 rounded-full bg-gold/80 shadow-[0_0_8px_oklch(0.78_0.13_85_/_0.6)]" />
            </div>
            <h3 className="font-serif text-2xl leading-tight tracking-tight text-foreground">
              {step.title}
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {step.body}
            </p>
          </li>
        ))}
      </ol>
    </section>
  )
}
