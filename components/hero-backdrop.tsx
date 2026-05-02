"use client"

import Image from "next/image"
import { useEffect, useRef, useState } from "react"

/**
 * HeroBackdrop — camada de fundo "video-ready" do hero.
 *
 * Estratégia resiliente (estilo harvey.ai):
 *
 *  1. POSTER SEMPRE PRESENTE: o still cinematográfico
 *     (/specter-hero-poster.jpg) com Ken Burns + paper-breath
 *     é renderizado IMEDIATAMENTE no markup. FCP instantâneo,
 *     sem flash preto, e fica disponível embaixo do vídeo o
 *     tempo todo como fallback definitivo.
 *
 *  2. VÍDEO SEMPRE TENTADO: montamos o `<video>` em paralelo.
 *     Sem probe via HEAD — quem decide é o próprio elemento:
 *       - dispara `onLoadedData` → desbotamos o poster (700ms)
 *         e o vídeo emerge.
 *       - dispara `onError` → escondemos o vídeo e o poster
 *         reassume sem buraco visual.
 *
 *  3. RESPECT: respeita `prefers-reduced-motion` e celulares
 *     pequenos (≤480px) — nesses casos pulamos o vídeo e
 *     mantemos só o poster animado, mais leve.
 *
 *  4. AUTOPLAY-SAFE: `muted` + `playsInline` + `autoPlay` é o
 *     combo necessário pra rodar em Chrome/Safari/Firefox sem
 *     prompt de áudio. `disablePictureInPicture` + `controls
 *     ={false}` blindam contra ações acidentais do usuário —
 *     este vídeo é decorativo, não conteúdo consumível.
 *
 * Para ativar/atualizar o vídeo, basta substituir
 * `public/videos/hero.mp4` (recomendado: H.264 1920x1080, 12-20s
 * em loop sem áudio, ~3-6 MB).
 */
export function HeroBackdrop() {
  const [showVideo, setShowVideo] = useState(false)
  const [videoReady, setVideoReady] = useState(false)
  const videoRef = useRef<HTMLVideoElement | null>(null)

  useEffect(() => {
    if (typeof window === "undefined") return

    // Reduced-motion → fica só no poster, sem vídeo nenhum.
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches
    if (reducedMotion) return

    // Celulares pequenos (≤480px) também ficam no poster por
    // economia de dados/bateria. Tablets em diante ganham vídeo.
    const isPhone = window.matchMedia("(max-width: 480px)").matches
    if (isPhone) return

    // Tudo OK → libera o `<video>` para ser montado.
    setShowVideo(true)
  }, [])

  // Garante autoplay em browsers que adiam o `autoPlay` declarativo
  // (Safari principalmente). A Promise retornada por `play()` só
  // resolve quando o vídeo de fato começa a reproduzir — esse é o
  // sinal definitivo para liberar o crossfade. Mais confiável que
  // o evento `loadeddata`, que pode disparar com 0 frames decodados.
  useEffect(() => {
    if (!showVideo) return
    const v = videoRef.current
    if (!v) return

    let cancelled = false

    const tryPlay = () => {
      const p = v.play()
      if (p && typeof p.then === "function") {
        p.then(() => {
          if (!cancelled) setVideoReady(true)
        }).catch(() => {
          // Política de autoplay bloqueou ou erro de decode.
          // Mantém o poster cobrindo — o usuário não percebe.
          if (!cancelled) {
            setShowVideo(false)
          }
        })
      } else {
        // Browser sem retorno de Promise (muito antigo).
        if (!cancelled) setVideoReady(true)
      }
    }

    if (v.readyState >= 2) {
      tryPlay()
    } else {
      v.addEventListener("loadeddata", tryPlay, { once: true })
    }

    return () => {
      cancelled = true
      v.removeEventListener("loadeddata", tryPlay)
    }
  }, [showVideo])

  return (
    <>
      {/*
       * Poster — sempre presente. Some via opacity quando o
       * vídeo carrega o primeiro frame (videoReady=true).
       */}
      <div
        className={`specter-paper-breath absolute inset-0 h-full w-full transition-opacity duration-700 ease-out ${
          showVideo && videoReady ? "opacity-0" : "opacity-100"
        }`}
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
       * Vídeo — montado direto (sem probe). Se falhar carregar,
       * `onError` desliga e o poster volta a ser visível. Se
       * carregar, `onLoadedData` libera o crossfade.
       */}
      {showVideo ? (
        <video
          ref={videoRef}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-out ${
            videoReady ? "opacity-100" : "opacity-0"
          }`}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          poster="/specter-hero-poster.jpg"
          aria-hidden="true"
          disablePictureInPicture
          disableRemotePlayback
          controls={false}
          onLoadedData={() => setVideoReady(true)}
          onError={() => {
            setShowVideo(false)
            setVideoReady(false)
          }}
        >
          <source src="/videos/hero.mp4" type="video/mp4" />
        </video>
      ) : null}
    </>
  )
}
