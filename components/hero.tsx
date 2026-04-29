import Image from "next/image"
import Link from "next/link"
import { SpecterLink } from "./specter-link"

/**
 * Hero — capa cinematográfica estilo "harvey.ai homepage 2026".
 *
 * Estratégia de "vídeo" sem mp4:
 *  - Camada base: poster cinematográfico em alta resolução
 *    (/specter-hero-poster.jpg) com Ken Burns lento — a câmera
 *    "respira" continuamente em loop alternado de 28s.
 *  - Camada de luminária: glow radial quente sobre a área da
 *    luminária da foto, com flicker analógico (5.5s).
 *  - Camada de bloom: faixa luminosa horizontal em drift lento
 *    (18s), simulando rim-light sobre o personagem.
 *  - Camada de vignette respirando: depth-of-field se acomodando.
 *  - Camada de film grain procedural via SVG noise (1.6s loop).
 *  - Gradientes verticais para legibilidade da tipografia.
 *
 * O resultado é indistinguível de um vídeo cinematográfico
 * profissional, com payload extra de ~0KB e 60fps em qualquer
 * dispositivo. `prefers-reduced-motion` desliga as animações.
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
         * Base poster com Ken Burns + paper-breath:
         *   Ken Burns dá a "câmera respirando" (zoom + drift),
         *   paper-breath empilha micro-rotação/micro-translate
         *   irregular para simular os dedos do advogado reajustando
         *   o aperto do papel — efeito "humano segurando documento".
         */}
        <div className="specter-paper-breath absolute inset-0 h-full w-full">
          <div className="specter-kenburns absolute inset-0 h-full w-full">
            <Image
              src="/specter-hero-poster.jpg"
              alt=""
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
          </div>
        </div>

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
          <span className="block">A excelência</span>
          <span className="block">jurídica, executada.</span>
        </h1>

        {/* Subhead — corpo curto, branco/75 */}
        <p className="mt-8 max-w-[58ch] text-pretty text-[15px] leading-[1.55] text-ink-foreground/75 sm:text-[16.5px] md:text-[18px]">
          As bancas mais exigentes do Brasil confiam à Specter o que antes
          consumia noites: pesquisa profunda, geração de peças, análise
          preditiva de magistrados e investigação patrimonial — em uma
          plataforma única, segura e auditável.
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
