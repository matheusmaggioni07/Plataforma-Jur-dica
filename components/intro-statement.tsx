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
      <div className="mx-auto w-full max-w-[1320px] px-6 py-28 lg:px-10 lg:py-40">
        <h2 className="max-w-[24ch] font-serif text-[36px] leading-[1.06] tracking-[-0.02em] text-foreground sm:text-[52px] md:text-[68px] lg:text-[84px]">
          <span className="block">
            Specter é uma IA projetada para o Direito brasileiro.
          </span>
          <span className="block text-foreground/40">
            Aprimore sua banca em uma plataforma segura, calibrada para o
            sistema processual e auditável em cada decisão.
          </span>
        </h2>
      </div>
    </section>
  )
}
