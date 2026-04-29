"use client"

import { useState } from "react"
import { Plus, Minus } from "lucide-react"
import { cn } from "@/lib/utils"
import { FAQ } from "@/lib/planos/data"

export function PlanosFaq() {
  const [open, setOpen] = useState<number | null>(0)

  return (
    <section className="mx-auto w-full max-w-3xl">
      <header className="mb-10 flex flex-col gap-3 text-center">
        <span className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
          Perguntas frequentes
        </span>
        <h2 className="font-serif text-3xl tracking-tight text-foreground md:text-4xl">
          Sem letra miúda.
        </h2>
      </header>

      <ul className="flex flex-col gap-2">
        {FAQ.map((item, i) => {
          const isOpen = open === i
          return (
            <li
              key={item.q}
              className="rounded-xl border border-border bg-card transition-shadow"
            >
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : i)}
                aria-expanded={isOpen}
                aria-controls={`faq-${i}`}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
              >
                <span className="text-sm font-medium text-foreground">
                  {item.q}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border transition-colors",
                    isOpen && "border-foreground bg-foreground text-background",
                  )}
                >
                  {isOpen ? (
                    <Minus className="h-3.5 w-3.5" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                </span>
              </button>
              <div
                id={`faq-${i}`}
                className={cn(
                  "grid transition-all duration-300 ease-out",
                  isOpen
                    ? "grid-rows-[1fr] opacity-100"
                    : "grid-rows-[0fr] opacity-0",
                )}
              >
                <div className="overflow-hidden">
                  <p className="px-5 pb-5 text-pretty text-sm leading-relaxed text-muted-foreground">
                    {item.a}
                  </p>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
