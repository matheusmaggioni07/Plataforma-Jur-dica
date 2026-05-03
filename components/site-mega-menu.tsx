"use client"

import Link from "next/link"
import type { MouseEvent } from "react"
import { cn } from "@/lib/utils"

/**
 * Painel mega-menu — full-width dark panel posicionado logo abaixo da
 * barra de header. Renderizado por SiteHeader quando `openMenu` é
 * "plataforma" ou "solucoes".
 *
 * Estrutura inspirada em harvey.ai/Plataforma:
 *   - Coluna esquerda  → 3 produtos (título + descrição 2-3 linhas)
 *   - Coluna central   → 3 produtos
 *   - Coluna direita   → card de destaque (proporção ~1.4 das colunas
 *                        de itens, com visual + título + parágrafo).
 *
 * Animações:
 *   - Abertura: translate-y(-6) + opacity 0 → 0/1 em 220ms
 *   - Fechamento controlado pelo pai (mouseleave/Escape).
 */

export type MenuKind = "plataforma" | "solucoes"

export type MenuItem = {
  title: string
  description: string
  href: string
}

export type MenuFeature = {
  eyebrow: string
  title: string
  description: string
  href: string
}

export const PLATAFORMA_ITEMS: MenuItem[] = [
  {
    title: "Ross",
    description:
      "Da inicial ao recurso especial — em padrão pericial, em segundos.",
    href: "#plataforma",
  },
  {
    title: "Harvey",
    description:
      "Análise preditiva do magistrado. Calibra a peça ao DNA do julgador.",
    href: "#plataforma",
  },
  {
    title: "Louis",
    description:
      "Treze módulos de cálculo pericial. Memória auditável, ano a ano.",
    href: "#plataforma",
  },
  {
    title: "Saul",
    description:
      "Transcrição forense com diarização. Mapa de contradições pronto.",
    href: "#plataforma",
  },
  {
    title: "Sherlock",
    description:
      "Investigação patrimonial em rede. Radar de fraude à execução.",
    href: "#plataforma",
  },
  {
    title: "Architect",
    description:
      "Sites institucionais para bancas, com SEO jurídico — em horas.",
    href: "#plataforma",
  },
  {
    title: "Conselho",
    description:
      "Orquestra os seis agentes em um único pedido. Pesquisa, executa e revisa.",
    href: "#conselho",
  },
]

export const PLATAFORMA_FEATURE: MenuFeature = {
  eyebrow: "Specter Agents",
  title: "Sete agentes. Uma única banca.",
  description:
    "Os agentes da Specter operam de forma independente e se conectam quando o caso exige — para que você concentre o seu tempo no que apenas o advogado faz.",
  href: "#conselho",
}

export const SOLUCOES_ITEMS: MenuItem[] = [
  {
    title: "Bancas Full-Service",
    description:
      "Escale a operação sem inflar quadro. Padrão pericial em todas as peças, em todas as áreas.",
    href: "#solucoes",
  },
  {
    title: "Bancas Especializadas",
    description:
      "Profundidade técnica em cada nicho. Pesquisa, cálculo e tese no nível do parecer.",
    href: "#solucoes",
  },
  {
    title: "Advocacia Solo",
    description:
      "Concorra com bancas grandes. Specter executa o que antes exigia equipe inteira.",
    href: "#solucoes",
  },
  {
    title: "Departamentos Jurídicos",
    description:
      "Reduza o gasto com escritórios externos. Triagem, parecer e elaboração internalizados.",
    href: "#solucoes",
  },
  {
    title: "Litígio Estratégico",
    description:
      "Da tese à blindagem contra reforma. Calibre a peça ao DNA do julgador.",
    href: "#solucoes",
  },
  {
    title: "Compliance & Investigação",
    description:
      "Investigação patrimonial e due diligence em minutos. Auditável de ponta a ponta.",
    href: "#solucoes",
  },
]

export const SOLUCOES_FEATURE: MenuFeature = {
  eyebrow: "Adotada em",
  title: "São Paulo · Brasília · Rio · Lisboa · Miami",
  description:
    "As bancas mais exigentes do Brasil já operam com Specter para resolver, em segundos, o que antes consumia noites.",
  href: "#clientes",
}

/**
 * Painel propriamente dito.
 *
 * - `kind`     define qual conjunto de itens renderizar
 * - `onClose`  é chamado em clique de item ou Escape
 * - `onMouseEnter/Leave` permitem ao SiteHeader manter o painel aberto
 *   enquanto o mouse atravessa a fenda entre o trigger e o painel
 *   (forgiving hover bridge).
 */
