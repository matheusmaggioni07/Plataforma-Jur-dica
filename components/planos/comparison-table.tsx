import { Check, Minus } from "lucide-react"
import { cn } from "@/lib/utils"
import { COMPARISON, PLANS, type PlanId } from "@/lib/planos/data"

const PLAN_ORDER: PlanId[] = ["essencial", "profissional", "banca", "enterprise"]

export function ComparisonTable() {
  return (
    <section className="mx-auto w-full max-w-6xl">
      <header className="mb-10 flex flex-col gap-3 text-center">
        <span className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
          Comparativo · Capacidades por plano
        </span>
        <h2 className="font-serif text-3xl tracking-tight text-foreground md:text-4xl">
          O que cabe em cada terminal.
        </h2>
        <p className="mx-auto max-w-2xl text-pretty text-sm leading-relaxed text-muted-foreground">
          Tabela honesta — sem letra miúda, sem rodapé escondido. Cada linha
          reflete exatamente o que está liberado em produção.
        </p>
      </header>

      {/* Desktop / tablet */}
      <div className="hidden overflow-x-auto rounded-2xl border border-border bg-card md:block">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-border">
              <th className="w-[40%] px-6 py-5 align-bottom">
                <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                  Capacidade
                </span>
              </th>
              {PLAN_ORDER.map((id) => {
                const plan = PLANS.find((p) => p.id === id)!
                return (
                  <th
                    key={id}
                    className={cn(
                      "px-4 py-5 align-bottom text-center",
                      plan.highlight && "bg-muted/40",
                    )}
                  >
                    <div className="flex flex-col items-center gap-1">
                      <span className="font-serif text-base tracking-tight text-foreground">
                        {plan.name}
                      </span>
                      {plan.badge ? (
                        <span className="text-[9px] uppercase tracking-[0.2em] text-foreground/70">
                          {plan.badge}
                        </span>
                      ) : null}
                    </div>
                  </th>
                )
              })}
            </tr>
          </thead>

          <tbody>
            {COMPARISON.map((section, sIdx) => (
              <SectionRows key={section.title} section={section} isFirst={sIdx === 0} />
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile */}
      <div className="flex flex-col gap-6 md:hidden">
        {PLAN_ORDER.map((id) => {
          const plan = PLANS.find((p) => p.id === id)!
          return (
            <div
              key={id}
              className={cn(
                "rounded-2xl border bg-card p-5",
                plan.highlight ? "border-foreground" : "border-border",
              )}
            >
              <h3 className="mb-4 font-serif text-xl tracking-tight text-foreground">
                {plan.name}
                {plan.badge ? (
                  <span className="ml-2 text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
                    · {plan.badge}
                  </span>
                ) : null}
              </h3>
              {COMPARISON.map((section) => (
                <div key={section.title} className="mb-4 last:mb-0">
                  <p className="mb-2 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                    {section.title}
                  </p>
                  <ul className="flex flex-col gap-2">
                    {section.rows.map((row) => (
                      <li
                        key={row.label}
                        className="flex items-start justify-between gap-3 text-xs leading-relaxed"
                      >
                        <span className="text-muted-foreground">{row.label}</span>
                        <span className="shrink-0 text-foreground">
                          <CellValue value={row.values[id]} />
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )
        })}
      </div>
    </section>
  )
}

function SectionRows({
  section,
  isFirst,
}: {
  section: (typeof COMPARISON)[number]
  isFirst: boolean
}) {
  return (
    <>
      <tr className={cn("bg-muted/40", !isFirst && "border-t border-border")}>
        <td colSpan={5} className="px-6 py-3">
          <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
            {section.title}
          </span>
        </td>
      </tr>
      {section.rows.map((row, rIdx) => (
        <tr
          key={row.label}
          className={cn(rIdx > 0 && "border-t border-border/60")}
        >
          <td className="px-6 py-4 text-sm text-foreground">{row.label}</td>
          {PLAN_ORDER.map((id) => {
            const plan = PLANS.find((p) => p.id === id)!
            return (
              <td
                key={id}
                className={cn(
                  "px-4 py-4 text-center text-xs",
                  plan.highlight && "bg-muted/30",
                )}
              >
                <CellValue value={row.values[id]} />
              </td>
            )
          })}
        </tr>
      ))}
    </>
  )
}

function CellValue({ value }: { value: string | true | false }) {
  if (value === true) {
    return (
      <Check
        aria-label="Incluído"
        className="mx-auto h-4 w-4 text-foreground"
      />
    )
  }
  if (value === false) {
    return (
      <Minus
        aria-label="Não incluído"
        className="mx-auto h-4 w-4 text-muted-foreground/40"
      />
    )
  }
  return <span className="text-foreground">{value}</span>
}
