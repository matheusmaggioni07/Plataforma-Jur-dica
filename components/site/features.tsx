import type { ReactNode } from "react"
import {
  ScrollText,
  Brain,
  Calculator,
  Scan,
  FileSearch,
  LayoutTemplate,
} from "lucide-react"

type Feature = {
  id: string
  index: string
  title: string
  tagline: string
  description: string
  icon: ReactNode
  bullets: string[]
}

const features: Feature[] = [
  {
    id: "louis",
    index: "03",
    icon: Calculator,
    name: "Louis",
    tagline: "Perícia contábil multiespecialista",
    description:
      "13 módulos especializados de cálculo jurídico — Correção, Trabalhista, FGTS, PASEP, RMC/RCC, Superendividamento, Revisional, Dosimetria, Progressão, Aluguel, Pensão, INSS e Divórcio. Cada cálculo entrega memória analítica com fundamentação legal pronta para protocolar.",
    bullets: [
      "13 calculadoras com fundamentação legal embutida",
      "Memória de cálculo ano a ano, auditável",
      "Resultados em padrão pericial — resistem a impugnação",
    ],
  },
  {
    id: "saul",
    index: "04",
    icon: Mic,
    name: "Saul",
    tagline: "Inteligência sensorial e auditoria de provas",
    description:
      "Whisper-large-v3 transcreve áudios e vídeos com precisão milimétrica e timestamps; o Saul identifica oradores, cruza o que foi dito com os documentos do processo e devolve mapa de contradições, hesitações, alertas de risco de mentira e perguntas de acareação prontas para a audiência.",
    bullets: [
      "Transcrição forense Whisper + diarização automática",
      "Cross-reference áudio × documentos do processo",
      "Mapa de calor com perguntas de acareação geradas",
    ],
  },
  {
    id: "harvey",
    index: "II",
    title: "Harvey",
    tagline: "Calibrador jurimétrico — vestida ao DNA do julgador",
    description:
      "Harvey é o sócio sênior: pega a peça do Ross e a refina ao perfil do magistrado do caso. Cruza DataJud do CNJ, raspagem de portais de tribunais, doutrina de estimação do juiz, súmulas mais citadas, manias processuais, taxa de reforma em STJ/STF e produção acadêmica do próprio julgador. A peça sai escrita para quem vai julgar.",
    icon: <Brain className="h-5 w-5" aria-hidden />,
    bullets: [
      "DataJud do CNJ + raspagem de portais de TJs, TRFs, STJ e STF",
      "NLP da doutrina de estimação e súmulas preferidas do juiz",
      "Termômetro de rigor: blindagem contra reforma em instância superior",
    ],
  },
  {
    id: "louis",
    index: "03",
    icon: Calculator,
    name: "Louis",
    tagline: "Perícia contábil multiespecialista",
    description:
      "13 módulos especializados de cálculo jurídico — Correção, Trabalhista, FGTS, PASEP, RMC/RCC, Superendividamento, Revisional, Dosimetria, Progressão, Aluguel, Pensão, INSS e Divórcio. Cada cálculo entrega memória analítica com fundamentação legal pronta para protocolar.",
    bullets: [
      "13 calculadoras com fundamentação legal embutida",
      "Memória de cálculo ano a ano, auditável",
      "Resultados em padrão pericial — resistem a impugnação",
    ],
  },
  {
    id: "scanner",
    index: "IV",
    title: "Scanner de Provas e Áudio",
    tagline: "Transcrição forense em tempo real",
    description:
      "Transcreve audiências ao vivo, indexa cada minuto e identifica contradições entre depoimentos. A inteligência que ouve por você o que ninguém percebeu.",
    icon: <Scan className="h-5 w-5" aria-hidden />,
    bullets: [
      "Transcrição com identificação de locutores",
      "Detecção automática de contradições",
      "Linha do tempo cruzada com peças do processo",
    ],
  },
  {
    id: "dossie-total",
    index: "V",
    title: "Dossiê Total",
    tagline: "Inteligência completa sobre a contraparte",
    description:
      "Realiza todas as consultas legais e buscas patrimoniais possíveis sobre pessoas físicas e jurídicas. Vínculos societários, processos, ativos, comportamento processual — em um só relatório.",
    icon: <FileSearch className="h-5 w-5" aria-hidden />,
    bullets: [
      "Mapeamento patrimonial e societário",
      "Histórico processual em todas as instâncias",
      "Alertas automáticos de movimentação relevante",
    ],
  },
  {
    id: "architect",
    index: "VI",
    title: "Architect",
    tagline: "Sites de elite para escritórios",
    description:
      "Gera sites institucionais já otimizados para conversão de clientes, com design de banca top-tier, performance impecável e copy jurídico calibrado para autoridade.",
    icon: <LayoutTemplate className="h-5 w-5" aria-hidden />,
    bullets: [
      "Templates premium prontos para sua banca",
      "SEO jurídico e funis de captação integrados",
      "Implantação em horas, não em meses",
    ],
  },
]

