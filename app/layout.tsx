import type { Metadata, Viewport } from "next"
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import "./globals.css"

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
})

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
})

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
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
  themeColor: "#000000",
  colorScheme: "dark",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${geist.variable} ${geistMono.variable} ${instrumentSerif.variable} bg-background dark`}
    >
      <body className="font-sans antialiased bg-background text-foreground selection:bg-gold/30">
        {children}
        {process.env.NODE_ENV === "production" && <Analytics />}
      </body>
    </html>
  )
}
