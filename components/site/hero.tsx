"use client"

import Image from "next/image"
import { PhoneCallBadge } from "./phone-call"

export function Hero() {
  return (
    <section
      id="plataforma"
      className="relative isolate overflow-hidden pt-20"
      aria-label="Apresentação Better Call AI"
    >
      {/* ambient radial glow */}
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-[700px] bg-[radial-gradient(60%_55%_at_50%_0%,oklch(0.55_0.22_295_/_0.18)_0%,transparent_60%)]"
      />
      <div
        aria-hidden
        className="absolute inset-x-0 top-40 -z-10 h-[500px] bg-[radial-gradient(55%_55%_at_50%_50%,oklch(0.78_0.13_85_/_0.10)_0%,transparent_70%)]"
      />

      <div className="mx-auto flex w-full max-w-7xl flex-col items-center px-6 lg:px-10">
        {/* Eyebrow */}
        <div className="mt-8 mb-10 inline-flex items-center gap-2 rounded-full border border-border/70 bg-card/40 px-3 py-1 backdrop-blur">
          <span className="h-1.5 w-1.5 rounded-full bg-gold shadow-[0_0_10px_oklch(0.78_0.13_85_/_0.8)]" />
          <span className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
            Plataforma jurídica de elite
          </span>
        </div>

        {/* Image with bottom fade */}
        <div className="relative w-full">
          <div className="relative mx-auto aspect-[16/9] w-full max-w-5xl">
            <Image
              src="/saul-goodman-hero.png"
              alt="Better Call AI — apresentação visual da plataforma"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 1024px"
              className="object-cover object-center"
            />
            {/* fade to black at bottom */}
            <div
              aria-hidden
              className="absolute inset-x-0 bottom-0 h-2/3 bg-[linear-gradient(180deg,transparent_0%,oklch(0_0_0_/_0.4)_30%,oklch(0_0_0_/_0.85)_65%,oklch(0_0_0)_100%)]"
            />
            {/* subtle vignette */}
            <div
              aria-hidden
              className="absolute inset-0 bg-[radial-gradient(70%_55%_at_50%_50%,transparent_55%,oklch(0_0_0_/_0.45)_100%)]"
            />
            {/* film grain */}
            <div className="grain" />

            {/* Floating phone call card on left */}
            <div className="pointer-events-none absolute left-3 top-1/2 hidden -translate-y-[40%] md:block lg:left-6">
              <div className="animate-float">
                <PhoneCallBadge />
              </div>
            </div>

            {/* Tag chip on right */}
            <div className="pointer-events-none absolute right-3 top-6 hidden md:block lg:right-6">
              <div className="flex items-center gap-2 rounded-full border border-border/70 bg-card/70 px-3 py-1.5 backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_oklch(0.7_0.18_150_/_0.8)] animate-pulse" />
                <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  Linha criptografada
                </span>
              </div>
            </div>
          </div>

          {/* Mobile phone badge below image */}
          <div className="mt-4 flex justify-center md:hidden">
            <PhoneCallBadge />
          </div>
        </div>

        {/* Headline block */}
        <div className="relative z-10 -mt-4 flex flex-col items-center text-center md:-mt-10">
          <h1 className="max-w-4xl font-serif text-5xl leading-[1.02] tracking-tight text-balance text-foreground md:text-7xl lg:text-[88px]">
            Inteligência Jurídica
            <br />
            <span className="italic text-muted-foreground">
              Para Quem{" "}
            </span>
            <span className="gold-text italic">Joga Para Ganhar</span>
            <span className="text-muted-foreground italic">.</span>
          </h1>

          <p className="mt-8 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground md:text-lg">
            O sistema operacional para a advocacia de alta performance. Geração
            de peças, análise preditiva de magistrados e dossiês completos —
            num só terminal.
          </p>

          <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row">
            <a
              href="/login"
              className="gold-button group inline-flex items-center justify-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold tracking-wide text-background transition-all hover:-translate-y-0.5"
            >
              <span>Entrar no Terminal</span>
              <svg
                viewBox="0 0 16 16"
                className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden
              >
                <path d="M3 8h10m-3.5-3.5L13 8l-3.5 3.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </a>
            <a
              href="#funcionalidades"
              className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-secondary/40 px-6 py-3 text-sm text-foreground backdrop-blur transition-colors hover:border-foreground/30 hover:bg-secondary"
            >
              Ver funcionalidades
            </a>
          </div>

          {/* Trust line */}
          <div className="mt-14 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
            <span>Construído com OAB-grade security</span>
            <span aria-hidden className="hidden h-1 w-1 rounded-full bg-border md:block" />
            <span>Treinado em jurisprudência universal</span>
            <span aria-hidden className="hidden h-1 w-1 rounded-full bg-border md:block" />
            <span>Confidencialidade absoluta</span>
          </div>
        </div>
      </div>

      {/* Logo strip bottom */}
      <div className="mx-auto mt-24 w-full max-w-6xl px-6">
        <div className="hairline" />
        <div className="flex flex-col items-center justify-between gap-6 py-8 md:flex-row">
          <span className="text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
            Já em uso por bancas de elite
          </span>
          <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-3 opacity-60">
            {[
              "Vidal & Associados",
              "Mendonça Advogados",
              "Brunelli Law",
              "Castelo Tributário",
              "Reis · Pereira · Costa",
            ].map((firm) => (
              <span
                key={firm}
                className="font-serif text-sm tracking-wide text-foreground/70"
              >
                {firm}
              </span>
            ))}
          </div>
        </div>
        <div className="hairline" />
      </div>
    </section>
  )
}
