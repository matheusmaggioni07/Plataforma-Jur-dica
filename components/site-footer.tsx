import Link from "next/link"
import { Scale } from "lucide-react"

const COLUMNS: {
  title: string
  links: { label: string; href: string }[]
}[] = [
  {
    title: "Plataforma",
    links: [
      { label: "The Closer", href: "#plataforma" },
      { label: "Mente do Julgador", href: "#plataforma" },
      { label: "Cálculo Letal", href: "#plataforma" },
      { label: "Scanner de Provas", href: "#plataforma" },
      { label: "Dossiê Total", href: "#plataforma" },
      { label: "Architect", href: "#plataforma" },
    ],
  },
  {
    title: "Empresa",
    links: [
      { label: "Manifesto", href: "#manifesto" },
      { label: "Segurança", href: "#inteligencia" },
      { label: "Carreiras", href: "#" },
      { label: "Imprensa", href: "#" },
    ],
  },
  {
    title: "Jurídico",
    links: [
      { label: "Termos de Uso", href: "#" },
      { label: "Privacidade", href: "#" },
      { label: "LGPD", href: "#" },
      { label: "Conformidade OAB", href: "#" },
    ],
  },
]

export function SiteFooter() {
  return (
    <footer className="relative border-t border-border/60 px-6 pb-10 pt-20">
      <div className="mx-auto w-full max-w-7xl">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_2fr]">
          <div>
            <Link href="/" className="flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-sm border border-gold/40 bg-gold/10">
                <Scale className="h-3.5 w-3.5 text-gold" strokeWidth={1.5} />
              </div>
              <span className="font-serif text-lg tracking-tight text-foreground">
                Better Call <span className="italic text-gold">AI</span>
              </span>
            </Link>
            <p className="mt-5 max-w-sm text-pretty text-sm leading-relaxed text-muted-foreground">
              Inteligência artificial jurídica de elite. Construída no Brasil
              para advogados que jogam para ganhar.
            </p>
            <p className="mt-8 font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground/70">
              CNPJ 00.000.000/0001-00 — Av. Faria Lima, 4500 — São Paulo / SP
            </p>
          </div>

          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3">
            {COLUMNS.map((col) => (
              <div key={col.title}>
                <h4 className="font-mono text-[10px] uppercase tracking-[0.2em] text-foreground">
                  {col.title}
                </h4>
                <ul className="mt-5 flex flex-col gap-3">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <a
                        href={l.href}
                        className="text-[13px] text-muted-foreground transition-colors hover:text-foreground"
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

        <div className="mt-16 flex flex-col items-start justify-between gap-4 border-t border-border/60 pt-8 sm:flex-row sm:items-center">
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground/70">
            © {new Date().getFullYear()} Better Call AI. Todos os direitos
            reservados.
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground/70">
            v1.0 — Sigilo profissional preservado
          </span>
        </div>
      </div>
    </footer>
  )
}
