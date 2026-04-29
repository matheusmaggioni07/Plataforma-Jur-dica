"use client"

import Link from "next/link"
import { useState } from "react"
import { Check, Minus } from "lucide-react"
import { cn } from "@/lib/utils"
import { PLANS, type Plan } from "@/lib/planos/data"

type Billing = "monthly" | "yearly"

export function PlansGrid() {
  const [billing, setBilling] = useState<Billing>("yearly")

  return (
    <div className="flex flex-col gap-10">
      <BillingToggle value={billing} onChange={setBilling} />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
        {PLANS.map((plan) => (
          <PlanCard key={plan.id} plan={plan} billing={billing} />
        ))}
      </div>

      <p className="mx-auto max-w-2xl text-balance text-center text-xs leading-relaxed text-muted-foreground">
        Todos os preços em R$, impostos inclusos. Pix com 5% de desconto adicional.
        Cartão em até 12x sem juros no plano anual. Cancele quando quiser, sem
        multa, com exportação de dados garantida por 60 dias.
      </p>
    </div>
  )
}

function BillingToggle({
  value,
  onChange,
}: {
  value: Billing
  onChange: (b: Billing) => void
}) {
  return (
    <div className="mx-auto inline-flex items-center gap-1 rounded-full border border-border bg-card p-1">
      <ToggleButton
        active={value === "monthly"}
        onClick={() => onChange("monthly")}
      >
        Mensal
      </ToggleButton>
      <ToggleButton
        active={value === "yearly"}
        onClick={() => onChange("yearly")}
      >
        Anual
        <span
          className={cn(
            "ml-2 rounded-full px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.18em]",
            value === "yearly"
              ? "bg-foreground/10 text-foreground"
              : "bg-muted text-muted-foreground",
          )}
        >
          −21%
        </span>
      </ToggleButton>
    </div>
  )
}

function ToggleButton({
  active,
  children,
  onClick,
}: {
  active: boolean
  children: React.ReactNode
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center rounded-full px-4 py-1.5 text-xs font-medium transition-colors",
        active
          ? "bg-foreground text-background"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </button>
  )
}

function PlanCard({ plan, billing }: { plan: Plan; billing: Billing }) {
  const price =
    billing === "yearly" ? plan.priceYearly : plan.priceMonthly
  const isCustom = price === null

  return (
    <article
      className={cn(
        "relative flex flex-col rounded-2xl border bg-card p-6 transition-shadow",
        plan.highlight
          ? "border-foreground shadow-[0_8px_40px_-12px_oklch(0.18_0.005_80/0.18)]"
          : "border-border hover:shadow-[0_4px_24px_-8px_oklch(0.18_0.005_80/0.08)]",
      )}
    >
      {plan.badge ? (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-foreground px-3 py-1 text-[9px] font-medium uppercase tracking-[0.22em] text-background">
          {plan.badge}
        </span>
      ) : null}

      {/* Header */}
      <div className="flex flex-col gap-1">
        <h3 className="font-serif text-2xl tracking-tight text-foreground">
          {plan.name}
        </h3>
        <p className="text-pretty text-xs leading-relaxed text-muted-foreground">
          {plan.audience}
        </p>
      </div>

      {/* Preço */}
      <div className="mt-6 flex flex-col gap-1">
        {isCustom ? (
          <div className="font-serif text-3xl tracking-tight text-foreground">
            {plan.pricePlaceholder}
          </div>
        ) : (
          <div className="flex items-baseline gap-1.5">
            <span className="text-sm font-medium text-muted-foreground">R$</span>
            <span className="font-serif text-5xl leading-none tracking-tight text-foreground">
              {price}
            </span>
            <span className="text-sm text-muted-foreground">/ mês</span>
          </div>
        )}
        {!isCustom && billing === "yearly" ? (
          <p className="text-[11px] text-muted-foreground">
            Cobrado anualmente · R$ {((price as number) * 12).toLocaleString("pt-BR")}
          </p>
        ) : null}
        {!isCustom && billing === "monthly" ? (
          <p className="text-[11px] text-muted-foreground">
            Cobrado mensalmente · cancele quando quiser
          </p>
        ) : null}
      </div>

      <p className="mt-4 text-pretty text-sm leading-relaxed text-foreground/80">
        {plan.tagline}
      </p>

      {/* Features */}
      <ul className="mt-6 flex flex-1 flex-col gap-3 border-t border-border pt-6">
        {plan.features.map((f, i) => (
          <li
            key={i}
            className={cn(
              "flex items-start gap-2.5 text-xs leading-relaxed",
              f.absent ? "text-muted-foreground/60" : "text-foreground",
            )}
          >
            {f.absent ? (
              <Minus
                aria-hidden
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground/40"
              />
            ) : (
              <Check
                aria-hidden
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground"
              />
            )}
            <span className={cn(f.absent && "line-through decoration-1")}>
              <span>{f.label}</span>
              {f.detail ? (
                <span className="text-muted-foreground"> · {f.detail}</span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>

      {/* CTA */}
      <Link
        href={plan.ctaHref}
        className={cn(
          "mt-8 inline-flex h-11 items-center justify-center rounded-full px-4 text-xs font-medium uppercase tracking-[0.18em] transition-colors",
          plan.highlight
            ? "bg-foreground text-background hover:bg-foreground/90"
            : "border border-border bg-card text-foreground hover:bg-muted",
        )}
      >
        {plan.ctaLabel}
      </Link>
    </article>
  )
}
