import Link from "next/link"
import {
  ArrowUpRight,
  ScrollText,
  Brain,
  Calculator,
  Scan,
  Search,
  LayoutTemplate,
  MessagesSquare,
  Activity,
  Gavel,
  Timer,
} from "lucide-react"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import { PageHeader } from "@/components/dashboard/page-header"
import { createClient } from "@/lib/supabase/server"
import { firstNameFromUser } from "@/lib/user-display"

const tools = [
  {
    href: "/dashboard/closer",
    code: "I",
    title: "Ross",
    description:
      "Redator forense expert: cria a peça processual perfeita, do tipo escolhido, do zero.",
    icon: ScrollText,
  },
  {
    href: "/dashboard/julgador",
    code: "II",
    title: "Harvey",
    description:
      "Refinador jurimétrico: pega a peça do Ross e a calibra para o juiz específico do caso.",
    icon: Brain,
  },
  {
    href: "/dashboard/calculo",
    code: "III",
    title: "Louis",
    description:
      "Perícia contábil multiespecialista: 13 módulos de cálculo jurídico com memória analítica.",
    icon: Calculator,
  },
  {
    href: "/dashboard/scanner",
    code: "IV",
    title: "Saul",
    description:
      "Inteligência sensorial: transcrição Whisper, diarização, cross-reference com documentos e detecção de contradições.",
    icon: Scan,
  },
  {
    href: "/dashboard/dossie",
    code: "V",
    title: "Sherlock",
    description:
      "Inteligência investigativa: BrasilAPI, OSINT em editais e juntas, radar de solvência e fraude à execução.",
    icon: Search,
  },
  {
    href: "/dashboard/architect",
    code: "VI",
    title: "Architect",
    description: "Geração de sites institucionais de elite.",
    icon: LayoutTemplate,
  },
  {
    href: "/dashboard/chat",
    code: "VII",
    title: "Conselho IA",
    description: "Consigliere jurídico em tempo real.",
    icon: MessagesSquare,
  },
]

const stats = [
  {
    label: "Peças geradas",
    value: "248",
    delta: "+18%",
    icon: ScrollText,
  },
  {
    label: "Audiências analisadas",
    value: "73",
    delta: "+9",
    icon: Gavel,
  },
  {
    label: "Tempo economizado",
    value: "412 h",
    delta: "este mês",
    icon: Timer,
  },
  {
    label: "Taxa preditiva",
    value: "94,2%",
    delta: "acerto",
    icon: Activity,
  },
]

const activities = [
  {
    type: "Ross",
    title: "Recurso Especial — Súmula 7 STJ",
    detail: "Peça gerada · pronta para refino com Harvey",
    time: "há 2 min",
    accent: "gold",
  },
  {
    type: "Harvey",
    title: "Min. Nancy Andrighi — STJ, 3ª Turma",
    detail: "Peça do Ross calibrada · doutrina e citações injetadas",
    time: "há 18 min",
    accent: "neon",
  },
  {
    type: "Sherlock",
    title: "Construtora Verdana Ltda.",
    detail: "QSA mapeado · 4 alertas de fraude à execução · 11 ativos localizados",
    time: "há 1 h",
    accent: "gold",
  },
  {
    type: "Louis",
    title: "Verbas rescisórias — Reclamada Alfa S/A",
    detail: "Atualizado pela Selic + Súmula 200 TST · memória analítica",
    time: "há 2 h",
    accent: "neon",
  },
]

export default async function DashboardHomePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const firstName = firstNameFromUser(user)

  return (
    <>
      <DashboardTopbar subtitle="Visão Geral · Operações ativas" />
      <PageHeader
        index="00"
        eyebrow="Visão geral"
        title={
          <>
            Bem-vindo de volta,{" "}
            <span className="gold-text italic">Dr. {firstName}</span>.
          </>
        }
        description="O Terminal está armado. Veja abaixo seus instrumentos disponíveis e o pulso das suas operações em curso."
        actions={
          <Link
            href="/dashboard/closer"
            className="gold-button inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-medium tracking-wide text-black"
          >
            Nova peça <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      <div className="px-6 py-10 lg:px-8">
        {/* Stats */}
        <section aria-label="Indicadores" className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {stats.map((s) => {
            const Icon = s.icon
            return (
              <div
                key={s.label}
                className="glass-card flex flex-col gap-3 rounded-2xl p-5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                    {s.label}
                  </span>
                    <span
                      aria-hidden
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-border bg-secondary text-foreground"
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                </div>
                <div className="flex items-end justify-between">
                  <span className="font-serif text-3xl tracking-tight text-foreground">
                    {s.value}
                  </span>
                  <span className="text-[11px] text-gold">{s.delta}</span>
                </div>
              </div>
            )
          })}
        </section>

        {/* Tools grid + activity */}
        <section className="mt-10 grid gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <div className="mb-4 flex items-end justify-between">
              <h2 className="font-serif text-xl tracking-tight text-foreground">
                Instrumentos do Terminal
              </h2>
              <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                07 módulos
              </span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {tools.map((t) => {
                const Icon = t.icon
                return (
                  <Link
                    key={t.href}
                    href={t.href}
                    className="glass-card group relative flex flex-col gap-3 overflow-hidden rounded-2xl p-5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-serif text-xs italic tracking-[0.3em] text-muted-foreground">
                        {t.code}
                      </span>
                      <span
                        aria-hidden
                        className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-secondary text-foreground transition-colors group-hover:border-foreground group-hover:bg-foreground group-hover:text-background"
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                    </div>
                    <h3 className="font-serif text-lg tracking-tight text-foreground">
                      {t.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {t.description}
                    </p>
                    <span className="mt-2 inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.22em] text-gold/80 transition-colors group-hover:text-gold">
                      Abrir módulo
                      <ArrowUpRight className="h-3 w-3" />
                    </span>
                  </Link>
                )
              })}
            </div>
          </div>

          {/* Activity */}
          <aside className="flex flex-col gap-4">
            <div className="mb-0 flex items-end justify-between">
              <h2 className="font-serif text-xl tracking-tight text-foreground">
                Atividade recente
              </h2>
              <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Live
              </span>
            </div>
            <ul className="glass-card flex flex-col divide-y divide-border/60 rounded-2xl">
              {activities.map((a) => (
                <li key={a.title} className="flex flex-col gap-2 p-4">
                  <div className="flex items-center justify-between">
                    <span
                      className={
                        "inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.22em] " +
                        (a.accent === "gold" ? "text-gold" : "text-foreground")
                      }
                    >
                      <span
                        aria-hidden
                        className={
                          "h-1.5 w-1.5 rounded-full " +
                          (a.accent === "gold" ? "bg-gold" : "bg-foreground")
                        }
                      />
                      {a.type}
                    </span>
                    <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                      {a.time}
                    </span>
                  </div>
                  <p className="text-sm text-foreground">{a.title}</p>
                  <p className="text-xs text-muted-foreground">{a.detail}</p>
                </li>
              ))}
            </ul>
          </aside>
        </section>
      </div>
    </>
  )
}
