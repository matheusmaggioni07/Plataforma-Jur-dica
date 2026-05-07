/**
 * Specter — Catálogo de ferramentas da plataforma.
 *
 * Fonte única de verdade sobre as 7 ferramentas que a Donna pode
 * recomendar no perfil do cliente. É consumido por:
 *   - `app/api/donna/clients/[id]/recommendations/route.ts` (system prompt)
 *   - `components/donna/tool-recommendations-panel.tsx` (CTAs e ícones)
 *
 * Importante: o `id` é opaco e estável — a IA é instruída a devolver
 * apenas estes ids no JSON, então qualquer renomeação aqui exige
 * atualizar também o system prompt do endpoint de recomendações.
 *
 * O `kind` rotula o tipo de uso predominante; ele dá à Donna um
 * vocabulário curto para classificar o caso (redigir, refinar, etc.)
 * antes de selecionar as ferramentas concretas.
 */

import {
  ScrollText,
  Brain,
  Calculator,
  Scan,
  Search,
  LayoutTemplate,
  MessagesSquare,
  type LucideIcon,
} from "lucide-react"

export type DonnaToolId =
  | "ross"
  | "harvey"
  | "louis"
  | "saul"
  | "sherlock"
  | "architect"
  | "conselho"

export interface DonnaTool {
  id: DonnaToolId
  /** Nome de exibição. */
  name: string
  /** Numeração romana usada na sidebar (mantém a estética Specter). */
  code: string
  /** Rota da ferramenta dentro do dashboard. */
  href: string
  icon: LucideIcon
  /** Ação curta — usada no chip do card ("Redigir peça", "Refinar tese"). */
  verb: string
  /** Frase única que a IA usa como contexto para decidir quando recomendar. */
  pitch: string
  /** Quando esta ferramenta é a escolha CERTA. Bullets curtas. */
  whenToUse: string[]
}

/**
 * Catálogo imutável. Ordem casa com a sidebar (I→VII), então a UI
 * pode renderizar in-order sem precisar reordenar.
 */
export const DONNA_TOOLS: readonly DonnaTool[] = [
  {
    id: "ross",
    name: "Ross",
    code: "I",
    href: "/dashboard/closer",
    icon: ScrollText,
    verb: "Redigir peça",
    pitch:
      "Redação de peças jurídicas do zero a partir de fatos, tese e pedido — petição inicial, contestação, recurso, alegações finais.",
    whenToUse: [
      "Você precisa entregar uma peça pronta a partir do nada.",
      "Há prazo curto e o cliente já passou os fatos.",
      "Quer um primeiro draft com fundamentação jurídica densa.",
    ],
  },
  {
    id: "harvey",
    name: "Harvey",
    code: "II",
    href: "/dashboard/julgador",
    icon: Brain,
    verb: "Refinar tese",
    pitch:
      "Simulador adversarial: lê sua tese e devolve como o julgador pensaria nas brechas, contra-argumentos e jurisprudência contrária.",
    whenToUse: [
      "Já existe uma tese ou peça e você quer estressá-la antes de protocolar.",
      "Precisa antecipar argumentos do juiz ou da parte contrária.",
      "Quer descobrir o ponto fraco da fundamentação.",
    ],
  },
  {
    id: "louis",
    name: "Louis",
    code: "III",
    href: "/dashboard/calculo",
    icon: Calculator,
    verb: "Calcular valor",
    pitch:
      "Cálculos jurídicos: liquidação de sentença, atualização monetária, juros, honorários, danos morais, RPV/precatório.",
    whenToUse: [
      "Há valor envolvido (indenização, verbas, atualização).",
      "Precisa preparar planilha de cálculo para o processo.",
      "Quer estimar custo/benefício antes de propor acordo.",
    ],
  },
  {
    id: "saul",
    name: "Saul",
    code: "IV",
    href: "/dashboard/scanner",
    icon: Scan,
    verb: "Triagem rápida",
    pitch:
      "Triagem tática de documento longo (contrato, sentença, parecer) — devolve resumo, riscos e próximos passos em segundos.",
    whenToUse: [
      "Você acabou de receber um documento extenso e precisa entender rápido.",
      "Quer extrair os 3-5 pontos críticos antes da audiência.",
      "Cliente mandou contrato e você precisa apontar cláusulas perigosas.",
    ],
  },
  {
    id: "sherlock",
    name: "Sherlock",
    code: "V",
    href: "/dashboard/dossie",
    icon: Search,
    verb: "Investigar",
    pitch:
      "Dossiê investigativo: cruza nome/CNPJ/processo com bases públicas e devolve histórico, processos relacionados e pessoas vinculadas.",
    whenToUse: [
      "Você quer mapear o histórico processual da parte contrária.",
      "Precisa identificar laranjas, sócios ocultos ou litigância serial.",
      "O cliente é novo e você quer fazer due diligence reversa.",
    ],
  },
  {
    id: "architect",
    name: "Architect",
    code: "VI",
    href: "/dashboard/architect",
    icon: LayoutTemplate,
    verb: "Modelar documento",
    pitch:
      "Gera documentos visuais customizados (contrato, parecer, ata, procuração) com layout HTML pronto para exportar em PDF.",
    whenToUse: [
      "Precisa de um documento bonito para entregar ao cliente.",
      "Quer um template reutilizável para um tipo de processo.",
      "O conteúdo é mais administrativo do que jurídico-contencioso.",
    ],
  },
  {
    id: "conselho",
    name: "Conselho IA",
    code: "VII",
    href: "/dashboard/chat",
    icon: MessagesSquare,
    verb: "Pedir opinião",
    pitch:
      "Conselho jurídico em formato de conversa — você expõe a dúvida e recebe segunda opinião antes de decidir o caminho.",
    whenToUse: [
      "Você está em dúvida estratégica e quer pensar alto.",
      "O caso é peculiar e nenhuma das outras ferramentas se encaixa direto.",
      "Precisa explorar caminhos antes de escolher uma das peças acima.",
    ],
  },
] as const

const TOOLS_BY_ID = new Map<DonnaToolId, DonnaTool>(
  DONNA_TOOLS.map((t) => [t.id, t]),
)

export function getDonnaTool(id: string): DonnaTool | null {
  return TOOLS_BY_ID.get(id as DonnaToolId) ?? null
}

/**
 * Bloco de prompt formatado para alimentar a IA. Mantém a Donna
 * obrigada a escolher entre estes ids — qualquer outro id devolvido
 * é descartado pelo backend.
 */
export function toolsPromptCatalog(): string {
  return DONNA_TOOLS.map(
    (t) =>
      `- id: "${t.id}" — ${t.name} · ${t.verb}. ${t.pitch}\n  Use quando: ${t.whenToUse
        .map((s) => `(${s})`)
        .join(" ")}`,
  ).join("\n")
}
