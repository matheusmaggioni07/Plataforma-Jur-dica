"use client"

import { useEffect, useState } from "react"
import { Loader2 } from "lucide-react"

interface Props {
  title: string
  description?: string
  /** Etapas que vão "passar" abaixo do título — apenas decorativas. */
  steps?: string[]
}

/**
 * Tela de loading do Ross — usada nas transições "Iniciando geração",
 * "Gerando perguntas personalizadas", "Preparando a estrutura da peça".
 *
 * Mostra um pulse forte no centro com ticker textual leve para o usuário
 * sentir que algo está acontecendo. Sem barra de progresso fake — apenas
 * um shimmer sutil com palavras ciclando.
 */
export function RossLoadingScreen({ title, description, steps }: Props) {
  const [tickIndex, setTickIndex] = useState(0)

  useEffect(() => {
    if (!steps || steps.length === 0) return
    const id = setInterval(() => {
      setTickIndex((i) => (i + 1) % steps.length)
    }, 1800)
    return () => clearInterval(id)
  }, [steps])

  return (
    <div className="glass-card flex min-h-[420px] flex-col items-center justify-center gap-6 rounded-2xl p-10 text-center">
      <div className="relative">
        <span
          aria-hidden
          className="absolute inset-0 -m-3 animate-ping rounded-full border border-foreground/20"
        />
        <span
          aria-hidden
          className="flex h-14 w-14 items-center justify-center rounded-full border border-foreground/40 bg-foreground/[0.04] text-foreground"
        >
          <Loader2 className="h-5 w-5 animate-spin" strokeWidth={1.5} />
        </span>
      </div>
      <div className="flex flex-col items-center gap-2">
        <p className="text-[10px] uppercase tracking-[0.32em] text-muted-foreground">
          Ross em operação
        </p>
        <h2 className="font-serif text-2xl tracking-tight text-foreground sm:text-3xl">
          {title}
        </h2>
        {description ? (
          <p className="max-w-md text-pretty text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {steps && steps.length > 0 ? (
        <div className="flex h-6 items-center gap-2 font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground/80">
          <span aria-hidden className="h-1.5 w-1.5 animate-pulse rounded-full bg-foreground/70" />
          <span key={tickIndex} className="animate-in fade-in duration-500">
            {steps[tickIndex]}
          </span>
        </div>
      ) : null}
    </div>
  )
}
