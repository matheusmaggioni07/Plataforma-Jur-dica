import type { Metadata, Viewport } from "next"
import { Inter, Fraunces, Geist_Mono } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import "./globals.css"

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
})

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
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
  title: "Better Call AI — Inteligência Jurídica Para Quem Joga Para Ganhar",
  description:
    "A plataforma jurídica de elite. Geração de peças, análise preditiva de magistrados, cálculos de precisão, transcrição forense e dossiês completos. Construída para advogados que jogam para ganhar.",
  generator: "v0.app",
  keywords: [
    "Better Call AI",
    "IA jurídica",
    "advocacia",
    "jurisprudência",
    "análise preditiva",
    "peças processuais",
    "direito",
  ],
  openGraph: {
    title: "Better Call AI",
    description: "Inteligência Jurídica Para Quem Joga Para Ganhar.",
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
        {children}
        {process.env.NODE_ENV === "production" && <Analytics />}
      </body>
    </html>
  )
}
