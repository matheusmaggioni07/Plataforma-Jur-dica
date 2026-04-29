import Link from "next/link"

/**
 * Footer editorial estilo harvey.ai:
 *  - Fundo escuro contínuo a partir do CTA final
 *  - Wordmark "S" gigante serifado à esquerda
 *  - 5 colunas de links em sans (Plataforma / Soluções / Empresa / Recursos / Seguir)
 *  - Filete final com copyright + nota de conformidade
 */

const COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: "Plataforma",
    links: [
      { label: "Ross", href: "#plataforma" },
      { label: "Harvey", href: "#plataforma" },
      { label: "Louis", href: "#plataforma" },
      { label: "Saul", href: "#plataforma" },
      { label: "Sherlock", href: "#plataforma" },
      { label: "Architect", href: "#plataforma" },
    ],
  },
  {
    title: "Soluções",
    links: [
      { label: "Bancas full-service", href: "#solucoes" },
      { label: "Boutiques de litígio", href: "#solucoes" },
      { label: "Departamentos jurídicos", href: "#solucoes" },
      { label: "Tributário e empresarial", href: "#solucoes" },
    ],
  },
  {
    title: "Empresa",
    links: [
      { label: "Manifesto", href: "#manifesto" },
      { label: "Clientes", href: "#clientes" },
      { label: "Carreiras", href: "#" },
      { label: "Imprensa", href: "#" },
    ],
  },
  {
    title: "Recursos",
    links: [
      { label: "Central de ajuda", href: "#" },
      { label: "Documentação", href: "#" },
      { label: "Status", href: "#" },
      { label: "Segurança", href: "#seguranca" },
    ],
  },
  {
    title: "Jurídico",
    links: [
      { label: "Termos de uso", href: "#" },
      { label: "Privacidade", href: "#" },
      { label: "LGPD", href: "#" },
      { label: "Conformidade OAB", href: "#" },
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
                      <a
                        href={l.href}
                        className="text-[13.5px] text-background/85 transition-colors hover:text-background"
                      >
                        {l.label}
                      </a>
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
