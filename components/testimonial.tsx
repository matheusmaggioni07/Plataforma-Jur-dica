import Image from "next/image"

/**
 * Testimonial — citação editorial em itálico ocupando ~½ viewport;
 * foto à esquerda em proporção retrato. Estilo do harvey.ai/customer.
 */
export function Testimonial() {
  return (
    <section
      aria-label="Depoimento"
      className="relative border-t border-border/60 bg-background"
    >
      <div className="mx-auto w-full max-w-[1320px] px-6 py-24 lg:px-10 lg:py-32">
        <div className="grid items-center gap-12 lg:grid-cols-[460px_1fr] lg:gap-16">
          {/* Foto retrato */}
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[2px] bg-secondary/60">
            <Image
              src="/specter-hero.jpg"
              alt="Sócia de banca brasileira citando a Specter"
              fill
              sizes="(max-width: 1024px) 100vw, 460px"
              className="object-cover object-[55%_30%]"
            />
          </div>

          {/* Citação */}
          <figure className="flex flex-col">
            <blockquote className="font-serif text-[28px] italic leading-[1.18] tracking-[-0.012em] text-foreground sm:text-[36px] md:text-[44px]">
              {"\u201C"}A Specter mudou a forma como pensamos a litigância
              estratégica. O nível de profundidade da pesquisa de magistrado e
              da geração de peças nos permite focar onde a banca de fato cria
              valor — na tese.{"\u201D"}
            </blockquote>

            <figcaption className="mt-10 flex flex-col gap-1">
              <span className="font-serif text-[18px] tracking-[-0.01em] text-foreground">
                Dra. Renata Vasconcellos
              </span>
              <span className="text-[13px] text-foreground/60">
                Sócia de Litígios Estratégicos
                <br />
                Vasconcellos &amp; Associados
              </span>
              <a
                href="#manifesto"
                className="mt-5 inline-flex w-fit items-center gap-1 text-[13px] text-foreground/85 underline underline-offset-[5px] hover:text-foreground"
              >
                Ler caso completo →
              </a>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  )
}
