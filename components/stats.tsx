/**
 * Stats — fundo escuro absoluto, números gigantescos serifados,
 * labels minúsculas em sans. Inspirado direto no harvey.ai/stats.
 *
 *  Linhas separadas por hairline finíssima; cada linha alinha
 *  label à esquerda, número à direita.
 */
const ROWS = [
  { label: "Horas economizadas por advogado, por mês", value: "20+" },
  { label: "Peças jurídicas geradas e refinadas", value: "12.000+" },
  { label: "Bancas e departamentos jurídicos atendidos", value: "180+" },
  { label: "Tribunais e fontes integradas", value: "40+" },
  { label: "Tempo médio para um dossiê completo", value: "< 90s" },
]

export function Stats() {
  return (
    <section
      aria-label="Métricas"
      className="relative bg-foreground text-background"
    >
      <div className="mx-auto w-full max-w-[1320px] px-6 py-24 lg:px-10 lg:py-32">
        <ul className="flex flex-col">
          {ROWS.map((row, i) => (
            <li
              key={row.label}
              className={[
                "grid grid-cols-[1fr_auto] items-baseline gap-8 py-10 sm:py-12",
                i === 0 ? "border-y" : "border-b",
                "border-background/15",
              ].join(" ")}
            >
              <span className="text-[13px] leading-relaxed text-background/65 sm:text-[14px]">
                {row.label}
              </span>
              <span className="font-serif text-[56px] leading-none tracking-[-0.02em] text-background sm:text-[80px] md:text-[112px]">
                {row.value}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
