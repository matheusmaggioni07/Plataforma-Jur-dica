import type { Metadata, Viewport } from "next"
import { Inter, Fraunces, Geist_Mono } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import { SpecterTransitionProvider } from "@/components/specter-transition"
import { CookieConsent } from "@/components/cookie-consent"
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

export const metadata: Metadata = {
  title: "Specter — IA projetada para o Direito e os serviços jurídicos.",
  description:
    "Specter é a inteligência artificial das bancas de elite. Pesquisa jurídica profunda, geração de peças, análise preditiva de magistrados, cálculos periciais, investigação patrimonial e dossiês completos — em uma plataforma única, segura e auditável.",
  generator: "v0.app",
  keywords: [
    "Specter",
    "Specter AI",
    "IA jurídica",
    "inteligência artificial para advogados",
    "advocacia",
    "jurisprudência",
    "análise preditiva",
    "peças processuais",
    "direito",
  ],
  openGraph: {
    title: "Specter — IA para o Direito",
    description:
      "A plataforma de IA construída para os escritórios mais exigentes do Brasil.",
    type: "website",
  },
}

export const viewport: Viewport = {
  themeColor: "#F7F2EA",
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
        {process.env.NODE_ENV === "production" && <Analytics />}
      </body>
    </html>
  )
}
