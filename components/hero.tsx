import Image from "next/image"
import Link from "next/link"

/**
 * Hero editorial estilo harvey.ai:
 *  - Manchete em DUAS cores tonais: parte solid (foreground) + parte muted.
 *  - Fraunces em peso/itálico calibrado, tracking apertado.
 *  - Imagem editorial larga abaixo — fade na base.
 *  - Sem badges, sem neon, sem gradientes vibrantes. Calmo, prestige.
 */
export function Hero() {
  return (
    <section className="relative isolate pt-32 sm:pt-36 lg:pt-40">
      <div className="mx-auto w-full max-w-[1320px] px-6 lg:px-10">
        {/* Headline — tipografia editorial gigante, two-tone */}
        <h1 className="max-w-[15ch] font-serif text-[44px] leading-[1.02] tracking-[-0.02em] text-foreground sm:text-[64px] md:text-[80px] lg:text-[96px]">
          <span className="block">A IA do Direito.</span>
          <span className="block text-foreground/40">
            Construída para quem
          </span>
          <span className="block text-foreground/40">
            não pode errar.
          </span>
        </h1>

        {/* Subhead — corpo curto, denso */}
        <p className="mt-8 max-w-[44ch] text-pretty text-[17px] leading-[1.55] text-foreground/70 sm:text-[18px]">
          Specter é a plataforma de inteligência artificial das bancas de elite
          brasileiras. Pesquisa jurídica profunda, geração de peças, análise
          preditiva de magistrados e investigação patrimonial — auditável,
          segura e calibrada para o sistema brasileiro.
        </p>

        {/* CTAs */}
        <div className="mt-10 flex flex-wrap items-center gap-4">
          <Link
            href="/signup"
            className="dark-button inline-flex h-12 items-center rounded-md px-7 text-[13.5px] font-medium tracking-[0.005em]"
          >
            Solicitar demonstração
          </Link>
          <Link
            href="#plataforma"
            className="text-[13.5px] tracking-[0.005em] text-foreground/75 underline-offset-[6px] transition-colors hover:text-foreground hover:underline"
          >
            Conhecer a plataforma →
          </Link>
        </div>
      </div>

      {/* Editorial image — full-bleed, fade na base */}
      <div className="relative mt-20 sm:mt-24 lg:mt-28">
        <div className="relative mx-auto w-full max-w-[1320px] overflow-hidden px-6 lg:px-10">
          <div className="relative aspect-[16/8] w-full overflow-hidden rounded-[2px] sm:aspect-[16/7]">
            <Image
              src="/specter-hero.jpg"
              alt="Advogada trabalhando à noite em escritório boutique"
              fill
              priority
              sizes="(max-width: 1280px) 100vw, 1280px"
              className="object-cover object-[center_30%]"
            />
            {/* Fade na base — para a imagem morrer na cor de fundo da seção seguinte */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3"
              style={{
                background:
                  "linear-gradient(to bottom, transparent 0%, oklch(0.975 0.005 80 / 0.75) 65%, oklch(0.975 0.005 80) 100%)",
              }}
            />
          </div>
        </div>
      </div>

      {/* Trust strip — discreto, harvey-style */}
      <div
        id="clientes"
        className="mx-auto mt-16 w-full max-w-[1320px] scroll-mt-24 px-6 lg:mt-20 lg:px-10"
      >
        <p className="text-[11px] uppercase tracking-[0.22em] text-foreground/55">
          Adotada por escritórios full-service e bancas boutique em
        </p>
        <div className="mt-6 flex flex-wrap items-baseline gap-x-12 gap-y-4">
          {["São Paulo", "Brasília", "Rio de Janeiro", "Lisboa", "Miami"].map(
            (city) => (
              <span
                key={city}
                className="font-serif text-[20px] tracking-[-0.01em] text-foreground/80"
              >
                {city}
              </span>
            ),
          )}
        </div>
      </div>
    </section>
  )
}
