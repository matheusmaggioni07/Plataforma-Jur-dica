import {
  ScrollText,
  Brain,
  Calculator,
  Mic,
  Search,
  LayoutTemplate,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"

type Feature = {
  id: string
  index: string
  icon: LucideIcon
  title: string
  tagline: string
  description: string
  bullets: string[]
}

const features: Feature[] = [
  {
    id: "ross",
    index: "I",
    icon: ScrollText,
    title: "Ross",
    tagline: "Redator forense de elite",
    description:
      "Cria a peça processual perfeita do tipo escolhido, do zero. Mais de 70 modelos calibrados para cada rito brasileiro, prontos para o refino com Harvey.",
    bullets: [
      "Catálogo de mais de 70 peças processuais",
      "Estrutura, linguagem e citações em padrão pericial",
      "Pronto para refino jurimétrico com o Harvey",
    ],
  },
  {
    id: "harvey",
    index: "II",
    icon: Brain,
    title: "Harvey",
    tagline: "Calibrador jurimétrico ao DNA do julgador",
    description:
      "Pega a peça do Ross e a refina ao perfil do magistrado do caso: DataJud do CNJ, raspagem de tribunais, doutrina de estimação, súmulas favoritas, taxa de reforma em STJ/STF e produção acadêmica do próprio juiz.",
    bullets: [
      "DataJud + raspagem de inteiros teores",
      "NLP de doutrina e súmulas preferidas do juiz",
      "Termômetro de rigor — blindagem contra reforma",
    ],
  },
  {
    id: "louis",
    index: "III",
    icon: Calculator,
    title: "Louis",
    tagline: "Perícia contábil multiespecialista",
    description:
      "13 módulos especializados — Correção, Trabalhista, FGTS, PASEP, RMC/RCC, Superendividamento, Revisional, Dosimetria, Progressão, Aluguel, Pensão, INSS e Divórcio. Cada cálculo entrega memória analítica com fundamentação legal pronta para protocolar.",
    bullets: [
      "13 calculadoras com fundamentação legal embutida",
      "Memória de cálculo ano a ano, auditável",
      "Resultados em padrão pericial — resistem a impugnação",
    ],
  },
  {
    id: "saul",
    index: "IV",
    icon: Mic,
    title: "Saul",
    tagline: "Inteligência sensorial e auditoria de provas",
    description:
      "Whisper-large-v3 transcreve áudios e vídeos com timestamps; o Saul identifica oradores, cruza o que foi dito com os documentos do processo e devolve mapa de contradições, hesitações, alertas de risco de mentira e perguntas de acareação.",
    bullets: [
      "Transcrição forense Whisper + diarização automática",
      "Cross-reference áudio × documentos do processo",
      "Mapa de calor com perguntas de acareação geradas",
    ],
  },
  {
    id: "sherlock",
    index: "V",
    icon: Search,
    title: "Sherlock",
    tagline: "Inteligência investigativa e busca patrimonial",
    description:
      "Localiza ativos, bens e rastros financeiros ocultos. Varredura profunda via BrasilAPI (CNPJ, QSA, capital social), cruzamento OSINT em editais de leilão, JUCESP, Jusbrasil/Escavador, e radar de solvência via redes sociais. Transforma a fase de execução em precisão cirúrgica.",
    bullets: [
      "BrasilAPI + ReceitaWS — QSA, capital social e situação cadastral",
      "OSINT: editais de leilão, juntas comerciais, Jusbrasil, Escavador",
      "Radar de solvência e detecção de fraude à execução",
    ],
  },
  {
    id: "architect",
    index: "VI",
    icon: LayoutTemplate,
    title: "Architect",
    tagline: "Sites de elite para escritórios",
    description:
      "Gera sites institucionais já otimizados para conversão de clientes, com design de banca top-tier, performance impecável e copy jurídico calibrado para autoridade.",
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
  const Icon = feature.icon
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
          className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-secondary text-foreground transition-colors group-hover:border-foreground group-hover:bg-foreground group-hover:text-background"
        >
          <Icon className="h-4 w-4" strokeWidth={1.6} />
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
              className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-gold"
            />
            <span>{b}</span>
          </li>
        ))}
      </ul>

      {/* corner glow */}
      <span
        aria-hidden
        className="pointer-events-none absolute -right-20 -top-20 h-44 w-44 rounded-full bg-[radial-gradient(circle,oklch(0.62_0.11_70_/_0.14)_0%,transparent_70%)] opacity-0 transition-opacity duration-500 group-hover:opacity-100"
      />
    </article>
  )
}
