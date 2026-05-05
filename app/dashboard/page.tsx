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
  Briefcase,
} from "lucide-react"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import { PageHeader } from "@/components/dashboard/page-header"
import { OverviewStats } from "@/components/dashboard/overview-stats"
import { RecentActivity } from "@/components/dashboard/recent-activity"
import { createClient } from "@/lib/supabase/server"
import { firstNameFromUser } from "@/lib/user-display"
import { computeStats } from "@/lib/activity/logger"
import type { ActivityEvent } from "@/hooks/use-activity"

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
  {
    href: "/dashboard/donna",
    code: "VIII",
    title: "Donna",
    description:
      "Secretária particular: workflows vivos, prazos processuais, agenda de eventos, CRM e aniversários de clientes.",
    icon: Briefcase,
  },
]

export const dynamic = "force-dynamic"

export default async function DashboardHomePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const firstName = firstNameFromUser(user)

  // Carrega métricas e feed iniciais para SSR sem flicker
  const stats = await computeStats()

  let initialEvents: ActivityEvent[] = []
  if (user) {
    const { data } = await supabase
      .from("activity_events")
      .select("id, module, kind, title, detail, meta, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(8)
    initialEvents = (data ?? []) as ActivityEvent[]
  }

  return (
    <>
      <DashboardTopbar subtitle="Visão Geral · Operações ativas" />
      <PageHeader
        index="00"
        eyebrow="Visão geral"
        title={
          <>
            Bem-vindo de volta,{" "}
            <span className="font-serif italic text-foreground">
              Dr. {firstName}
            </span>
            .
          </>
        }
        description="O Terminal está armado. Veja abaixo seus instrumentos disponíveis e o pulso das suas operações em curso."
        actions={
          <Link
            href="/dashboard/closer"
            className="dark-button inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-xs font-medium tracking-wide sm:w-auto sm:justify-start"
          >
            Nova peça <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      <div className="px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
        <OverviewStats initial={stats} />

        {/* Tools grid + activity */}
        <section className="mt-8 grid gap-5 sm:mt-10 lg:grid-cols-3">
          <div className="min-w-0 lg:col-span-2">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
              <h2 className="font-serif text-lg tracking-tight text-foreground sm:text-xl">
                Instrumentos do Terminal
              </h2>
              <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground sm:tracking-[0.22em]">
                08 módulos
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
              {tools.map((t) => {
                const Icon = t.icon
                return (
                  <Link
                    key={t.href}
                    href={t.href}
                    className="glass-card group relative flex min-w-0 flex-col gap-2.5 overflow-hidden rounded-2xl p-4 sm:gap-3 sm:p-5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-serif text-xs italic tracking-[0.3em] text-muted-foreground">
                        {t.code}
                      </span>
                      <span
                        aria-hidden
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-secondary text-foreground transition-colors group-hover:border-foreground group-hover:bg-foreground group-hover:text-background"
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                    </div>
                    <h3 className="font-serif text-base tracking-tight text-foreground sm:text-lg">
                      {t.title}
                    </h3>
                    <p className="text-pretty text-xs leading-relaxed text-muted-foreground">
                      {t.description}
                    </p>
                    <span className="mt-1 inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.22em] text-foreground/55 transition-colors group-hover:text-foreground sm:mt-2">
                      Abrir módulo
                      <ArrowUpRight className="h-3 w-3" />
                    </span>
                  </Link>
                )
              })}
            </div>
          </div>

          <RecentActivity initial={initialEvents} />
        </section>
      </div>
    </>
  )
}
