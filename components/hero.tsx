import Link from "next/link"
import { SpecterLink } from "./specter-link"
import { HeroBackdrop } from "./hero-backdrop"

/**
 * Hero — capa cinematográfica estilo "harvey.ai homepage 2026".
 *
 * Backdrop é VIDEO-READY:
 *  - Quando existe `public/videos/hero.mp4`, o `<HeroBackdrop>`
 *    detecta automaticamente e faz crossfade do poster para o
 *    vídeo em loop muted (autoplay-safe).
 *  - Sem o arquivo, fica o poster cinematográfico
 *    (/specter-hero-poster.jpg) com Ken Burns + paper-breath —
 *    indistinguível de vídeo num still.
 *
 * Camadas atmosféricas (SEMPRE ativas, sobre vídeo OU poster):
 *  - Luminária: glow radial quente com flicker analógico (5.5s).
 *  - Bloom: faixa luminosa horizontal em drift lento (18s).
 *  - Vignette respirando — depth-of-field se acomodando.
 *  - Film grain procedural via SVG noise (1.6s loop).
 *  - Gradientes verticais para legibilidade da tipografia.
 *
 * `prefers-reduced-motion` e mobile suspendem o vídeo e mantêm
 * apenas o poster (mais leve). Resultado: 60fps em qualquer
 * dispositivo, sem flash preto.
 */
export function Hero() {
  return (
    <section
      id="inicio"
      aria-label="Specter — capa"
      className="relative isolate flex min-h-[100svh] w-full flex-col overflow-hidden bg-ink text-ink-foreground"
    >
      {/* === Camadas cinematográficas === */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {/*
         * Backdrop video-ready:
         *   - poster com Ken Burns + paper-breath sempre presente
         *     como fallback (server-rendered, FCP instantâneo);
         *   - se /videos/hero.mp4 existir, o componente faz probe
         *     HEAD e crossfade para o vídeo em loop muted;
         *   - mobile / reduced-motion ficam só com poster.
         */}
        <HeroBackdrop />

        {/* Bloom horizontal em drift — passa rim-light pelo personagem */}
        <div className="specter-bloom absolute inset-0" aria-hidden />

        {/* Luminária quente piscando levemente sobre a área da lamp */}
        <div className="specter-lamp absolute inset-0" aria-hidden />

        {/*
         * Finger trace — foco quente translúcido percorrendo o
         * documento em padrão de leitura (4 linhas + pausa de
         * reflexão + fade). Lê como o dedo do advogado seguindo
         * as palavras na página.
         */}
        <div className="specter-finger" aria-hidden />

        {/* Vignette respirando */}
        <div className="specter-vignette absolute inset-0" aria-hidden />

        {/* Film grain procedural */}
        <div className="specter-grain absolute inset-0" aria-hidden />

        {/* Gradiente para legibilidade do texto (topo + base + esquerda) */}
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, oklch(0.08 0.005 80 / 0.55) 0%, oklch(0.08 0.005 80 / 0.32) 35%, oklch(0.08 0.005 80 / 0.6) 75%, oklch(0.08 0.005 80 / 0.92) 100%)",
          }}
        />
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at 28% 55%, transparent 0%, transparent 38%, oklch(0.08 0.005 80 / 0.42) 100%)",
          }}
        />
      </div>

      {/* === Conteúdo === */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1480px] flex-1 flex-col justify-end px-6 pb-20 pt-40 sm:pb-24 sm:pt-44 lg:px-14 lg:pb-28 lg:pt-48 xl:px-20">
        {/* Headline display, two-line, white */}
        <h1 className="max-w-[20ch] text-balance font-serif text-[44px] leading-[1.02] tracking-[-0.022em] text-ink-foreground sm:text-[64px] md:text-[88px] lg:text-[112px]">
          <span className="block">A prática leva</span>
          <span className="block">à perfeição.</span>
        </h1>

        {/* Subhead — Harvey-style: curto, sem ornamentos. */}
        <p className="mt-8 max-w-[52ch] text-pretty text-[15px] leading-[1.55] text-ink-foreground/75 sm:text-[16.5px] md:text-[18px]">
          Os principais escritórios de advocacia da atualidade confiam em
          Specter para aprimorar sua atuação e lidar com situações complexas.
        </p>

        {/* CTAs */}
        <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4 sm:mt-12">
          <SpecterLink
            href="/signup"
            className="inline-flex h-12 items-center rounded-md bg-ink-foreground px-7 text-[13.5px] font-medium tracking-[0.005em] text-ink shadow-[0_8px_24px_-12px_oklch(0_0_0/0.6)] transition-[transform,filter] duration-200 hover:scale-[1.01] hover:brightness-[1.03]"
          >
            Solicitar demonstração
          </SpecterLink>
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
        <div className="mx-auto flex w-full max-w-[1480px] flex-wrap items-baseline gap-x-10 gap-y-3 px-6 py-6 lg:px-14 xl:px-20">
          <p className="text-[10.5px] uppercase tracking-[0.24em] text-ink-foreground/55">
            Adotada em
          </p>
          {/* Lista enxuta de cidades onde o Specter está em uso real.
              Mantida em duas praças: Porto Alegre (origem operacional)
              e São Paulo (mercado-alvo prioritário). */}
          {["Porto Alegre", "São Paulo"].map((city) => (
            <span
              key={city}
              className="font-serif text-[18px] tracking-[-0.01em] text-ink-foreground/85 sm:text-[20px]"
            >
              {city}
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}
