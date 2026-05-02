/**
 * IntroStatement — frase serifada gigante two-tone, exatamente
 * no espírito do parágrafo do harvey.ai homepage:
 *   "Harvey é uma IA projetada para serviços jurídicos e profissionais.
 *    Aprimore sua expertise em uma plataforma segura..."
 *
 * Aqui, a versão Specter:
 *   - Primeira metade em ink (chamada principal)
 *   - Segunda metade em foreground/40 (subordinada)
 *   - Tipografia: Fraunces display, peso normal, tracking apertado
 *   - Background cream (mesma cor do resto da landing)
 *   - Padding generoso, alinhamento à esquerda
 */
export function IntroStatement() {
  return (
    <section
      aria-label="Specter — proposta editorial"
      className="relative scroll-mt-24 border-t border-border/60 bg-background"
    >
      <div className="mx-auto w-full max-w-[1320px] px-6 py-24 lg:px-10 lg:py-32">
        {/*
         * Tipografia escalada no espírito do harvey.ai homepage:
         * grande o suficiente para ter peso editorial, contida o
         * suficiente para caber confortavelmente na viewport sem
         * "gritar" — primeira sentença em ink, segunda em
         * foreground/45 para hierarquia.
         */}
        <h2 className="max-w-[42ch] font-serif text-[26px] leading-[1.12] tracking-[-0.02em] text-foreground sm:text-[34px] md:text-[42px] lg:text-[52px]">
          <span className="block">
            Specter é uma IA projetada para serviços jurídicos e
            profissionais.
          </span>
          <span className="mt-1 block text-foreground/45 sm:mt-2">
            Aprimore sua expertise em uma plataforma segura que permite
            que você se concentre em trabalhos de alto valor agregado.
          </span>
        </h2>
      </div>
    </section>
  )
}
