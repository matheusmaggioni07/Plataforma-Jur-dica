"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { cn } from "@/lib/utils"

/**
 * Splash de transição estilo harvey.ai — um único monograma "S"
 * em um card branco com sombra suave, sobre fundo cream.
 *
 * Arquitetura:
 *  - O Provider fica montado em app/layout.tsx, FORA da árvore que
 *    troca durante a navegação. Assim o overlay não pisca quando o
 *    usuário muda de rota.
 *  - SpecterLink (componente irmão) chama `show()` no clique,
 *    espera ~700ms para a animação ser percebida e só então
 *    dispara `router.push`. Auto-esconde após 1.5s como fail-safe
 *    se a rota destino demorar a montar.
 *  - Respeita `prefers-reduced-motion`: corta animação e fica
 *    estático, mas ainda visível.
 */

type Ctx = {
  show: () => void
  hide: () => void
  visible: boolean
}

const SpecterTransitionCtx = createContext<Ctx | null>(null)

export function useSpecterTransition() {
  const ctx = useContext(SpecterTransitionCtx)
  if (!ctx) {
    // Fora do provider: no-op silencioso para não quebrar.
    return {
      show: () => {},
      hide: () => {},
      visible: false,
    }
  }
  return ctx
}

export function SpecterTransitionProvider({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(false)
  const hideTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clear = () => {
    if (hideTimeout.current) {
      clearTimeout(hideTimeout.current)
      hideTimeout.current = null
    }
  }

  const show = useCallback(() => {
    clear()
    setVisible(true)
    // Fail-safe: depois de 1.5s, força hide com fade.
    hideTimeout.current = setTimeout(() => {
      setVisible(false)
    }, 1500)
  }, [])

  const hide = useCallback(() => {
    clear()
    setVisible(false)
  }, [])

  useEffect(() => () => clear(), [])

  return (
    <SpecterTransitionCtx.Provider value={{ show, hide, visible }}>
      {children}
      <SpecterSplashOverlay visible={visible} />
    </SpecterTransitionCtx.Provider>
  )
}

function SpecterSplashOverlay({ visible }: { visible: boolean }) {
  return (
    <div
      aria-hidden={!visible}
      role="presentation"
      className={cn(
        "pointer-events-none fixed inset-0 z-[9999] flex items-center justify-center",
        "transition-opacity duration-[450ms] ease-[cubic-bezier(0.22,0.61,0.36,1)]",
        visible ? "opacity-100" : "opacity-0",
      )}
      style={{
        // Fundo cream do design Specter
        background: "oklch(0.965 0.012 80)",
        // Quando estiver visível, entra rápido; quando esconder, atrasa
        // levemente para a página destino já estar montada por baixo.
        transitionDelay: visible ? "0ms" : "120ms",
      }}
    >
      <div
        className={cn(
          "specter-splash-card relative flex h-[88px] w-[88px] items-center justify-center overflow-hidden rounded-2xl bg-white",
          "shadow-[0_2px_30px_-6px_oklch(0_0_0/0.08),0_0_0_1px_oklch(0_0_0/0.04)]",
          visible ? "specter-splash-in" : "",
        )}
      >
        <span
          className={cn(
            "specter-splash-letter font-serif text-[58px] leading-none tracking-[-0.02em] text-foreground",
          )}
        >
          S
        </span>
        {/* Linha de varredura horizontal — atravessa o card de cima a baixo
            em loop infinito enquanto o splash está visível. Profissional,
            sutil, mesma assinatura visual do quadrado H do Harvey. */}
        <span
          aria-hidden="true"
          className="specter-splash-sweep pointer-events-none absolute inset-x-0 top-0 h-px"
        />
      </div>
    </div>
  )
}
