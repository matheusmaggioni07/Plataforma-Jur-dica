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
    <div className="flex flex-col gap-5 border-b border-border/60 px-4 py-6 sm:gap-6 sm:px-6 sm:py-8 lg:flex-row lg:items-end lg:justify-between lg:px-8 lg:py-10">
      <div className="min-w-0 max-w-2xl">
        <div className="flex items-center gap-3">
          {index ? (
            <span className="font-serif text-xs italic tracking-[0.3em] text-foreground/55">
              {index}
            </span>
          ) : null}
          <span className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
            {eyebrow}
          </span>
        </div>
        <h1 className="mt-3 font-serif text-2xl leading-[1.1] tracking-tight text-foreground text-balance sm:text-3xl md:text-4xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-3 max-w-xl text-pretty text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex w-full flex-wrap items-center gap-3 lg:w-auto">
          {actions}
        </div>
      ) : null}
    </div>
  )
}
