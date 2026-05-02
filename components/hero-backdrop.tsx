"use client"

import Image from "next/image"
import { useEffect, useRef, useState } from "react"

/**
 * HeroBackdrop — camada de fundo "video-ready" do hero.
 *
 * Comportamento (estilo harvey.ai):
 *
 *  1. SERVER-FIRST: o poster cinematográfico
 *     (/specter-hero-poster.jpg) com Ken Burns + paper-breath é
 *     renderizado IMEDIATAMENTE no markup. Garante First Contentful
 *     Paint instantâneo e nunca há flash preto, mesmo se JS falhar.
 *
 *  2. PROBE: no client, fazemos `HEAD /videos/hero.mp4`. Só
 *     renderizamos o `<video>` se o arquivo existir (status 200).
 *     Sem isso, o browser logaria 404 no console quando o usuário
 *     ainda não fez upload do vídeo.
 *
 *  3. CROSSFADE: quando o vídeo dispara `onLoadedData`, fazemos
 *     fade-in suave (700ms) sobre o poster. O poster permanece
 *     embaixo o tempo todo — se o vídeo der erro depois (rede cai),
 *     basta esconder o vídeo e o poster reassume sem buraco visual.
 *
 *  4. RESPECT: respeita `prefers-reduced-motion` e suspende o vídeo
 *     em mobile (≤768px) — onde um mp4 de fundo gasta dados,
 *     bateria e raramente roda 60fps. Nesses casos fica apenas o
 *     poster animado, que já é cinematográfico.
 *
 *  5. AUTOPLAY-SAFE: o `<video>` usa `muted` + `playsInline` +
 *     `autoPlay`, combo que satisfaz a policy de autoplay em todos
 *     os browsers modernos (Chrome, Safari, Firefox, Edge).
 *
 * Para ativar o vídeo em produção, basta colocar o arquivo em
 * `public/videos/hero.mp4` (recomendado: H.264, 1920x1080, 12-20s
 * em loop, ~3-6 MB, sem áudio). Opcionalmente também
 * `public/videos/hero.webm` (VP9) para clientes que preferem WebM.
 */
export function HeroBackdrop() {
  // "loading" → ainda não verificamos se há vídeo.
  // "video"   → vídeo confirmado, montamos o <video> element.
  // "poster"  → fica apenas o poster animado (mobile, RM, ou 404).
  const [mode, setMode] = useState<"loading" | "video" | "poster">("loading")
  const [videoReady, setVideoReady] = useState(false)
  const videoRef = useRef<HTMLVideoElement | null>(null)

  useEffect(() => {
    // SSR-safe: tudo aqui só roda no client.
    if (typeof window === "undefined") return

    // 1) Reduced-motion → desliga qualquer animação pesada,
    //    mantém só o still frame elegante.
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches
    if (reducedMotion) {
      setMode("poster")
      return
    }

    // 2) Apenas celulares PEQUENOS (≤480px) ficam no poster.
    //    Tablets (≥481px) já ganham o vídeo, igual ao harvey.ai —
    //    rodam 60fps confortavelmente e o impacto visual compensa.
    //    Em telas de smartphone reais o poster cinematográfico já
    //    é convincente e poupa dados/bateria.
    const isPhone = window.matchMedia("(max-width: 480px)").matches
    if (isPhone) {
      setMode("poster")
      return
    }

    // 3) Probe: vídeo existe?
    let alive = true
    const ctrl =
      typeof AbortController !== "undefined" ? new AbortController() : null
    fetch("/videos/hero.mp4", {
      method: "HEAD",
      signal: ctrl?.signal,
      cache: "force-cache",
    })
      .then((r) => {
        if (!alive) return
        // status 2xx = arquivo presente → ativa vídeo.
        // qualquer outra coisa (404 do dev sem upload, 5xx) → fica
        // no poster sem polluir o console.
        if (r.ok) setMode("video")
        else setMode("poster")
      })
      .catch(() => {
        if (alive) setMode("poster")
      })

    return () => {
      alive = false
      ctrl?.abort()
    }
  }, [])

  return (
    <>
      {/*
       * Poster — SEMPRE renderizado (fallback definitivo).
       * Fica visível em opacity:1 enquanto o vídeo não está
       * pronto; ao confirmar `onLoadedData` desbotamos para 0
       * com transição de 700ms, deixando o vídeo emergir.
       */}
      <div
        className={`specter-paper-breath absolute inset-0 h-full w-full transition-opacity duration-700 ease-out ${
          mode === "video" && videoReady ? "opacity-0" : "opacity-100"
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
       * Vídeo — só montado quando o probe confirma 200.
       * Crossfade in via opacity ligado ao `videoReady`.
       *
       * Uso de muted + playsInline + autoPlay: combo necessário
       * para autoplay em todos os browsers modernos.
       *
       * preload="auto": baixa o vídeo agressivamente já que ele é
       * o herói da página. Como gating-eamos por HEAD-probe, só
       * pagamos esse custo quando o arquivo realmente existe.
       */}
      {mode === "video" ? (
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
          // Impede que o vídeo seja "puxado" para PiP / AirPlay.
          // É decoração de fundo, não conteúdo consumível — o
          // usuário acionando isso por engano quebra o hero.
          disablePictureInPicture
          disableRemotePlayback
          // Garante que controles nativos NUNCA aparecem mesmo
          // se algum browser tentar renderizar.
          controls={false}
          onLoadedData={() => setVideoReady(true)}
          onError={() => {
            // Vídeo quebrou após carregar (rede cortou, codec não
            // suportado). Volta para o poster sem deixar buraco.
            setMode("poster")
            setVideoReady(false)
          }}
        >
          <source src="/videos/hero.mp4" type="video/mp4" />
        </video>
      ) : null}
    </>
  )
}
