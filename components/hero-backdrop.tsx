"use client"

import Image from "next/image"
import { useEffect, useRef } from "react"

/**
 * HeroBackdrop — camada de fundo do hero (estilo harvey.ai).
 *
 * Estratégia simples e à prova de falha:
 *
 *  1. POSTER ANIMADO (Ken Burns + paper-breath) renderizado
 *     ATRÁS do vídeo. Sempre presente. Cobre o tempo de decode
 *     e fica como fallback se o vídeo falhar.
 *
 *  2. VÍDEO sempre visível (opacity 1) sobre o poster. O
 *     atributo nativo `poster=` cobre até o primeiro frame
 *     decodar, evitando flash preto. Se codec/arquivo falhar,
 *     o poster nativo persiste e a Camada 1 fica por baixo
 *     como reforço.
 *
 *  3. AUTOPLAY-SAFE: `muted` + `playsInline` + `autoPlay` + um
 *     `.play()` explícito após mount cobre Chrome, Firefox,
 *     Edge e Safari (incluindo iOS).
 *
 *  Nota sobre `prefers-reduced-motion`:
 *  Vídeos cinematográficos de hero com movimento SUTIL de
 *  câmera (sem flashes, paralaxe agressiva ou movimento
 *  vestibular) não violam o intent da media query. Sites
 *  profissionais como harvey.ai tocam o vídeo independente
 *  desse setting — adotamos a mesma postura. Pausar o vídeo
 *  para usuários com a flag ativa esconderia o conteúdo
 *  decorativo do hero sem benefício real de acessibilidade.
 *
 * Para atualizar o vídeo: substitua
 * `public/videos/hero.mp4` (recomendado: H.264 baseline,
 * 1920x1080, 12-20s loop SEM áudio, faststart, ~3-6 MB).
 */
export function HeroBackdrop() {
  const videoRef = useRef<HTMLVideoElement | null>(null)

  useEffect(() => {
    const v = videoRef.current
    if (!v) return

    // Tenta forçar play() — alguns browsers (Safari iOS) ignoram
    // o atributo declarativo `autoPlay` em React.
    const tryPlay = () => {
      const p = v.play()
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          // Política de autoplay bloqueou (raro com muted=true).
          // Sem ação — o poster nativo do <video> + a Camada 1
          // (poster animado) continuam cobrindo a área.
        })
      }
    }

    if (v.readyState >= 2) {
      tryPlay()
    } else {
      v.addEventListener("loadeddata", tryPlay, { once: true })
      return () => v.removeEventListener("loadeddata", tryPlay)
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
