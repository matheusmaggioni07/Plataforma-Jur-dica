import type { ReactNode } from "react"

export function PageHeader({
  index,
  eyebrow,
  title,
  description,
  actions,
}: {
  index?: string
  eyebrow: string
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <div className="flex flex-col gap-6 border-b border-border/60 px-6 py-10 lg:flex-row lg:items-end lg:justify-between lg:px-8">
      <div className="max-w-2xl">
        <div className="flex items-center gap-3">
          {index ? (
            <span className="font-serif text-xs italic tracking-[0.3em] text-gold/80">
              {index}
            </span>
          ) : null}
          <span className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
            {eyebrow}
          </span>
        </div>
        <h1 className="mt-3 font-serif text-3xl leading-tight tracking-tight text-foreground text-balance md:text-4xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-3 max-w-xl text-pretty text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
    </div>
  )
}
