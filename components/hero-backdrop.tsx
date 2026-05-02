"use client"

import Image from "next/image"
import { useEffect, useRef } from "react"

/**
 * HeroBackdrop — camada de fundo do hero (estilo harvey.ai).
 *
 * Estratégia mais robusta possível: NENHUM state condicional.
 *
 *  1. POSTER ANIMADO (Ken Burns + paper-breath) renderizado
 *     ATRÁS do vídeo, sempre presente — serve de fundo enquanto
 *     o vídeo decodifica, e fica por baixo dele depois.
 *
 *  2. VÍDEO renderizado SEMPRE VISÍVEL (opacity 1). O atributo
 *     nativo `poster=` cobre o elemento de vídeo com a imagem
 *     estática até o primeiro frame ser decodado pelo browser.
 *     Se o codec falhar / autoplay for bloqueado / arquivo
 *     ausente, o poster nativo do `<video>` permanece — mas
 *     ainda assim temos o poster animado por baixo no caso do
 *     elemento `<video>` colapsar visualmente.
 *
 *  3. AUTOPLAY-SAFE: `muted` + `playsInline` + `autoPlay` + um
 *     `.play()` explícito após mount cobre Chrome, Firefox,
 *     Edge e Safari (incluindo iOS).
 *
 *  4. Reduced-motion: o useEffect detecta e PAUSA o vídeo —
 *     mostra apenas o primeiro frame estático em loop pausado.
 *
 *  5. Logs com prefixo "[v0]" em cada evento crítico para
 *     diagnóstico quando algo falha (codec não suportado,
 *     arquivo 404, política de autoplay).
 *
 * Para atualizar o vídeo, basta substituir
 * `public/videos/hero.mp4` (recomendado: H.264 baseline,
 * 1920x1080, 12-20s loop SEM áudio, faststart, ~3-6 MB).
 */
export function HeroBackdrop() {
  const videoRef = useRef<HTMLVideoElement | null>(null)

  useEffect(() => {
    const v = videoRef.current
    if (!v) return

    console.log(
      "[v0] HeroBackdrop mount: src =",
      v.currentSrc || v.src,
      "readyState =",
      v.readyState,
    )

    // Reduced-motion → pausa após o primeiro frame ser decodado.
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches

    if (reduced) {
      console.log("[v0] HeroBackdrop: reduced-motion, pausando vídeo")
      v.pause()
      return
    }

    // Tenta forçar play() — alguns browsers (Safari iOS) ignoram
    // o atributo declarativo `autoPlay` em React.
    const tryPlay = () => {
      const p = v.play()
      if (p && typeof p.catch === "function") {
        p.then(() => {
          console.log("[v0] HeroBackdrop: play() OK")
        }).catch((err) => {
          console.log(
            "[v0] HeroBackdrop: play() rejeitado:",
            err.name,
            err.message,
          )
        })
      }
    }

    if (v.readyState >= 2) {
      tryPlay()
    } else {
      const onLoaded = () => {
        console.log("[v0] HeroBackdrop: loadeddata, tentando play")
        tryPlay()
      }
      v.addEventListener("loadeddata", onLoaded, { once: true })
      return () => v.removeEventListener("loadeddata", onLoaded)
    }
  }, [])

  return (
    <>
      {/*
       * Camada 1 — poster animado de fundo.
       * Ken Burns + paper-breath. Fica ATRÁS do vídeo o tempo
       * todo. Se o vídeo carregar, fica escondido por ele; se
       * não, é o que o usuário vê.
       */}
      <div
        className="specter-paper-breath absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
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

      {/*
       * Camada 2 — vídeo. SEMPRE visível (opacity 1).
       * O atributo `poster` nativo cobre o elemento de vídeo com
       * a imagem estática até o primeiro frame decodar. Se o
       * codec/arquivo falhar, o poster nativo permanece — e
       * nossa Camada 1 (animada) está logo abaixo como reforço.
       */}
      <video
        ref={videoRef}
        className="absolute inset-0 h-full w-full object-cover"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        poster="/specter-hero-poster.jpg"
        aria-hidden="true"
        disablePictureInPicture
        controls={false}
        onLoadStart={() =>
          console.log("[v0] HeroBackdrop video: loadstart")
        }
        onLoadedMetadata={(e) => {
          const v = e.currentTarget
          console.log(
            "[v0] HeroBackdrop video: loadedmetadata",
            v.videoWidth,
            "x",
            v.videoHeight,
            "duration",
            v.duration,
          )
        }}
        onCanPlay={() => console.log("[v0] HeroBackdrop video: canplay")}
        onPlaying={() => console.log("[v0] HeroBackdrop video: playing")}
        onError={(e) => {
          const err = e.currentTarget.error
          console.log(
            "[v0] HeroBackdrop video: ERROR code=",
            err?.code,
            "msg=",
            err?.message,
          )
        }}
      >
        {/*
         * Servimos direto do Vercel Blob (CDN). Isso elimina
         * qualquer interferência de middleware/proxy local com
         * Range Requests (HTTP 206) — cruciais para streaming
         * de vídeo. Vercel Blob entrega Range Requests perfeitos.
         */}
        <source
          src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/WhatsApp%20Video%202026-05-02%20at%2015.59.32-WYm6lRe2kQu3JK2DWJ5sTZAxSaOkBS.mp4"
          type="video/mp4"
        />
        {/* Fallback local caso o blob esteja indisponível */}
        <source src="/videos/hero.mp4" type="video/mp4" />
      </video>
    </>
  )
}
