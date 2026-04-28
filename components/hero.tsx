import Image from "next/image"
import { ArrowRight } from "lucide-react"
import { PhoneWidget } from "@/components/phone-widget"

export function Hero() {
  return (
    <section className="relative isolate overflow-hidden pt-28 sm:pt-32">
      {/* Ambient warmth — light premium look (no neon glow) */}
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/4 -z-10 h-[700px] w-[700px] -translate-x-1/2 rounded-full opacity-40 blur-[140px]"
        style={{
          background:
            "radial-gradient(circle, oklch(0.74 0.06 70 / 0.18) 0%, transparent 60%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute right-0 top-32 -z-10 h-[400px] w-[400px] rounded-full opacity-35 blur-[120px]"
        style={{
          background:
            "radial-gradient(circle, oklch(0.62 0.11 70 / 0.18) 0%, transparent 60%)",
        }}
      />

      <div className="mx-auto w-full max-w-7xl px-6">
        {/* Eyebrow */}
        <div className="flex justify-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-secondary/40 px-3 py-1 backdrop-blur-md">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-gold" />
            </span>
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Plataforma Jurídica de Elite — Acesso Restrito
            </span>
          </div>
        </div>

        {/* Headline */}
        <h1 className="mx-auto mt-8 max-w-5xl text-balance text-center font-serif text-5xl leading-[1.02] tracking-tight text-foreground sm:text-6xl md:text-7xl lg:text-[88px]">
          Inteligência Jurídica
          <br className="hidden sm:block" />{" "}
          <span className="italic text-muted-foreground">para quem joga</span>{" "}
          <span className="gold-text">para ganhar.</span>
        </h1>

        <p className="mx-auto mt-6 max-w-2xl text-pretty text-center text-base leading-relaxed text-muted-foreground sm:text-lg">
          A primeira IA construída para advogados que tratam o direito como
          guerra. Geração de peças, leitura de magistrados, cálculos cirúrgicos
          e dossiês completos — em um único terminal.
        </p>

        {/* CTAs */}
        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <a
            href="/login"
            className="dark-button group inline-flex h-12 items-center gap-2 rounded-md px-7 text-sm font-medium tracking-wide transition-transform hover:scale-[1.02] active:scale-[0.99]"
          >
            Entrar no Terminal
            <ArrowRight
              className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
              strokeWidth={2}
            />
          </a>
          <a
            href="#plataforma"
            className="inline-flex h-12 items-center gap-2 rounded-md border border-border bg-secondary/40 px-6 text-sm tracking-wide text-foreground backdrop-blur-md transition-colors hover:border-foreground/30 hover:bg-secondary/70"
          >
            Ver demonstração
          </a>
        </div>

        {/* Image with phone widget */}
        <div className="relative mx-auto mt-16 w-full max-w-5xl">
          {/* Subtle frame glow — bronze tones only, no neon */}
          <div
            aria-hidden
            className="absolute -inset-px -z-10 rounded-2xl opacity-50"
            style={{
              background:
                "linear-gradient(135deg, oklch(0.74 0.13 78 / 0.22) 0%, transparent 30%, oklch(0.5 0.1 65 / 0.22) 100%)",
              filter: "blur(20px)",
            }}
          />

          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-border bg-foreground shadow-[0_30px_60px_-30px_oklch(0_0_0/0.25)]">
            <Image
              src="/saul.png"
              alt="Better Call AI — terminal jurídico"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 1024px"
              className="object-cover"
            />

            {/* Bottom fade — softens the image base into a deep ink edge */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5"
              style={{
                background:
                  "linear-gradient(to bottom, transparent 0%, rgba(20,18,15,0.55) 55%, rgba(20,18,15,0.95) 100%)",
              }}
            />
            {/* Side vignettes */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.45) 100%)",
              }}
            />
            {/* Grain */}
            <div className="grain" />

            {/* Floating phone widget */}
            <div className="absolute right-4 top-4 z-10 sm:right-8 sm:top-8 animate-float">
              <PhoneWidget />
            </div>

            {/* Subtle scan line over image */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 overflow-hidden"
            >
              <div
                className="absolute inset-x-0 h-32"
                style={{
                  background:
                    "linear-gradient(to bottom, transparent, oklch(0.78 0.13 85 / 0.08), transparent)",
                  animation: "scanLine 7s linear infinite",
                }}
              />
            </div>
          </div>


        </div>

        {/* Trust strip */}
        <div className="relative z-10 mt-16 flex flex-wrap items-center justify-center gap-x-10 gap-y-4 sm:mt-24">
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground/70">
            Confiado por escritórios full-service em
          </span>
          {["São Paulo", "Brasília", "Rio de Janeiro", "Lisboa", "Miami"].map(
            (city) => (
              <span
                key={city}
                className="font-serif text-base text-muted-foreground/80"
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
