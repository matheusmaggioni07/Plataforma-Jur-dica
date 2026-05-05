/**
 * Specter Agents — réplica fiel do bloco "Ask Harvey" da homepage
 * harvey.ai, adaptada para o Direito brasileiro.
 *
 * Estrutura, em três níveis:
 *   1. Eyebrow + título serif gigante centralizado
 *   2. Mockup do prompt input (caixa branca sobre cream),
 *      com chips superiores, anexos inline, prompt em PT-BR,
 *      footer de ferramentas + botão "Pedir ao Conselho",
 *      e fileira de chips de integrações brasileiras
 *   3. Os 5 passos do raciocínio do Conselho, numerados
 *      horizontalmente em padrão editorial monoespaçado
 *
 * Visual: 100% cream/ink, sem cores extras, sem ornamentos.
 * O mock é estático — propaganda visual, não funcional.
 */

import {
  Paperclip,
  Globe,
  FileText,
  Sliders,
  Wand2,
  Sparkles,
  Briefcase,
  ChevronDown,
  Plus,
  ArrowRight,
} from "lucide-react"

const STEPS = [
  { n: "01", label: "Planeja" },
  { n: "02", label: "Pesquisa" },
  { n: "03", label: "Executa" },
  { n: "04", label: "Entrega" },
  { n: "05", label: "Revisa" },
] as const

const SOURCES = [
  { label: "DataJud", dot: "bg-foreground" },
  { label: "Jusbrasil", dot: "bg-[#c44]" },
  { label: "ReceitaWS", dot: "bg-[#1a7f4a]" },
  { label: "BrasilAPI", dot: "bg-[#3870c4]" },
  { label: "Diários Oficiais", dot: "bg-foreground/70" },
  { label: "OAB", dot: "bg-[#a8000d]" },
] as const

