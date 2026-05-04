/**
 * Catálogo das páginas de Soluções — Specter por perfil de cliente.
 * Alimenta a rota dinâmica /solucoes/[slug] e o footer.
 */

export type SolutionPillar = {
  title: string
  description: string
}

export type SolutionMetric = {
  value: string
  label: string
}

export type Solution = {
  slug: string
  category: string
  name: string
  tagline: string
  heroTitle: string
  heroHighlight: string
  heroDescription: string
  intro: string
  pillars: SolutionPillar[]
  metrics: SolutionMetric[]
  /** Módulos da plataforma especialmente úteis para esse perfil. */
  recommendedModules: string[]
}

export const SOLUTIONS: Solution[] = [
  {
    slug: "bancas-full-service",
    category: "Soluções",
    name: "Bancas full-service",
    tagline: "Padrão pericial em todas as áreas. Sem inflar quadro.",
    heroTitle: "Escale a operação",
    heroHighlight: "sem inflar o quadro.",
    heroDescription:
      "Specter mantém o padrão pericial da banca em cível, trabalhista, tributário, penal, regulatório e contencioso administrativo — com a mesma assinatura editorial em todas as peças.",
    intro:
      "Bancas full-service vivem o paradoxo do crescimento: cada nova área demanda especialistas, e cada especialista escasso ergue o custo fixo. Specter resolve sem comprometer qualidade — os agentes operam com profundidade técnica em todas as áreas, padronizam a saída editorial e auditam cada peça antes da entrega. A banca cresce em receita; o quadro cresce só onde o capital humano realmente faz diferença.",
    pillars: [
      {
        title: "Padrão único editorial",
        description:
          "Cada peça sai com o mesmo tom, estrutura e profundidade técnica que sócios da banca produziriam. Cliente nunca sente diferença entre áreas.",
      },
      {
        title: "Cobertura horizontal completa",
        description:
          "Cível, Recursos, Trabalhista, Tributário, Penal, Família, Consumidor, Empresarial, Imobiliário, Previdenciário e Extrajudicial.",
      },
      {
        title: "Sócio liberado",
        description:
          "Tarefas técnicas saem do calendário do sócio. Tempo retorna para tese, cliente sênior e captação.",
      },
    ],
    metrics: [
      { value: "12", label: "Áreas cobertas" },
      { value: "71", label: "Peças no catálogo" },
      { value: "5x", label: "Velocidade de produção" },
    ],
    recommendedModules: ["ross", "harvey", "louis", "conselho"],
  },
  {
    slug: "boutiques-de-litigio",
    category: "Soluções",
    name: "Boutiques de litígio",
    tagline: "Da tese à blindagem contra reforma. No DNA do julgador.",
    heroTitle: "A peça vencedora",
    heroHighlight: "para quem vai julgar.",
    heroDescription:
      "Boutiques de litígio operam Specter para calibrar cada peça à mentalidade do magistrado, blindar a tese contra reforma e ganhar antes da audiência.",
    intro:
      "Litígio estratégico não tolera peça padronizada. Specter foi desenhada para boutiques que vendem tese: cada agente serve à arquitetura de um caso vencedor. Harvey investiga o magistrado em cinco dimensões, Saul mapeia contradições do depoimento, Sherlock localiza ativos e desnuda o devedor, Ross redige com a precisão do parecer e Conselho costura tudo no produto final.",
    pillars: [
      {
        title: "Calibração ao julgador",
        description:
          "Harvey investiga o DNA decisório do magistrado e refina a peça à luz do achado. Sem tese genérica, sem peça reaproveitada.",
      },
      {
        title: "Inteligência de audiência",
        description:
          "Saul transcreve em tempo real, cruza com os documentos do processo e devolve mapa de contradições + perguntas de acareação prontas.",
      },
      {
        title: "Blindagem contra reforma",
        description:
          "Súmulas-escudo, doutrina de estimação e gatilhos de convencimento explícitos antes do protocolo.",
      },
    ],
    metrics: [
      { value: "5", label: "Dimensões do magistrado" },
      { value: "< 4 min", label: "Por análise tática" },
      { value: "100%", label: "Auditável" },
    ],
    recommendedModules: ["harvey", "saul", "ross", "sherlock"],
  },
  {
    slug: "departamentos-juridicos",
    category: "Soluções",
    name: "Departamentos jurídicos",
    tagline: "Reduza o gasto com escritório externo. Internalize o trabalho.",
    heroTitle: "O escritório externo,",
    heroHighlight: "internalizado.",
    heroDescription:
      "Departamentos jurídicos usam Specter para triagem, parecer e elaboração — reduzindo o que vai para escritório externo e mantendo controle do conhecimento dentro de casa.",
    intro:
      "Para o departamento jurídico, cada hora de escritório externo é dinheiro escapando da empresa. Specter executa o trabalho que tradicionalmente saía para fora — triagem de demandas, pareceres, contratos, peças de massa, due diligence — com qualidade auditável e a um custo proporcional. O conhecimento fica em casa.",
    pillars: [
      {
        title: "Triagem instantânea",
        description:
          "Cada demanda recebe parecer técnico antes de decidir se vai para externo, para acordo ou para arquivamento.",
      },
      {
        title: "Padrão de matriz",
        description:
          "Toda peça produzida segue o padrão editorial corporativo. Cliente interno, advogado adverso e juiz reconhecem a marca.",
      },
      {
        title: "Custo proporcional",
        description:
          "Substitua hora de escritório externo por subscrição mensal. Volume não escala custo — escala produtividade.",
      },
    ],
    metrics: [
      { value: "−40%", label: "Gasto com externo" },
      { value: "10x", label: "Triagem/dia" },
      { value: "100%", label: "Conhecimento interno" },
    ],
    recommendedModules: ["ross", "louis", "sherlock", "conselho"],
  },
  {
    slug: "tributario-e-empresarial",
    category: "Soluções",
    name: "Tributário e empresarial",
    tagline: "Profundidade técnica de parecer. Em escala.",
    heroTitle: "Parecer técnico",
    heroHighlight: "em escala.",
    heroDescription:
      "Specter entrega profundidade de parecer em tributário, societário e contratual — com cálculo, jurisprudência clicável e estrutura editorial de banca de elite.",
    intro:
      "Tributário e empresarial vivem da profundidade. Specter foi calibrada para entregar análise no nível do parecer — com Louis executando perícia contábil, Ross redigindo memoriais e contratos sob padrão editorial de banca, Harvey calibrando à luz do contencioso administrativo e Conselho coordenando tudo. Sem retrabalho, sem incidente de liquidação, sem peça que não sustenta no tribunal.",
    pillars: [
      {
        title: "Cálculo auditável",
        description:
          "Louis cobre revisional, atualização monetária, INSS, FGTS, PASEP e cálculos contratuais com memória analítica linha a linha.",
      },
      {
        title: "Memoriais e contratos",
        description:
          "Ross redige memoriais administrativos, contratos e atos societários com profundidade técnica e jurisprudência clicável.",
      },
      {
        title: "Tese alinhada",
        description:
          "Harvey investiga o histórico de turmas e relatores em tributário e calibra a peça com base no padrão decisório.",
      },
    ],
    metrics: [
      { value: "13+", label: "Módulos de cálculo" },
      { value: "100%", label: "Memória auditável" },
      { value: "3x", label: "Por parecer técnico" },
    ],
    recommendedModules: ["louis", "ross", "harvey", "conselho"],
  },
]

export function getSolution(slug: string): Solution | undefined {
  return SOLUTIONS.find((s) => s.slug === slug)
}
