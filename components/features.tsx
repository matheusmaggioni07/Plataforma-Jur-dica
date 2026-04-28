import {
  FileSignature,
  BrainCircuit,
  Calculator,
  Mic,
  ScanSearch,
  LayoutTemplate,
} from "lucide-react"
import type { LucideIcon } from "lucide-react"

type Feature = {
  id: string
  index: string
  icon: LucideIcon
  name: string
  tagline: string
  description: string
  bullets: string[]
}

const FEATURES: Feature[] = [
  {
    id: "louis",
    index: "III",
    title: "Louis",
    tagline: "Perícia contábil multiespecialista",
    description:
      "13 módulos especializados de cálculo jurídico — Correção, Trabalhista, FGTS, PASEP, RMC/RCC, Superendividamento, Revisional, Dosimetria, Progressão, Aluguel, Pensão, INSS e Divórcio. Cada cálculo entrega memória analítica com fundamentação legal pronta para protocolar.",
    icon: <Calculator className="h-5 w-5" aria-hidden />,
    bullets: [
      "13 calculadoras com fundamentação legal embutida",
      "Memória de cálculo ano a ano, auditável",
      "Resultados em padrão pericial — resistem a impugnação",
    ],
  },
  {
    id: "saul",
    index: "IV",
    title: "Saul",
    tagline: "Inteligência sensorial e auditoria de provas",
    description:
      "Whisper-large-v3 transcreve áudios e vídeos com precisão milimétrica e timestamps; o Saul identifica oradores, cruza o que foi dito com os documentos do processo e devolve mapa de contradições, hesitações, alertas de risco de mentira e perguntas de acareação prontas para a audiência.",
    icon: <Scan className="h-5 w-5" aria-hidden />,
    bullets: [
      "Transcrição forense Whisper + diarização automática",
      "Cross-reference áudio × documentos do processo",
      "Mapa de calor: hesitações, contradições e perguntas de acareação",
    ],
  },
  {
    id: "harvey",
    index: "02",
    icon: BrainCircuit,
    name: "Harvey",
    tagline: "Refinador jurimétrico ao perfil do julgador",
    description:
      "Pega a peça do Ross e calibra ao DNA decisório do magistrado: DataJud do CNJ, raspagem de portais de tribunais, doutrina de estimação, súmulas preferidas, taxa de reforma em STJ/STF e produção acadêmica do próprio juiz.",
    bullets: [
      "DataJud + raspagem de inteiros teores",
      "NLP da doutrina e súmulas favoritas do juiz",
      "Termômetro de rigor — blindagem contra reforma",
    ],
  },
  {
    id: "louis",
    index: "III",
    title: "Louis",
    tagline: "Perícia contábil multiespecialista",
    description:
      "13 módulos especializados — Correção, Trabalhista, FGTS, PASEP, RMC/RCC, Superendividamento, Revisional, Dosimetria, Progressão, Aluguel, Pensão, INSS e Divórcio. Cada cálculo entrega memória analítica com fundamentação legal, pronta para protocolar.",
    icon: <Calculator className="h-5 w-5" aria-hidden />,
    bullets: [
      "13 calculadoras com fundamentação legal embutida",
      "Memória analítica ano a ano, auditável",
      "Auditoria reversa contra cálculos da contraparte",
    ],
  },
  {
    id: "scanner-provas",
    index: "04",
    icon: Mic,
    name: "Scanner de Provas e Áudio",
    tagline: "Transcrição forense em tempo real",
    description:
      "Transcreve audiências enquanto acontecem e identifica contradições, omissões e padrões suspeitos nos depoimentos. O que escapou ao seu ouvido, não escapa à IA.",
    bullets: [
      "Diarização por interlocutor",
      "Detecção de contradições",
      "Linha do tempo do depoimento",
    ],
  },
  {
    id: "dossie-total",
    index: "05",
    icon: ScanSearch,
    name: "Dossiê Total",
    tagline: "Inteligência sobre a contraparte",
    description:
      "Consultas legais e busca patrimonial completas sobre a outra parte. Bens, vínculos societários, processos correlatos e histórico — em um único relatório blindado.",
    bullets: [
      "Cruzamento de bases públicas",
      "Mapa de relacionamentos",
      "Alerta de movimentações novas",
    ],
  },
  {
    id: "architect",
    index: "06",
    icon: LayoutTemplate,
    name: "Architect",
    tagline: "Site de elite para o escritório",
    description:
      "Construtor de sites premium para escritórios de advocacia, já entregues otimizados para conversão de clientes, SEO jurídico e captação qualificada.",
    bullets: [
      "Templates de autoridade",
      "Captação otimizada",
      "Conformidade com a OAB",
    ],
  },
]

export function Features() {
  return (
    <section
      id="plataforma"
      className="relative scroll-mt-24 px-6 py-32 sm:py-40"
    >
      <div className="mx-auto w-full max-w-7xl">
        <div className="flex flex-col items-start gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-gold">
              A Plataforma
            </span>
            <h2 className="mt-4 text-balance font-serif text-4xl leading-[1.05] tracking-tight text-foreground sm:text-5xl md:text-6xl">
              Seis instrumentos.{" "}
              <span className="italic text-muted-foreground">
                Um único veredito:
              </span>{" "}
              <span className="gold-text">vitória.</span>
            </h2>
          </div>
          <p className="max-w-md text-pretty text-sm leading-relaxed text-muted-foreground md:text-right">
            Cada módulo do Better Call AI foi desenhado para uma fase
            específica da batalha jurídica. Combinados, transformam o seu
            escritório em uma máquina de decisões favoráveis.
          </p>
        </div>

        <div className="mt-16 grid gap-px overflow-hidden rounded-2xl border border-border/60 bg-border/60 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <FeatureCard key={f.id} feature={f} />
          ))}
        </div>
      </div>
    </section>
  )
}

function FeatureCard({ feature }: { feature: Feature }) {
  const Icon = feature.icon
  return (
    <article className="glass-card group relative flex flex-col gap-6 rounded-none border-0 bg-background p-8 sm:p-10">
      {/* Top row */}
      <div className="flex items-start justify-between">
        <div className="flex h-11 w-11 items-center justify-center rounded-md border border-border bg-secondary/60 transition-colors group-hover:border-neon/40 group-hover:bg-secondary">
          <Icon
            className="h-5 w-5 text-foreground/90 transition-colors group-hover:text-gold"
            strokeWidth={1.4}
          />
        </div>
        <span className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground/70">
          {feature.index} / 06
        </span>
      </div>

      <div>
        <h3 className="font-serif text-2xl tracking-tight text-foreground">
          {feature.name}
        </h3>
        <p className="mt-1 text-[13px] tracking-wide text-gold/90">
          {feature.tagline}
        </p>
      </div>

      <p className="text-pretty text-sm leading-relaxed text-muted-foreground">
        {feature.description}
      </p>

      <ul className="mt-auto flex flex-col gap-2 border-t border-border/60 pt-5">
        {feature.bullets.map((b) => (
          <li
            key={b}
            className="flex items-center gap-2.5 text-[13px] text-foreground/80"
          >
            <span
              aria-hidden
              className="h-1 w-1 flex-none rounded-full bg-gold"
            />
            {b}
          </li>
        ))}
      </ul>
    </article>
  )
}
