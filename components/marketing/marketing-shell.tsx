import type { ReactNode } from "react"
import { SiteHeader } from "@/components/site-header"
import { SiteFooter } from "@/components/site-footer"

/**
 * Shell padrão para todas as subpáginas institucionais (não-home):
 *  - Header sólido desde o carregamento (sem hero transparente atrás)
 *  - Espaçamento superior reservando a topbar utility (h-9) + o header (h-16)
 *  - Footer dark idêntico ao da home
 *
 * Replica a estrutura usada em harvey.ai/platform/* e harvey.ai/legal/*.
 */
export function MarketingShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-background text-foreground">
      <SiteHeader forceSolid />
      {/* Compensação: 9 (topbar) + 16 (header) = 25 → pt-25 não existe, uso 24+1 */}
      <main className="pt-[100px]">{children}</main>
      <SiteFooter />
    </div>
  )
}