export function SiteMegaMenu({
  kind,
  onClose,
  onMouseEnter,
  onMouseLeave,
}: {
  kind: MenuKind
  onClose: () => void
  onMouseEnter: (e: MouseEvent<HTMLDivElement>) => void
  onMouseLeave: (e: MouseEvent<HTMLDivElement>) => void
}) {
  const items = kind === "plataforma" ? PLATAFORMA_ITEMS : SOLUCOES_ITEMS
  const feature =
    kind === "plataforma" ? PLATAFORMA_FEATURE : SOLUCOES_FEATURE

  return (
    <div
      role="region"
      aria-label={kind === "plataforma" ? "Plataforma" : "Soluções"}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className={cn(
        "absolute inset-x-0 top-full z-40 border-t border-white/8 bg-ink text-ink-foreground",
        "specter-megamenu-enter",
      )}
    >
      <div className="mx-auto grid w-full max-w-[1480px] gap-x-12 gap-y-12 px-6 py-14 sm:px-10 lg:grid-cols-[1fr_1fr_minmax(300px,420px)] lg:gap-x-16 lg:px-14 lg:py-16 xl:px-20">
        {/* Coluna 1: 4 primeiros itens (ou 3 em Soluções), empilhados.
             Em Plataforma temos 7 itens → split 4 + 3. Em Soluções
             continuam 6 itens → split 3 + 3. */}
        <ul className="flex flex-col gap-10">
          {items.slice(0, items.length > 6 ? 4 : 3).map((item) => (
            <MenuItemRow key={item.title} item={item} onClose={onClose} />
          ))}
        </ul>
        {/* Coluna 2: itens restantes */}
        <ul className="flex flex-col gap-10">
          {items.slice(items.length > 6 ? 4 : 3).map((item) => (
            <MenuItemRow key={item.title} item={item} onClose={onClose} />
          ))}
        </ul>
        {/* Coluna 3: feature card */}
        <FeatureCard feature={feature} kind={kind} onClose={onClose} />
      </div>
    </div>
  )
}

function MenuItemRow({
  item,
  onClose,
}: {
  item: MenuItem
  onClose: () => void
}) {
  return (
    <li className="list-none">
      <Link
        href={item.href}
        onClick={onClose}
        className={cn(
          "group block max-w-[34ch] rounded-md py-1 transition-colors",
          "text-ink-foreground/90",
        )}
      >
        <span className="font-serif text-[18px] leading-tight tracking-[-0.012em] text-ink-foreground transition-colors group-hover:text-ink-foreground">
          {item.title}
        </span>
        <span className="mt-2 block text-[13px] leading-[1.55] text-ink-foreground/60 transition-colors group-hover:text-ink-foreground/80">
          {item.description}
        </span>
      </Link>
    </li>
  )
}

function FeatureCard({
  feature,
  kind,
  onClose,
}: {
  feature: MenuFeature
  kind: MenuKind
  onClose: () => void
}) {
  return (
    <Link
      href={feature.href}
      onClick={onClose}
      className={cn(
        "flex h-full flex-col gap-5 rounded-lg border border-white/10 bg-white/[0.02] p-7 transition-colors hover:border-white/20 hover:bg-white/[0.04]",
      )}
    >
      {/* Visual: para Plataforma, mock minimalista do "Specter Conselho";
           para Soluções, lista de cidades alinhadas. Sempre dark + serifa. */}
      <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-md border border-white/8 bg-gradient-to-b from-white/[0.03] to-transparent">
        {kind === "plataforma" ? (
          <span className="font-serif text-[26px] tracking-[-0.012em] text-ink-foreground/90">
            Specter <span className="font-medium">Agents</span>
          </span>
        ) : (
          <ul className="flex flex-col items-center gap-2">
            {["São Paulo", "Brasília", "Rio de Janeiro", "Lisboa", "Miami"].map(
              (c) => (
                <li
                  key={c}
                  className="font-serif text-[15px] tracking-[-0.005em] text-ink-foreground/80"
                >
                  {c}
                </li>
              ),
            )}
          </ul>
        )}
      </div>

      <div>
        <p className="text-[10.5px] uppercase tracking-[0.22em] text-ink-foreground/55">
          {feature.eyebrow}
        </p>
        <h3 className="mt-3 font-serif text-[20px] leading-[1.18] tracking-[-0.012em] text-ink-foreground">
          {feature.title}
        </h3>
        <p className="mt-3 text-[13px] leading-[1.55] text-ink-foreground/65">
          {feature.description}
        </p>
      </div>
    </Link>
  )
}
