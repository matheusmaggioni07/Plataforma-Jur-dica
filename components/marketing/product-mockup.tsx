/**
 * Mockup editorial do produto, renderizado em React puro com a mesma
 * paleta e tipografia do dashboard real. Não é screenshot externa: é
 * uma "vitrine" minimalista que mostra a estética da ferramenta no
 * mesmo padrão visual que harvey.ai usa nas páginas /platform/*.
 *
 * Decisão de design: nunca caprichar com captura de tela porque ela
 * envelhece junto com a UI. Em vez disso, recriamos a casca do produto
 * (sidebar, topbar, painel) em React — assim o "screenshot" sempre
 * acompanha o tema atualizado do app.
 */
import { cn } from "@/lib/utils"

const SIDEBAR_TEMPLATE = [
  { numeral: "00", label: "Visão Geral" },
  { numeral: "I", label: "Ross" },
  { numeral: "II", label: "Harvey" },
  { numeral: "III", label: "Louis" },
  { numeral: "IV", label: "Saul" },
  { numeral: "V", label: "Sherlock" },
  { numeral: "VI", label: "Architect" },
  { numeral: "VII", label: "Conselho" },
]

export function ProductMockup({
  moduleName,
  moduleNumeral,
  moduleCategory,
  heroLine,
  highlight,
  variant = "cream",
}: {
  moduleName: string
  moduleNumeral: string
  moduleCategory: string
  heroLine: string
  highlight?: string
  /** "cream" para produtos light (Ross, Louis); "ink" para Sherlock. */
  variant?: "cream" | "ink"
}) {
  const isInk = variant === "ink"
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border shadow-2xl shadow-black/10",
        isInk
          ? "border-ink-border bg-ink text-ink-foreground"
          : "border-border bg-card text-foreground",
      )}
    >
      {/* Topbar do app — wordmark + busca + CTA Planos */}
      <div
        className={cn(
          "flex items-center justify-between gap-4 border-b px-5 py-3",
          isInk ? "border-ink-border" : "border-border",
        )}
      >
        <span
          className={cn(
            "font-serif text-[18px] tracking-tight",
            isInk ? "text-ink-foreground" : "text-foreground",
          )}
        >
          Specter
        </span>
        <div
          className={cn(
            "flex h-8 flex-1 items-center rounded-md border px-3 text-[11.5px]",
            isInk
              ? "border-ink-border bg-ink-elevated text-ink-muted"
              : "border-border bg-secondary/50 text-muted-foreground",
          )}
        >
          Buscar processos, juízes, partes…
        </div>
        <span
          className={cn(
            "rounded-full border px-3 py-1 text-[10.5px] uppercase tracking-[0.18em]",
            isInk
              ? "border-asset-green/50 text-asset-green"
              : "border-foreground/30 text-foreground",
          )}
        >
          • Planos
        </span>
      </div>

      <div className="grid grid-cols-[170px_1fr]">
        {/* Sidebar */}
        <aside
          className={cn(
            "flex flex-col gap-1 border-r px-3 py-5",
            isInk ? "border-ink-border" : "border-border",
          )}
        >
          <span
            className={cn(
              "px-2 text-[10px] uppercase tracking-[0.22em]",
              isInk ? "text-ink-muted" : "text-muted-foreground",
            )}
          >
            Terminal
          </span>
          {SIDEBAR_TEMPLATE.map((it) => {
            const active = it.label === moduleName
            return (
              <span
                key={it.label}
                className={cn(
                  "flex items-center justify-between rounded-md px-2 py-2 text-[12px]",
                  active
                    ? isInk
                      ? "bg-ink-foreground text-ink"
                      : "bg-foreground text-background"
                    : isInk
                      ? "text-ink-foreground/70"
                      : "text-foreground/75",
                )}
              >
                {it.label}
                <span
                  className={cn(
                    "text-[9.5px] uppercase tracking-[0.18em]",
                    active
                      ? isInk
                        ? "text-ink/70"
                        : "text-background/70"
                      : isInk
                        ? "text-ink-muted"
                        : "text-muted-foreground",
                  )}
                >
                  {it.numeral}
                </span>
              </span>
            )
          })}
        </aside>

        {/* Painel principal */}
        <div className="flex flex-col gap-7 px-7 py-8">
          <span
            className={cn(
              "text-[10.5px] uppercase tracking-[0.22em]",
              isInk ? "text-ink-muted" : "text-muted-foreground",
            )}
          >
            Módulo {moduleNumeral} · {moduleCategory}
          </span>

          <h3
            className={cn(
              "max-w-[26ch] font-serif text-[26px] leading-[1.1] tracking-[-0.012em]",
              isInk ? "text-ink-foreground" : "text-foreground",
            )}
          >
            {heroLine}
            {highlight ? (
              <>
                {" "}
                <span
                  className={cn(
                    "italic",
                    isInk ? "text-ink-foreground/70" : "text-muted-foreground",
                  )}
                >
                  {highlight}
                </span>
              </>
            ) : null}
          </h3>

          {/* Card de input do módulo — placeholder de área de trabalho */}
          <div
            className={cn(
              "flex flex-col gap-3 rounded-lg border p-4",
              isInk
                ? "border-ink-border bg-ink-elevated"
                : "border-border bg-background/60",
            )}
          >
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "h-7 w-7 rounded-md border",
                  isInk
                    ? "border-ink-border bg-ink"
                    : "border-border bg-secondary",
                )}
              />
              <div className="flex flex-col">
                <span
                  className={cn(
                    "font-serif text-[14px]",
                    isInk ? "text-ink-foreground" : "text-foreground",
                  )}
                >
                  {moduleName} pronto
                </span>
                <span
                  className={cn(
                    "text-[10px] uppercase tracking-[0.18em]",
                    isInk ? "text-ink-muted" : "text-muted-foreground",
                  )}
                >
                  Aguardando comando
                </span>
              </div>
            </div>
            <div
              className={cn(
                "h-20 rounded-md border",
                isInk
                  ? "border-ink-border bg-ink/60"
                  : "border-border bg-card",
              )}
            />
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  "rounded-md px-3 py-1.5 text-[11px] font-medium",
                  isInk
                    ? "bg-asset-green/90 text-ink"
                    : "bg-foreground text-background",
                )}
              >
                Iniciar
              </span>
              <span
                className={cn(
                  "rounded-md border px-3 py-1.5 text-[11px]",
                  isInk
                    ? "border-ink-border text-ink-foreground/80"
                    : "border-border text-foreground/75",
                )}
              >
                Limpar
              </span>
            </div>
          </div>

          {/* Pipeline visual — barras representando processamento */}
          <div className="flex flex-col gap-2">
            {[68, 92, 50, 80].map((w, i) => (
              <div key={i} className="flex items-center gap-3">
                <span
                  className={cn(
                    "w-7 text-[10px] uppercase tracking-[0.18em]",
                    isInk ? "text-ink-muted" : "text-muted-foreground",
                  )}
                >
                  0{i + 1}
                </span>
                <span
                  className={cn(
                    "h-1.5 flex-1 rounded-full",
                    isInk ? "bg-ink-border" : "bg-border",
                  )}
                >
                  <span
                    className={cn(
                      "block h-1.5 rounded-full",
                      isInk ? "bg-asset-green/80" : "bg-foreground",
                    )}
                    style={{ width: `${w}%` }}
                  />
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