export function SpecterAgents() {
  return (
    <section
      id="conselho"
      aria-label="Specter Agents"
      className="relative scroll-mt-24 border-t border-border/60 bg-background"
    >
      <div className="mx-auto w-full max-w-[1320px] px-6 py-28 lg:px-10 lg:py-36">
        {/* Heading centralizado, estilo harvey "Harvey" */}
        <div className="flex flex-col items-center text-center">
          <p className="text-[11px] uppercase tracking-[0.22em] text-foreground/55">
            Specter Agents
          </p>
          <h2 className="mt-5 max-w-[20ch] text-balance font-serif text-[44px] leading-[1.04] tracking-[-0.02em] text-foreground sm:text-[56px] md:text-[68px]">
            <span className="block">Oito agentes.</span>
            <span className="block text-foreground/40">Uma única banca.</span>
          </h2>
          <p className="mt-8 max-w-[58ch] text-pretty text-[15px] leading-[1.6] text-foreground/70 md:text-[16px]">
            Peça ao Conselho qualquer trabalho jurídico. Ele coordena os
            sete agentes especialistas, escolhe as fontes certas e devolve
            um produto em padrão pericial — auditável de ponta a ponta.
          </p>
        </div>

        {/* Mockup do prompt input */}
        <PromptMock />

        {/* 5 passos do raciocínio, abaixo do mock */}
        <ol className="mt-20 grid grid-cols-2 gap-y-6 gap-x-4 sm:grid-cols-3 md:mt-24 md:flex md:items-baseline md:justify-between md:gap-8">
          {STEPS.map((step) => (
            <li
              key={step.n}
              className="flex items-baseline gap-2.5 text-foreground"
            >
              <span className="font-serif text-[15px] tabular-nums text-foreground/40 md:text-[16px]">
                {step.n}
              </span>
              <span className="text-[15px] font-medium tracking-[-0.005em] md:text-[16px]">
                {step.label}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* ============================================================
   PromptMock — caixa branca centralizada, padrão Harvey.
   ============================================================ */

function PromptMock() {
  return (
    <div className="mx-auto mt-16 w-full max-w-[860px] md:mt-20">
      {/* Linha superior: chips Caso + Cliente */}
      <div className="mb-3 flex items-center gap-5 px-1 text-[13px] text-foreground/65">
        <button
          type="button"
          className="flex items-center gap-1.5 rounded-md py-1 transition-colors hover:text-foreground"
        >
          <Briefcase className="h-3.5 w-3.5" strokeWidth={1.6} />
          <span>Escolher caso</span>
        </button>
        <button
          type="button"
          className="flex items-center gap-1.5 rounded-md py-1 transition-colors hover:text-foreground"
        >
          <FileText className="h-3.5 w-3.5" strokeWidth={1.6} />
          <span>Definir cliente</span>
        </button>
      </div>

      {/* Caixa principal */}
      <div className="rounded-[14px] border border-border bg-card shadow-[0_1px_0_rgba(20,20,20,0.04),0_24px_60px_-30px_rgba(20,20,20,0.18)]">
        {/* Anexos inline */}
        <div className="flex flex-wrap items-center gap-2 px-5 pt-5">
          <AttachmentChip icon={<FileText className="h-3.5 w-3.5" />}>
            Petição_Inicial.pdf
          </AttachmentChip>
          <AttachmentChip icon={<Globe className="h-3.5 w-3.5" />}>
            Pesquisa web
          </AttachmentChip>
        </div>

        {/* Prompt em texto */}
        <div className="px-5 pb-5 pt-4">
          <p className="text-pretty text-[15px] leading-[1.55] text-foreground/85 md:text-[15.5px]">
            Represento a Construtora Andrade Mendes em ação trabalhista
            coletiva. Quais as teses de defesa mais sólidas frente ao
            entendimento atual do TST e como estruturar a contestação
          </p>
          {/* Cursor piscante simulado, igual harvey */}
          <span
            aria-hidden
            className="ml-0.5 inline-block h-[1em] w-[1.5px] translate-y-[2px] bg-foreground/80 align-middle [animation:specterCaret_1.05s_steps(2)_infinite]"
          />
        </div>

        {/* Footer da caixa: ferramentas + CTA */}
        <div className="flex items-center justify-between gap-4 border-t border-border/70 px-3 py-2.5">
          {/* Ferramentas à esquerda */}
          <div className="flex items-center gap-1 text-[13px] text-foreground/70">
            <ToolButton icon={<Paperclip className="h-3.5 w-3.5" />}>
              Arquivos e fontes
            </ToolButton>
            <ToolButton icon={<Sparkles className="h-3.5 w-3.5" />}>
              Prompts
            </ToolButton>
            <ToolButton icon={<Sliders className="h-3.5 w-3.5" />}>
              Personalizar
            </ToolButton>
            <ToolButton icon={<Wand2 className="h-3.5 w-3.5" />}>
              Aprimorar
            </ToolButton>
          </div>

          <span aria-hidden className="hidden h-5 w-px bg-border md:block" />

          {/* Pesquisa profunda + Pedir ao Conselho */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="hidden items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[13px] text-foreground/70 transition-colors hover:bg-secondary/60 hover:text-foreground sm:flex"
            >
              <Sparkles className="h-3.5 w-3.5" strokeWidth={1.6} />
              <span>Pesquisa profunda</span>
              <ChevronDown className="h-3 w-3 opacity-60" />
            </button>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-md bg-foreground px-3.5 py-1.5 text-[13px] font-medium text-background transition-colors hover:bg-foreground/90"
            >
              Pedir ao Conselho
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          </div>
        </div>
      </div>

      {/* Chips de integrações sugeridas — abaixo do card */}
      <ul className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        {SOURCES.map((s) => (
          <li key={s.label}>
            <button
              type="button"
              className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-[12.5px] text-foreground/80 transition-colors hover:border-foreground/30 hover:text-foreground"
            >
              <span aria-hidden className={`h-2 w-2 rounded-full ${s.dot}`} />
              <span>{s.label}</span>
              <Plus className="h-3 w-3 opacity-50" strokeWidth={2} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function AttachmentChip({
  icon,
  children,
}: {
  icon: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/60 px-2.5 py-1 text-[12.5px] text-foreground/80">
      <span aria-hidden className="opacity-70">
        {icon}
      </span>
      {children}
    </span>
  )
}

function ToolButton({
  icon,
  children,
}: {
  icon: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 transition-colors hover:bg-secondary/60 hover:text-foreground"
    >
      <span aria-hidden>{icon}</span>
      <span className="hidden sm:inline">{children}</span>
    </button>
  )
}
