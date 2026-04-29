import { SpecterLink } from "./specter-link"

/**
 * CTA final — banda escura com manchete editorial e único botão claro.
 * Espelha o "Unlock Professional Class AI for Your Firm" do harvey.ai.
 */
export function CtaFinal() {
  return (
    <section
      aria-label="Solicitar demonstração"
      className="relative bg-foreground text-background"
    >
      <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-10 px-6 py-24 lg:flex-row lg:items-end lg:justify-between lg:px-10 lg:py-28">
        <h2 className="max-w-[16ch] font-serif text-[36px] italic leading-[1.05] tracking-[-0.02em] text-background sm:text-[48px] md:text-[60px]">
          Coloque a Specter na sua banca.
        </h2>

        <SpecterLink
          href="/signup"
          className="inline-flex h-12 w-fit items-center rounded-md bg-background px-6 text-[13.5px] font-medium tracking-[0.005em] text-foreground transition-colors hover:bg-secondary"
        >
          Solicitar demonstração
        </SpecterLink>
      </div>
    </section>
  )
}
