/**
 * Features — A plataforma Specter, em 8 produtos.
 * Estilo: cards editorial clean, sem hype, sem bullets com bolinha dourada.
 * Inspirado no card-grid de produto do harvey.ai (Assistant, Vault, Knowledge…).
 */

import {
  ScrollText,
  Brain,
  Calculator,
  Mic,
  Search,
  LayoutTemplate,
  CalendarHeart,
  Network,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"

type Feature = {
  id: string
  icon: LucideIcon
  title: string
  tagline: string
  description: string
}

const features: Feature[] = [
  {
    id: "ross",
    icon: ScrollText,
    title: "Ross",
    tagline: "Geração de peças",
    description:
      "Da inicial ao recurso especial. Estrutura, linguagem e citações em padrão pericial.",
  },
  {
    id: "harvey",
    icon: Brain,
    title: "Harvey",
    tagline: "Análise de magistrado",
    description:
      "DataJud, decisões anteriores e produção acadêmica. Calibra a peça ao DNA do julgador.",
  },
  {
    id: "louis",
    icon: Calculator,
    title: "Louis",
    tagline: "Cálculos periciais",
    description:
      "Treze módulos especializados. Memória auditável, ano a ano, em padrão judicial.",
  },
  {
    id: "saul",
    icon: Mic,
    title: "Saul",
    tagline: "Transcrição forense",
    description:
      "Diarização e timestamps. Mapa de contradições e perguntas de acareação prontos.",
  },
  {
    id: "sherlock",
    icon: Search,
    title: "Sherlock",
    tagline: "Investigação patrimonial",
    description:
      "QSA, capital social, editais e radar de fraude à execução em uma só varredura.",
  },
  {
    id: "architect",
    icon: LayoutTemplate,
    title: "Architect",
    tagline: "Sites institucionais",
    description:
      "Sites premium para bancas, com SEO jurídico e implantação em horas.",
  },
  {
    id: "donna",
    icon: CalendarHeart,
    title: "Donna",
    tagline: "Hub do escritório",
    description:
      "Workflows vivos, prazos críticos, audiências e CRM. A memória da banca.",
  },
  {
    id: "conselho",
    icon: Network,
    title: "Conselho",
    tagline: "Orquestrador",
    description:
      "Coordena os sete agentes em um único pedido. Pesquisa, executa, revisa.",
  },
]

export function Features() {
  return (
    <section
      id="plataforma"
      aria-label="A plataforma Specter"
      className="relative scroll-mt-24 border-t border-border/60 bg-background"
    >
      <div className="mx-auto w-full max-w-[1320px] px-6 py-28 lg:px-10 lg:py-36">
        {/* Heading */}
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr] md:items-end">
          <div className="max-w-[18ch]">
            <p className="text-[11px] uppercase tracking-[0.22em] text-foreground/55">
              Plataforma
            </p>
            <h2 className="mt-5 font-serif text-[44px] leading-[1.04] tracking-[-0.02em] text-foreground sm:text-[56px] md:text-[68px]">
              <span className="block">Oito produtos.</span>
              <span className="block text-foreground/40">
                Uma única plataforma.
              </span>
            </h2>
          </div>
          <p className="text-pretty text-[15px] leading-[1.6] text-foreground/70 md:text-[16px]">
            Cada produto resolve uma fase decisiva da atuação. Operam
            sozinhos — e se conectam quando o caso exige.
          </p>
        </div>

        {/* Grid */}
        <ul className="mt-16 grid gap-px overflow-hidden rounded-[2px] border border-border/60 bg-border/60 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <FeatureCard key={feature.id} feature={feature} />
          ))}
        </ul>
      </div>
    </section>
  )
}

function FeatureCard({ feature }: { feature: Feature }) {
  const Icon = feature.icon
  return (
    <li className="group relative flex flex-col gap-5 bg-background p-9 transition-colors hover:bg-secondary/40">
      <span
        aria-hidden
        className="flex h-9 w-9 items-center justify-center rounded-full border border-border/80 bg-card text-foreground/80 transition-colors group-hover:border-foreground/40 group-hover:text-foreground"
      >
        <Icon className="h-4 w-4" strokeWidth={1.5} />
      </span>

      <div className="flex flex-col gap-1.5">
        <h3 className="font-serif text-[26px] leading-tight tracking-[-0.012em] text-foreground">
          {feature.title}
        </h3>
        <p className="text-[12px] uppercase tracking-[0.2em] text-foreground/50">
          {feature.tagline}
        </p>
      </div>

      <p className="text-pretty text-[14.5px] leading-[1.6] text-foreground/72">
        {feature.description}
      </p>
    </li>
  )
}
