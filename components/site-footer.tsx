import Link from "next/link"

/**
 * Footer editorial estilo harvey.ai:
 *  - Fundo escuro contínuo a partir do CTA final
 *  - Wordmark "S" gigante serifado à esquerda
 *  - 5 colunas de links em sans (Plataforma / Soluções / Empresa / Recursos / Seguir)
 *  - Filete final com copyright + nota de conformidade
 */

// Cada coluna aponta para uma página real do site Specter (não mais
// para âncoras da home). As rotas /plataforma/[modulo], /solucoes/[slug]
// e /legal/[doc] são geradas estaticamente a partir dos dados em
// lib/site-pages/. Manter labels alinhados a esses slugs.
const COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: "Plataforma",
    links: [
      { label: "Ross", href: "/plataforma/ross" },
      { label: "Harvey", href: "/plataforma/harvey" },
      { label: "Louis", href: "/plataforma/louis" },
      { label: "Saul", href: "/plataforma/saul" },
      { label: "Sherlock", href: "/plataforma/sherlock" },
      { label: "Architect", href: "/plataforma/architect" },
      { label: "Donna", href: "/plataforma/donna" },
      { label: "Conselho", href: "/plataforma/conselho" },
    ],
  },
  {
    title: "Soluções",
    links: [
      { label: "Bancas full-service", href: "/solucoes/bancas-full-service" },
      { label: "Boutiques de litígio", href: "/solucoes/boutiques-de-litigio" },
      {
        label: "Departamentos jurídicos",
        href: "/solucoes/departamentos-juridicos",
      },
      {
        label: "Tributário e empresarial",
        href: "/solucoes/tributario-e-empresarial",
      },
    ],
  },
  {
    title: "Empresa",
    links: [
      { label: "Manifesto", href: "/manifesto" },
      { label: "Clientes", href: "/clientes" },
      { label: "Carreiras", href: "/carreiras" },
      { label: "Imprensa", href: "/imprensa" },
    ],
  },
  {
    title: "Recursos",
    links: [
      { label: "Central de ajuda", href: "/central-de-ajuda" },
      { label: "Documentação", href: "/documentacao" },
      { label: "Status", href: "/status" },
      { label: "Segurança", href: "/seguranca" },
    ],
  },
  {
    title: "Jurídico",
    links: [
      { label: "Termos de uso", href: "/legal/termos-de-uso" },
      { label: "Privacidade", href: "/legal/privacidade" },
      { label: "LGPD", href: "/legal/lgpd" },
      { label: "Conformidade OAB", href: "/legal/conformidade-oab" },
    ],
  },
]

export function SiteFooter() {
  const year = new Date().getFullYear()
  return (
    <footer className="relative bg-foreground text-background">
      <div className="mx-auto w-full max-w-[1320px] px-6 pb-12 pt-20 lg:px-10 lg:pt-24">
        <div className="grid gap-14 lg:grid-cols-[1fr_2.4fr]">
          {/* Wordmark gigante */}
          <Link href="/" aria-label="Specter — início">
            <span className="font-serif text-[120px] leading-none tracking-[-0.04em] text-background">
              S
            </span>
          </Link>

          {/* 5 colunas */}
          <div className="grid grid-cols-2 gap-x-8 gap-y-12 sm:grid-cols-3 lg:grid-cols-5">
            {COLUMNS.map((col) => (
              <div key={col.title}>
                <h4 className="text-[11px] uppercase tracking-[0.22em] text-background/55">
                  {col.title}
                </h4>
                <ul className="mt-5 flex flex-col gap-3">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      {/* Usamos next/link para preservar SPA-nav e prefetch
                          das rotas estáticas geradas em /plataforma, /solucoes
                          e /legal — todas internas. */}
                      <Link
                        href={l.href}
                        className="text-[13.5px] text-background/85 transition-colors hover:text-background"
                      >
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-20 flex flex-col items-start justify-between gap-3 border-t border-background/15 pt-8 text-[11px] uppercase tracking-[0.22em] text-background/55 sm:flex-row sm:items-center">
          <span>© {year} Specter — Todos os direitos reservados.</span>
          <span>LGPD · ISO 27001 · CNJ Provimento 205</span>
        </div>
      </div>
    </footer>
  )
}
