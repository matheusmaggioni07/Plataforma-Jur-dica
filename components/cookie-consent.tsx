"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { cn } from "@/lib/utils"

/**
 * Banner de consentimento de cookies — referência harvey.ai.
 *
 * Comportamento:
 *  - Lê `localStorage.specter_cookie_consent` no mount.
 *  - Se inexistente, anima entrada após 800ms (não compete com o
 *    paint inicial do hero cinematográfico).
 *  - "Aceitar tudo" / "Rejeitar tudo" gravam decisão e fecham.
 *  - "Mais opções" expande um painel inline com 3 toggles
 *    (essenciais sempre on, analítico, publicitário) e botão
 *    "Confirmar escolhas".
 *
 * UX:
 *  - Bottom-center, fixo. Glass card sobre cream com shadow editorial.
 *  - Não bloqueia a página (advogados odeiam modal-cookie no rosto).
 *  - Tipografia: Fraunces no título, Inter no corpo.
 *  - Acessibilidade: role="dialog" + aria-label, foco automático no
 *    botão primário, ESC fecha como "rejeitar".
 */

const STORAGE_KEY = "specter_cookie_consent"

type Decision =
  | { kind: "accepted-all" }
  | { kind: "rejected-all" }
  | { kind: "custom"; analytics: boolean; marketing: boolean }

type StoredDecision = Decision & { decidedAt: string }

function persist(decision: Decision) {
  try {
    const payload: StoredDecision = {
      ...decision,
      decidedAt: new Date().toISOString(),
    } as StoredDecision
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
  } catch {
    // Storage indisponível (modo privado etc.) — não trava UX.
  }
}

export function CookieConsent() {
  const [visible, setVisible] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [analytics, setAnalytics] = useState(true)
  const [marketing, setMarketing] = useState(false)

  useEffect(() => {
    let raw: string | null = null
    try {
      raw = window.localStorage.getItem(STORAGE_KEY)
    } catch {
      raw = null
    }
    if (raw) return // já decidiu — nem renderiza
    const t = setTimeout(() => setVisible(true), 800)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    if (!visible) return
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        persist({ kind: "rejected-all" })
        setVisible(false)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [visible])

  function acceptAll() {
    persist({ kind: "accepted-all" })
    setVisible(false)
  }
  function rejectAll() {
    persist({ kind: "rejected-all" })
    setVisible(false)
  }
  function saveCustom() {
    persist({ kind: "custom", analytics, marketing })
    setVisible(false)
  }

  if (!visible) return null

  return (
    <div
      role="dialog"
      aria-label="Consentimento de cookies"
      aria-live="polite"
      className={cn(
        "fixed inset-x-0 bottom-4 z-[80] flex justify-center px-4 sm:bottom-6",
      )}
    >
      <div
        className={cn(
          "specter-cookie-card",
          "w-full max-w-[640px] rounded-2xl border border-border/80 bg-background/96 p-6 shadow-[0_30px_80px_-30px_oklch(0.08_0.005_80_/_0.5)] backdrop-blur-xl sm:p-7",
        )}
      >
        <h2 className="font-serif text-[20px] tracking-[-0.012em] text-foreground">
          Nós usamos cookies
        </h2>
        <p className="mt-2 max-w-[58ch] text-pretty text-[13.5px] leading-relaxed text-foreground/70">
          Ao clicar em &ldquo;Aceitar tudo&rdquo;, você concorda com o
          armazenamento de cookies em seu dispositivo para fins funcionais,
          analíticos e publicitários.
        </p>

        {expanded ? (
          <ul className="mt-5 flex flex-col gap-3 border-t border-border/70 pt-5">
            <li className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[13.5px] font-medium text-foreground">
                  Essenciais
                </p>
                <p className="mt-0.5 text-[12.5px] leading-snug text-foreground/60">
                  Necessários para autenticação e segurança da sessão.
                </p>
              </div>
              <span className="mt-1 inline-flex h-5 w-9 items-center rounded-full bg-foreground/85 px-0.5">
                <span className="h-4 w-4 translate-x-4 rounded-full bg-background" />
              </span>
            </li>
            <li className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[13.5px] font-medium text-foreground">
                  Analítico
                </p>
                <p className="mt-0.5 text-[12.5px] leading-snug text-foreground/60">
                  Métricas anônimas para entender como a Specter é usada.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={analytics}
                onClick={() => setAnalytics((v) => !v)}
                className={cn(
                  "mt-1 inline-flex h-5 w-9 items-center rounded-full px-0.5 transition-colors",
                  analytics ? "bg-foreground/85" : "bg-foreground/20",
                )}
              >
                <span
                  className={cn(
                    "h-4 w-4 rounded-full bg-background transition-transform",
                    analytics ? "translate-x-4" : "translate-x-0",
                  )}
                />
              </button>
            </li>
            <li className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[13.5px] font-medium text-foreground">
                  Marketing
                </p>
                <p className="mt-0.5 text-[12.5px] leading-snug text-foreground/60">
                  Anúncios e remarketing para escritórios de advocacia.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={marketing}
                onClick={() => setMarketing((v) => !v)}
                className={cn(
                  "mt-1 inline-flex h-5 w-9 items-center rounded-full px-0.5 transition-colors",
                  marketing ? "bg-foreground/85" : "bg-foreground/20",
                )}
              >
                <span
                  className={cn(
                    "h-4 w-4 rounded-full bg-background transition-transform",
                    marketing ? "translate-x-4" : "translate-x-0",
                  )}
                />
              </button>
            </li>
          </ul>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-2">
          {expanded ? (
            <button
              type="button"
              onClick={saveCustom}
              autoFocus
              className="inline-flex h-10 items-center rounded-md bg-foreground px-5 text-[12.5px] font-medium tracking-[0.005em] text-background transition-[transform,filter] hover:scale-[1.01] hover:brightness-110"
            >
              Confirmar escolhas
            </button>
          ) : (
            <button
              type="button"
              onClick={acceptAll}
              autoFocus
              className="inline-flex h-10 items-center rounded-md bg-foreground px-5 text-[12.5px] font-medium tracking-[0.005em] text-background transition-[transform,filter] hover:scale-[1.01] hover:brightness-110"
            >
              Aceitar tudo
            </button>
          )}
          <button
            type="button"
            onClick={rejectAll}
            className="inline-flex h-10 items-center rounded-md border border-foreground/25 bg-background px-5 text-[12.5px] tracking-[0.005em] text-foreground transition-colors hover:border-foreground/55"
          >
            Rejeitar tudo
          </button>
          {!expanded ? (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="inline-flex h-10 items-center rounded-md border border-foreground/15 bg-background px-5 text-[12.5px] tracking-[0.005em] text-foreground/80 transition-colors hover:text-foreground"
            >
              Mais opções
            </button>
          ) : null}
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-4">
          <Link
            href="/privacy"
            className="text-[12px] text-foreground/55 underline-offset-[5px] hover:text-foreground hover:underline"
          >
            Veja nossa política de privacidade
          </Link>
          {expanded ? (
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="text-[12px] text-foreground/55 hover:text-foreground"
            >
              Voltar
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
