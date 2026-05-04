import type { Metadata, Viewport } from "next"
import { Inter, Fraunces, Geist_Mono } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import { SpecterTransitionProvider } from "@/components/specter-transition"
import { CookieConsent } from "@/components/cookie-consent"
import { Toaster } from "@/components/ui/sonner"
import "./globals.css"

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
})

const fraunces = Fraunces({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-fraunces",
  display: "swap",
  axes: ["opsz"],
})

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
})

/**
 * SEO global da Specter.
 *
 * O `title` e `description` abaixo são exatamente o copy aprovado para
 * aparecer nos resultados do Google (modelo Harvey). Mantemos a
 * descrição idêntica em `description`, `openGraph.description` e
 * `twitter.description` para que apareça igual no Google, no
 * WhatsApp/LinkedIn (OG) e no Twitter/X.
 *
 * `metadataBase` é obrigatório para o Next.js resolver as URLs
 * absolutas das imagens OG; aponta para o domínio canônico de produção.
 */
const SITE_TITLE =
  "Specter | Plataforma de IA para serviços jurídicos e profissionais"
const SITE_DESCRIPTION =
  "Inteligência artificial jurídica personalizada para escritórios de advocacia e equipes jurídicas corporativas líderes em todo o mundo. Specter cria qualquer peça jurídica e refina com base no perfil do julgador."

export const metadata: Metadata = {
  metadataBase: new URL("https://specter.ia.br"),
  title: {
    default: SITE_TITLE,
    template: "%s | Specter",
  },
  description: SITE_DESCRIPTION,
  applicationName: "Specter",
  generator: "v0.app",
  keywords: [
    "Specter",
    "Specter IA",
    "Specter AI",
    "plataforma de IA jurídica",
    "IA para advogados",
    "inteligência artificial jurídica",
    "advocacia com IA",
    "geração de peças jurídicas",
    "análise preditiva de julgadores",
    "pesquisa jurídica com IA",
    "departamento jurídico",
    "escritório de advocacia",
  ],
  authors: [{ name: "Specter", url: "https://specter.ia.br" }],
  creator: "Specter",
  publisher: "Specter",
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: [
      { url: "/icon.png", type: "image/png" },
      { url: "/specter-icon.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/icon.png",
    apple: "/apple-icon.png",
  },
  manifest: "/manifest.webmanifest",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: "https://specter.ia.br",
    siteName: "Specter",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: "/specter-og.jpg",
        width: 1200,
        height: 630,
        alt: "Specter — Plataforma de IA para serviços jurídicos",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ["/specter-og.jpg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  category: "Legal Technology",
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F2EA" },
    { media: "(prefers-color-scheme: dark)", color: "#0A0A0A" },
  ],
  colorScheme: "light",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${inter.variable} ${fraunces.variable} ${geistMono.variable} bg-background`}
    >
      <body className="font-sans antialiased bg-background text-foreground selection:bg-gold/25">
        <SpecterTransitionProvider>{children}</SpecterTransitionProvider>
        <CookieConsent />
        <Toaster
          position="top-center"
          richColors
          closeButton
          toastOptions={{
            classNames: {
              toast:
                "font-sans !rounded-xl !border-border/70 !bg-background/95 !text-foreground !shadow-[0_8px_28px_-12px_rgba(0,0,0,0.18)] backdrop-blur-md",
              title: "!text-[13.5px] !font-medium !tracking-[-0.005em]",
              description: "!text-[12px] !text-muted-foreground",
            },
          }}
        />
        {process.env.NODE_ENV === "production" && <Analytics />}
      </body>
    </html>
  )
}