export function Features() {
  return (
    <section
      id="funcionalidades"
      aria-label="Funcionalidades da plataforma"
      className="relative mx-auto w-full max-w-7xl px-6 py-24 lg:px-10 lg:py-32"
    >
      <div className="mb-16 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-xl">
          <span className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
            02 — O Terminal
          </span>
          <h2 className="mt-4 font-serif text-4xl leading-tight tracking-tight text-foreground text-balance md:text-6xl">
            Seis instrumentos.
            <br />
            <span className="italic text-muted-foreground">Um único veredito:</span>{" "}
            <span className="gold-text italic">vitória.</span>
          </h2>
        </div>
        <p className="max-w-md text-pretty text-sm leading-relaxed text-muted-foreground md:text-base">
          Cada módulo foi forjado para uma fase decisiva da batalha jurídica.
          Juntos, formam o terminal mais letal já construído para a
          advocacia brasileira.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {features.map((feature) => (
          <FeatureCard key={feature.id} feature={feature} />
        ))}
      </div>
    </section>
  )
}

function FeatureCard({ feature }: { feature: Feature }) {
  return (
    <article
      className="glass-card group relative flex h-full flex-col gap-5 overflow-hidden rounded-2xl p-7"
      aria-labelledby={`feature-${feature.id}-title`}
    >
      {/* Index */}
      <div className="flex items-center justify-between">
        <span className="font-serif text-xs italic tracking-[0.3em] text-muted-foreground">
          {feature.index}
        </span>
        <span
          aria-hidden
          className="flex h-9 w-9 items-center justify-center rounded-full border border-neon/30 bg-neon/5 text-foreground transition-colors group-hover:border-neon/60 group-hover:text-gold"
        >
          {feature.icon}
        </span>
      </div>

      {/* Title */}
      <div className="flex flex-col gap-2">
        <h3
          id={`feature-${feature.id}-title`}
          className="font-serif text-2xl tracking-tight text-foreground"
        >
          {feature.title}
        </h3>
        <p className="text-[11px] uppercase tracking-[0.18em] text-gold/80">
          {feature.tagline}
        </p>
      </div>

      {/* Description */}
      <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
        {feature.description}
      </p>

      {/* Bullets */}
      <ul className="mt-auto flex flex-col gap-2.5 pt-4">
        {feature.bullets.map((b) => (
          <li
            key={b}
            className="flex items-start gap-2.5 text-xs leading-relaxed text-foreground/80"
          >
            <span
              aria-hidden
              className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-gold shadow-[0_0_6px_oklch(0.78_0.13_85_/_0.7)]"
            />
            <span>{b}</span>
          </li>
        ))}
      </ul>

      {/* corner glow */}
      <span
        aria-hidden
        className="pointer-events-none absolute -right-20 -top-20 h-44 w-44 rounded-full bg-[radial-gradient(circle,oklch(0.62_0.25_295_/_0.18)_0%,transparent_70%)] opacity-0 transition-opacity duration-500 group-hover:opacity-100"
      />
    </article>
  )
}
