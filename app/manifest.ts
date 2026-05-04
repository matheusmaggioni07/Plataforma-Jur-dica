import type { MetadataRoute } from "next"

/**
 * Web App Manifest da Specter (PWA / "instalar como app" no Chrome,
 * Safari, Edge, e ícone na tela inicial do iOS/Android).
 *
 * As cores `background_color` e `theme_color` ficam no preto para que
 * a splashscreen e a barra de status do app combinem com a logo
 * (S branca em fundo preto).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Specter — Plataforma de IA para serviços jurídicos",
    short_name: "Specter",
    description:
      "Inteligência artificial jurídica personalizada para escritórios de advocacia e equipes jurídicas corporativas líderes em todo o mundo.",
    start_url: "/",
    display: "standalone",
    background_color: "#0A0A0A",
    theme_color: "#0A0A0A",
    orientation: "portrait",
    lang: "pt-BR",
    icons: [
      {
        src: "/specter-icon.png",
        sizes: "any",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/specter-icon.png",
        sizes: "any",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  }
}
