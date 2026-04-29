import Link from "next/link"

/**
 * Hero — estilo "harvey.ai homepage 2026":
 *  - Vídeo cinematográfico cobrindo a viewport inteira, com gradiente
 *    escurecedor sobre toda a base e uma sombra mais forte na parte de
 *    baixo para garantir contraste do CTA.
 *  - Manchete display em Fraunces, branca, em duas linhas.
 *  - Subtítulo curto em cinza-claro.
 *  - CTA principal sólido branco com texto ink (alta legibilidade).
 *  - Faixa de cidades-cliente embaixo do vídeo, herdando o look discreto
 *    da fila de logos do harvey.ai.
 *
 * Sobre o vídeo:
 *  - O <video> aponta para `/videos/specter-hero.mp4`. Enquanto esse
 *    arquivo não existir, o navegador exibe automaticamente o `poster`
 *    (imagem cinematográfica em /specter-hero-poster.jpg). Quando o
 *    arquivo de vídeo for adicionado em `public/videos/specter-hero.mp4`,
 *    a animação inicia sozinha (autoplay/muted/loop, padrão do harvey).
 */
export function Hero() {
  return (
    <section
      id="inicio"
      aria-label="Specter — capa"
      className="relative isolate flex min-h-[100svh] w-full flex-col overflow-hidden bg-ink text-ink-foreground"
    >
      {/* Vídeo / poster — camada de fundo */}
      <video
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        poster="/specter-hero-poster.jpg"
        aria-hidden="true"
      >
        <source src="/videos/specter-hero.mp4" type="video/mp4" />
      </video>

      {/* Gradiente para legibilidade da tipografia */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, oklch(0.08 0.005 80 / 0.55) 0%, oklch(0.08 0.005 80 / 0.35) 35%, oklch(0.08 0.005 80 / 0.6) 75%, oklch(0.08 0.005 80 / 0.92) 100%)",
        }}
      />

      {/* Vinheta lateral leve para focar o olhar no texto */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse at 30% 50%, transparent 0%, transparent 35%, oklch(0.08 0.005 80 / 0.45) 100%)",
        }}
      />

      {/* Conteúdo */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1320px] flex-1 flex-col justify-end px-6 pb-20 pt-40 sm:pb-24 sm:pt-44 lg:px-10 lg:pb-28 lg:pt-48">
        {/* Headline display, two-line, white */}
        <h1 className="max-w-[20ch] font-serif text-[44px] leading-[1.02] tracking-[-0.022em] text-ink-foreground sm:text-[64px] md:text-[88px] lg:text-[112px]">
          <span className="block">A excelência</span>
          <span className="block">jurídica, executada.</span>
        </h1>

        {/* Subhead — corpo curto, branco/70 */}
        <p className="mt-8 max-w-[58ch] text-pretty text-[15px] leading-[1.55] text-ink-foreground/75 sm:text-[16.5px] md:text-[18px]">
          As bancas mais exigentes do Brasil confiam à Specter o que antes
          consumia noites: pesquisa profunda, geração de peças, análise
          preditiva de magistrados e investigação patrimonial — em uma
          plataforma única, segura e auditável.
        </p>

        {/* CTAs */}
        <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4 sm:mt-12">
          <Link
            href="/signup"
            className="inline-flex h-12 items-center rounded-md bg-ink-foreground px-7 text-[13.5px] font-medium tracking-[0.005em] text-ink shadow-[0_8px_24px_-12px_oklch(0_0_0/0.6)] transition-[transform,filter] duration-200 hover:scale-[1.01] hover:brightness-[1.03]"
          >
            Solicitar demonstração
          </Link>
          <Link
            href="#plataforma"
            className="text-[13.5px] tracking-[0.005em] text-ink-foreground/85 underline-offset-[6px] transition-colors hover:text-ink-foreground hover:underline"
          >
            Conhecer a plataforma →
          </Link>
        </div>
      </div>

      {/* Cities strip — fila discreta no rodapé do hero */}
      <div
        id="clientes"
        className="relative z-10 w-full scroll-mt-24 border-t border-ink-foreground/10 bg-ink/40 backdrop-blur-[2px]"
      >
        <div className="mx-auto flex w-full max-w-[1320px] flex-wrap items-baseline gap-x-10 gap-y-3 px-6 py-6 lg:px-10">
          <p className="text-[10.5px] uppercase tracking-[0.24em] text-ink-foreground/55">
            Adotada em
          </p>
          {["São Paulo", "Brasília", "Rio de Janeiro", "Lisboa", "Miami"].map(
            (city) => (
              <span
                key={city}
                className="font-serif text-[18px] tracking-[-0.01em] text-ink-foreground/85 sm:text-[20px]"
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
