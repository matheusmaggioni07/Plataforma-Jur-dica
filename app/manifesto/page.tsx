import Link from "next/link"
import type { Metadata } from "next"
import { MarketingShell } from "@/components/marketing/marketing-shell"
import {
  MarketingHero,
  MarketingSection,
} from "@/components/marketing/marketing-hero"

export const metadata: Metadata = {
  title: "Manifesto · Specter",
  description:
    "A advocacia de elite não tolera aproximação. O manifesto Specter.",
}

const TENETS = [
  {
    n: "01",
    title: "Padrão pericial em escala.",
    body: "A peça do estagiário deve ser indistinguível da peça do sócio. A profundidade técnica que antes só existia em horas de revisão sai pronta no primeiro draft — em qualquer área, em qualquer comarca, em qualquer caso.",
  },
  {
    n: "02",
    title: "O julgador é o caso.",
    body: "Não existe peça vencedora em abstrato. Existe peça vencedora para aquele juiz, naquela vara, naquela comarca. Specter foi construída em torno dessa premissa: cada palavra calibrada ao DNA do magistrado.",
  },
  {
    n: "03",
    title: "Auditável de ponta a ponta.",
    body: "Toda jurisprudência é clicável. Toda fonte tem timestamp. Todo cálculo tem memória. Sem alucinação, sem inventar acórdão, sem fabricar dado pessoal. A advocacia séria não comporta atalho que rui em audiência.",
  },
  {
    n: "04",
    title: "O tempo do sócio é sagrado.",
    body: "Trabalho técnico repetitivo é desperdício de capital intelectual. Specter executa o que a banca antes empilhava em pranchetas — para que o sócio devolva atenção à tese, ao cliente sênior e ao caso que justifica a banca existir.",
  },
  {
    n: "05",
    title: "Discrição é o primeiro selo.",
    body: "Banca de elite não anuncia tecnologia. Cliente sente o resultado, não a engrenagem. Specter opera no fundo do palco — a banca recebe o crédito.",
  },
  {
    n: "06",
    title: "Reservada às bancas exigentes.",
    body: "Specter não é para todo mundo. Quem mede valor por desconto não pertence à régua. A plataforma é dimensionada para escritórios que vendem profundidade — e cobram por ela.",
  },
]

export default function ManifestoPage() {
  return (
    <MarketingShell>
      <MarketingHero
        breadcrumb={[
          { label: "Empresa", href: "/" },
          { label: "Manifesto" },
        ]}
        title="A advocacia de elite"
        highlight="não tolera aproximação."
        description="Specter foi escrita em código por advogados que se cansaram de ver bancas excelentes presas em tarefas que poderiam estar resolvidas. Este é o manifesto que orienta cada decisão de produto."
        cta={{ label: "Solicitar demonstração", href: "/signup" }}
      />

      {/* Estatuto editorial */}
      <MarketingSection>
        <div className="grid gap-12 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <p className="text-[12px] uppercase tracking-[0.22em] text-muted-foreground">
            Estatuto editorial
          </p>
          <ol className="flex flex-col">
            {TENETS.map((t) => (
              <li
                key={t.n}
                className="grid grid-cols-[80px_1fr] items-baseline gap-6 border-t border-border/60 py-10 first:border-t-0 first:pt-0"
              >
                <span className="font-serif text-[32px] leading-none tracking-[-0.012em] text-muted-foreground">
                  {t.n}
                </span>
                <div>
                  <h2 className="max-w-[28ch] font-serif text-[28px] leading-[1.12] tracking-[-0.012em] text-foreground sm:text-[32px]">
                    {t.title}
                  </h2>
                  <p className="mt-4 max-w-[60ch] text-[16px] leading-[1.65] text-foreground/75">
                    {t.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </MarketingSection>

      <MarketingSection tone="ink" className="border-t border-border/60">
        <div className="flex flex-col items-start gap-10 lg:flex-row lg:items-end lg:justify-between">
          <h2 className="max-w-[24ch] font-serif text-[44px] leading-[1.04] tracking-[-0.02em] text-background sm:text-[60px]">
            Bancas que não toleram aproximação.
          </h2>
          <Link
            href="/signup"
            className="inline-flex h-12 items-center rounded-md bg-background px-6 text-[14px] font-medium text-foreground transition-colors hover:bg-background/90"
          >
            Reivindicar acesso
          </Link>
        </div>
      </MarketingSection>
    </MarketingShell>
  )
}
