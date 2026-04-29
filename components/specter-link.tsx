"use client"

import Link, { type LinkProps } from "next/link"
import { useRouter } from "next/navigation"
import { type AnchorHTMLAttributes, type ReactNode } from "react"
import { useSpecterTransition } from "./specter-transition"

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "onClick"> &
  LinkProps & {
    children: ReactNode
    /** Atraso antes de navegar (ms). Default 700ms — tempo da animação ser percebida. */
    splashMs?: number
  }

/**
 * <SpecterLink /> — Link que dispara o splash de transição
 * (monograma "S" em card branco) antes de navegar.
 *
 * Comportamento:
 *  - Clique simples: mostra splash, espera `splashMs` (default 700ms),
 *    depois faz router.push para a rota destino.
 *  - Clique com modificadores (Ctrl/Cmd/Shift) ou middle-click:
 *    deixa o Link nativo abrir em nova aba sem splash.
 *  - Mantém prefetch automático do Next para a rota destino estar
 *    pronta quando o splash terminar.
 */
export function SpecterLink({
  href,
  children,
  splashMs = 700,
  prefetch,
  ...rest
}: Props) {
  const router = useRouter()
  const { show } = useSpecterTransition()

  const target = typeof href === "string" ? href : (href as { pathname?: string })?.pathname ?? "/"

  return (
    <Link
      href={href}
      prefetch={prefetch}
      onClick={(e) => {
        if (
          e.defaultPrevented ||
          e.metaKey ||
          e.ctrlKey ||
          e.shiftKey ||
          e.altKey ||
          e.button !== 0
        ) {
          return
        }
        e.preventDefault()
        show()
        window.setTimeout(() => {
          router.push(target)
        }, splashMs)
      }}
      {...rest}
    >
      {children}
    </Link>
  )
}
