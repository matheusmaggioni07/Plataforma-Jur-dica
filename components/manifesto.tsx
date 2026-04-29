/**
 * Manifesto — citação editorial em itálico cobrindo a viewport.
 * Estilo "Practice Made Perfect" do harvey.ai: tipografia gigantesca
 * em Fraunces italic, sem ornamentos, alinhada à esquerda.
 */
export function Manifesto() {
  return (
    <section
      id="manifesto"
      aria-label="Manifesto Specter"
      className="relative scroll-mt-24 border-t border-border/60 bg-background"
    >
      <div className="mx-auto w-full max-w-[1320px] px-6 py-32 lg:px-10 lg:py-44">
        <p className="text-[11px] uppercase tracking-[0.22em] text-foreground/55">
          Manifesto
        </p>

        <h2 className="mt-8 font-serif text-[40px] italic leading-[1.05] tracking-[-0.02em] text-foreground sm:text-[64px] md:text-[88px] lg:text-[104px]">
          <span className="block">A excelência</span>
          <span className="block">jurídica,</span>
          <span className="block text-foreground/45">aperfeiçoada.</span>
        </h2>

        <p className="mt-12 max-w-[58ch] text-pretty text-[15px] leading-[1.7] text-foreground/70 md:text-[16px]">
          Specter não foi construída para automatizar a advocacia. Foi
          construída para que os melhores advogados possam dedicar todo o
          tempo ao que apenas eles fazem — pensar a tese, sentir o cliente,
          desenhar a estratégia. O resto, a Specter executa em segundos, com
          precisão de agulha.
        </p>
      </div>
    </section>
  )
}
