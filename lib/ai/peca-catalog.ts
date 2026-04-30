/**
 * Catálogo completo de peças jurídicas suportadas pelo Ross.
 *
 * Cada peça é um animal diferente: procuração não tem "tese e pedidos",
 * embargos de declaração não têm "fatos", contrato de honorários não tem
 * "magistrado". Por isso cada peça declara exatamente os campos que
 * realmente fazem sentido para ela e uma SPEC com a estrutura técnica
 * que a IA deve seguir religiosamente.
 */

export type FieldType = "text" | "textarea" | "select"

export type PecaField = {
  id: string
  label: string
  type: FieldType
  placeholder?: string
  required?: boolean
  optional?: boolean
  hint?: string
  rows?: number
  options?: { value: string; label: string }[]
  span?: 1 | 2
}

export type PecaSpec = {
  /** Como a peça deve se chamar no cabeçalho. */
  formato: string
  /** Estrutura obrigatória da peça em ordem. */
  estrutura: string[]
  /** Base legal central que a peça SEMPRE deve mencionar. */
  baseLegal: string
  /** Observações técnicas específicas (jurisprudência, prazos, ritos). */
  observacoes: string
  /** Fechamento padrão da peça. */
  fechamento: string
}

export type Peca = {
  id: string
  label: string
  category: PecaCategory
  description: string
  fields: PecaField[]
  spec: PecaSpec
}

export type PecaCategory =
  | "Cível"
  | "Recursos"
  | "Trabalhista"
  | "Penal"
  | "Tributário"
  | "Família"
  | "Consumidor"
  | "Previdenciário"
  | "Empresarial e Imobiliário"
  | "Extrajudicial"
  | "Contratos"
  | "Procurações"

/* ------------------------------------------------------------------ */
/* Campos reutilizáveis                                                */
/* ------------------------------------------------------------------ */

const F = {
  foro: (label = "Tribunal / Vara"): PecaField => ({
    id: "foro",
    label,
    type: "text",
    placeholder: "Ex.: 4ª Vara Cível da Comarca de São Paulo/SP",
    required: true,
    span: 2,
  }),
  magistrado: (): PecaField => ({
    id: "magistrado",
    label: "Magistrado(a)",
    type: "text",
    placeholder: "Ex.: Dr. Marcos Vinícius",
    optional: true,
    hint: "Se informado, o Closer calibra estilo e citações ao perfil do julgador.",
  }),
  numeroProcesso: (required = true): PecaField => ({
    id: "numeroProcesso",
    label: "Nº do Processo",
    type: "text",
    placeholder: "0000000-00.0000.0.00.0000",
    required,
  }),
  partes: (): PecaField => ({
    id: "partes",
    label: "Partes",
    type: "text",
    placeholder: "Ex.: João da Silva × Construtora Verdana Ltda.",
    required: true,
    span: 2,
  }),
  qualificacaoAutor: (): PecaField => ({
    id: "qualificacaoAutor",
    label: "Qualificação do Autor / Requerente",
    type: "textarea",
    placeholder:
      "Nome completo, nacionalidade, estado civil, profissão, RG, CPF, endereço, e-mail.",
    required: true,
    rows: 3,
    span: 2,
  }),
  qualificacaoReu: (label = "Qualificação do Réu / Requerido"): PecaField => ({
    id: "qualificacaoReu",
    label,
    type: "textarea",
    placeholder:
      "Nome/Razão social, CNPJ/CPF, endereço completo, e-mail (se conhecido).",
    required: true,
    rows: 3,
    span: 2,
  }),
  fatos: (rows = 6): PecaField => ({
    id: "fatos",
    label: "Dos Fatos",
    type: "textarea",
    placeholder:
      "Narre os fatos de forma cronológica, objetiva e com todos os elementos relevantes (datas, valores, documentos).",
    required: true,
    rows,
    span: 2,
  }),
  fundamentos: (rows = 4): PecaField => ({
    id: "fundamentos",
    label: "Tese / Fundamentos jurídicos",
    type: "textarea",
    placeholder:
      "Qual é a tese central? Quais artigos, súmulas e precedentes sustentam o direito?",
    required: true,
    rows,
    span: 2,
  }),
  pedidos: (rows = 4): PecaField => ({
    id: "pedidos",
    label: "Dos Pedidos",
    type: "textarea",
    placeholder:
      "Liste os pedidos com clareza: condenação, valores, tutela de urgência, gratuidade, etc.",
    required: true,
    rows,
    span: 2,
  }),
  valorCausa: (): PecaField => ({
    id: "valorCausa",
    label: "Valor da causa",
    type: "text",
    placeholder: "R$ 50.000,00",
    optional: true,
  }),
  provas: (): PecaField => ({
    id: "provas",
    label: "Provas pretendidas",
    type: "textarea",
    placeholder:
      "Documental, testemunhal, pericial. Liste documentos juntados e provas a produzir.",
    optional: true,
    rows: 2,
    span: 2,
  }),
}

/* ------------------------------------------------------------------ */
/* Catálogo                                                            */
/* ------------------------------------------------------------------ */

export const PECAS: Peca[] = [
  /* =================== CÍVEL =================== */
  {
    id: "peticao-inicial-civel",
    label: "Petição Inicial — Cível",
    category: "Cível",
    description:
      "Peça inaugural cível com qualificação, fatos, direito, pedidos e valor da causa.",
    fields: [
      F.foro(),
      F.magistrado(),
      F.qualificacaoAutor(),
      F.qualificacaoReu(),
      F.fatos(),
      F.fundamentos(),
      F.pedidos(),
      F.valorCausa(),
      F.provas(),
    ],
    spec: {
      formato: "PETIÇÃO INICIAL",
      estrutura: [
        "Endereçamento ao juízo competente",
        "Qualificação completa do(s) autor(es) e réu(s)",
        "I — Dos Fatos",
        "II — Do Direito (com legislação, súmulas e jurisprudência)",
        "III — Da Tutela de Urgência (quando cabível)",
        "IV — Dos Pedidos (rol numerado, claro e completo)",
        "V — Das Provas",
        "VI — Do Valor da Causa",
        "Fecho com pedido de deferimento, local, data e assinatura",
      ],
      baseLegal:
        "CPC arts. 319 e 320 (requisitos da inicial), 300 (tutela de urgência), 98 (gratuidade) e legislação específica do tema.",
      observacoes:
        "Trazer requerimento de citação, indicar provas pretendidas, juntar procuração e documentos. Em caso de relação consumerista, fundar no CDC e pedir inversão do ônus da prova.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "contestacao-civel",
    label: "Contestação — Cível",
    category: "Cível",
    description:
      "Defesa cível com preliminares, mérito e impugnação específica dos fatos.",
    fields: [
      F.foro(),
      F.magistrado(),
      F.numeroProcesso(),
      F.partes(),
      {
        id: "preliminares",
        label: "Preliminares",
        type: "textarea",
        placeholder:
          "Inépcia, ilegitimidade, prescrição, decadência, conexão, etc. Detalhe os fundamentos.",
        optional: true,
        rows: 3,
        span: 2,
      },
      {
        id: "impugnacaoFatos",
        label: "Impugnação específica dos fatos",
        type: "textarea",
        placeholder:
          "Para cada fato narrado pelo autor, diga se é verdadeiro, parcialmente verdadeiro ou falso, e por quê.",
        required: true,
        rows: 5,
        span: 2,
      },
      F.fundamentos(),
      F.pedidos(),
      F.provas(),
    ],
    spec: {
      formato: "CONTESTAÇÃO",
      estrutura: [
        "Endereçamento ao juízo da causa",
        "Identificação do processo e partes",
        "I — Das Preliminares (quando houver)",
        "II — Do Mérito: Impugnação específica dos fatos",
        "III — Do Direito",
        "IV — Dos Pedidos (improcedência, custas, honorários)",
        "V — Das Provas",
        "Fecho",
      ],
      baseLegal:
        "CPC arts. 335 (prazo), 336 (toda matéria de defesa), 337 (preliminares), 341 (ônus da impugnação específica).",
      observacoes:
        "ATENÇÃO ao princípio da eventualidade: tudo deve ser arguido nesta peça. Impugnar fato a fato sob pena de presunção de veracidade.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "replica",
    label: "Réplica",
    category: "Cível",
    description: "Manifestação do autor sobre a contestação.",
    fields: [
      F.foro(),
      F.numeroProcesso(),
      F.partes(),
      {
        id: "pontosContestacao",
        label: "Pontos da contestação a refutar",
        type: "textarea",
        placeholder:
          "Liste os argumentos da contestação que precisam ser rebatidos (preliminares e mérito).",
        required: true,
        rows: 5,
        span: 2,
      },
      F.fundamentos(3),
    ],
    spec: {
      formato: "RÉPLICA",
      estrutura: [
        "Endereçamento e identificação",
        "I — Da rejeição das preliminares",
        "II — Da impugnação do mérito",
        "III — Do reforço probatório",
        "IV — Dos requerimentos finais (com pedido de procedência)",
      ],
      baseLegal:
        "CPC art. 350 (réplica) e art. 351 (impugnação a fatos novos).",
      observacoes:
        "Foco em desconstruir cirurgicamente cada argumento da defesa, sem repetir desnecessariamente a inicial.",
      fechamento: "Nestes termos, pede deferimento.",
    },
  },
  {
    id: "reconvencao",
    label: "Reconvenção",
    category: "Cível",
    description:
      "Pretensão autônoma do réu contra o autor, na própria contestação.",
    fields: [
      F.foro(),
      F.numeroProcesso(),
      F.partes(),
      {
        id: "conexaoCausa",
        label: "Conexão com a causa principal",
        type: "textarea",
        placeholder:
          "Demonstre a conexão da reconvenção com a ação principal ou com o fundamento da defesa.",
        required: true,
        rows: 3,
        span: 2,
      },
      F.fatos(4),
      F.fundamentos(3),
      F.pedidos(3),
      F.valorCausa(),
    ],
    spec: {
      formato: "RECONVENÇÃO",
      estrutura: [
        "Endereçamento e identificação do feito",
        "Demonstração da conexão (CPC 343)",
        "I — Dos Fatos",
        "II — Do Direito",
        "III — Dos Pedidos da reconvenção",
        "IV — Do Valor da causa reconvencional",
      ],
      baseLegal:
        "CPC art. 343 (reconvenção apresentada na contestação).",
      observacoes:
        "Formular como pretensão autônoma com seus próprios fatos, fundamentos e pedidos.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "cumprimento-sentenca",
    label: "Cumprimento de Sentença",
    category: "Cível",
    description:
      "Petição para iniciar o cumprimento de sentença que reconheça obrigação de pagar quantia.",
    fields: [
      F.foro(),
      F.numeroProcesso(),
      F.partes(),
      {
        id: "tituloExecutivo",
        label: "Título executivo (sentença/acórdão)",
        type: "textarea",
        placeholder:
          "Descreva a decisão exequenda: data, dispositivo, trânsito em julgado.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "valorAtualizado",
        label: "Valor atualizado da execução",
        type: "text",
        placeholder: "R$ 120.345,67 (incluir memória de cálculo nos autos)",
        required: true,
      },
      F.magistrado(),
    ],
    spec: {
      formato: "CUMPRIMENTO DE SENTENÇA",
      estrutura: [
        "Endereçamento ao juízo da execução",
        "Identificação do título executivo",
        "Cálculo atualizado (com correção e juros)",
        "Pedido de intimação para pagamento em 15 dias (multa e honorários do art. 523)",
        "Pedido de penhora online via SISBAJUD em caso de inércia",
      ],
      baseLegal:
        "CPC arts. 523 a 527 (cumprimento definitivo), 525 (impugnação) e 854 (penhora online).",
      observacoes:
        "Lembrar a multa de 10% e honorários de 10% se não houver pagamento espontâneo no prazo.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "impugnacao-cumprimento-sentenca",
    label: "Impugnação ao Cumprimento de Sentença",
    category: "Cível",
    description:
      "Defesa do executado nas hipóteses taxativas do art. 525 do CPC.",
    fields: [
      F.foro(),
      F.numeroProcesso(),
      F.partes(),
      {
        id: "materiasImpugnacao",
        label: "Matérias arguidas (CPC 525, §1º)",
        type: "textarea",
        placeholder:
          "Excesso de execução, inexigibilidade do título, falta de citação no processo de origem, prescrição, etc.",
        required: true,
        rows: 4,
        span: 2,
      },
      F.fundamentos(3),
      F.pedidos(3),
    ],
    spec: {
      formato: "IMPUGNAÇÃO AO CUMPRIMENTO DE SENTENÇA",
      estrutura: [
        "Endereçamento e identificação",
        "Tempestividade",
        "Garantia do juízo (quando aplicável)",
        "Das matérias arguidas (CPC 525, §1º)",
        "Dos pedidos (extinção/redução/efeito suspensivo)",
      ],
      baseLegal:
        "CPC art. 525 (rol taxativo) e art. 525, §6º (efeito suspensivo).",
      observacoes:
        "As matérias são taxativas. Detalhar cálculo quando alegar excesso de execução, sob pena de não conhecimento.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "acao-rescisoria",
    label: "Ação Rescisória",
    category: "Cível",
    description:
      "Ação para desconstituir decisão de mérito transitada em julgado nas hipóteses do art. 966.",
    fields: [
      F.foro("Tribunal competente para a rescisória"),
      F.partes(),
      {
        id: "decisaoRescindenda",
        label: "Decisão rescindenda",
        type: "textarea",
        placeholder:
          "Identifique a decisão (juízo, processo, data, dispositivo) e o trânsito em julgado.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "hipoteseRescisoria",
        label: "Hipótese do art. 966",
        type: "select",
        required: true,
        options: [
          { value: "I", label: "I — Prevaricação, concussão ou corrupção" },
          { value: "II", label: "II — Juiz impedido ou absolutamente incompetente" },
          { value: "III", label: "III — Dolo, coação ou simulação" },
          { value: "IV", label: "IV — Ofensa à coisa julgada" },
          { value: "V", label: "V — Violação manifesta de norma jurídica" },
          { value: "VI", label: "VI — Prova falsa" },
          { value: "VII", label: "VII — Prova nova" },
          { value: "VIII", label: "VIII — Erro de fato verificável" },
        ],
      },
      F.fundamentos(4),
      F.pedidos(3),
      F.valorCausa(),
    ],
    spec: {
      formato: "AÇÃO RESCISÓRIA",
      estrutura: [
        "Endereçamento ao Tribunal competente",
        "Qualificação das partes",
        "Identificação detalhada da decisão rescindenda",
        "Tempestividade (prazo de 2 anos do trânsito)",
        "Da hipótese do art. 966 invocada",
        "Do juízo rescindente (desconstituição) e rescisório (novo julgamento)",
        "Dos pedidos",
      ],
      baseLegal:
        "CPC arts. 966 a 975 (hipóteses, prazo decadencial e procedimento).",
      observacoes:
        "Atentar ao depósito de 5% (art. 968, II) e ao prazo decadencial de 2 anos (art. 975).",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "mandado-seguranca-civel",
    label: "Mandado de Segurança",
    category: "Cível",
    description:
      "Writ contra ato ilegal ou abusivo de autoridade pública violador de direito líquido e certo.",
    fields: [
      F.foro("Tribunal/Vara competente em razão da autoridade coatora"),
      {
        id: "impetrante",
        label: "Qualificação do Impetrante",
        type: "textarea",
        placeholder: "Nome/CNPJ, endereço, etc.",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "autoridadeCoatora",
        label: "Autoridade Coatora",
        type: "text",
        placeholder: "Ex.: Sr. Delegado da Receita Federal em Campinas/SP",
        required: true,
        span: 2,
      },
      {
        id: "atoCoator",
        label: "Ato coator atacado",
        type: "textarea",
        placeholder:
          "Descreva o ato ilegal ou abusivo, sua data, e por que viola direito líquido e certo.",
        required: true,
        rows: 4,
        span: 2,
      },
      F.fundamentos(3),
      {
        id: "pedidoLiminar",
        label: "Pedido liminar",
        type: "textarea",
        placeholder:
          "Demonstre o fumus boni iuris e o periculum in mora; especifique a ordem liminar pretendida.",
        required: true,
        rows: 3,
        span: 2,
      },
    ],
    spec: {
      formato: "MANDADO DE SEGURANÇA",
      estrutura: [
        "Endereçamento ao juízo/tribunal competente",
        "Qualificação do impetrante e indicação da autoridade coatora",
        "Dos Fatos (ato coator)",
        "Do Direito (direito líquido e certo)",
        "Da Liminar (fumus boni iuris + periculum in mora)",
        "Dos Pedidos (notificação, oitiva do MP, concessão da segurança)",
      ],
      baseLegal:
        "Lei 12.016/2009; CF art. 5º, LXIX; precedentes do STF e STJ sobre direito líquido e certo.",
      observacoes:
        "Prazo de 120 dias para impetrar (art. 23). Direito líquido e certo: fato comprovado documentalmente, sem dilação probatória.",
      fechamento:
        "Termos em que, requerendo a notificação da autoridade coatora e a oitiva do Ministério Público, pede deferimento.",
    },
  },
  {
    id: "acao-monitoria",
    label: "Ação Monitória",
    category: "Cível",
    description:
      "Cobrança fundada em prova escrita sem eficácia de título executivo (cheque prescrito, contrato sem assinatura de testemunhas etc.).",
    fields: [
      F.foro("Vara Cível competente"),
      F.qualificacaoAutor(),
      F.qualificacaoReu(),
      {
        id: "provaEscrita",
        label: "Prova escrita que embasa a monitória",
        type: "textarea",
        placeholder:
          "Descreva o documento (cheque, duplicata, contrato, e-mail, etc.), valor, vencimento e por que não é título executivo.",
        required: true,
        rows: 4,
        span: 2,
      },
      {
        id: "valorDevido",
        label: "Valor atualizado da dívida",
        type: "text",
        placeholder: "Ex.: R$ 47.832,55 (em 02/2026), com correção e juros de 1% a.m.",
        required: true,
        span: 2,
      },
      F.fundamentos(3),
      F.pedidos(3),
      F.valorCausa(),
    ],
    spec: {
      formato: "AÇÃO MONITÓRIA",
      estrutura: [
        "Endereçamento ao juízo competente (foro do domicílio do réu)",
        "Qualificação completa das partes",
        "I — Dos Fatos (origem da dívida e prova escrita)",
        "II — Da prova escrita sem eficácia de título executivo (CPC 700)",
        "III — Do Direito",
        "IV — Dos Pedidos (mandado de pagamento em 15 dias, conversão em título caso não haja embargos)",
        "V — Do valor da causa",
      ],
      baseLegal:
        "CPC arts. 700 a 702. Súmula 247/STJ — cheque prescrito é prova escrita hábil. Súmula 503/STJ — duplicata sem aceite.",
      observacoes:
        "Acompanhar o pedido de mandado de pagamento de 15 dias com isenção de honorários se houver pagamento (CPC 701, §1º). Se não houver embargos, constitui-se de pleno direito o título executivo judicial.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "embargos-terceiro",
    label: "Embargos de Terceiro",
    category: "Cível",
    description:
      "Defesa de bem ou posse de quem, não sendo parte no processo, sofreu constrição judicial indevida (penhora, sequestro, arresto).",
    fields: [
      F.foro("Juízo da causa principal (apenso)"),
      F.numeroProcesso(),
      {
        id: "embargante",
        label: "Qualificação do embargante (terceiro)",
        type: "textarea",
        placeholder:
          "Nome, qualificação e demonstração de que não é parte no processo principal.",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "constricao",
        label: "Ato de constrição combatido",
        type: "textarea",
        placeholder:
          "Descreva o ato (penhora, sequestro, arresto, indisponibilidade), data, processo e bem/direito atingido.",
        required: true,
        rows: 4,
        span: 2,
      },
      {
        id: "tituloPosseDominio",
        label: "Título de posse ou domínio",
        type: "textarea",
        placeholder:
          "Indique o título: matrícula, contrato de compra, recibo, posse mansa e pacífica anterior à constrição.",
        required: true,
        rows: 3,
        span: 2,
      },
      F.fundamentos(3),
      F.pedidos(3),
      F.valorCausa(),
    ],
    spec: {
      formato: "EMBARGOS DE TERCEIRO",
      estrutura: [
        "Endereçamento ao juízo da causa principal (em apenso)",
        "Qualificação do embargante (terceiro estranho ao feito)",
        "Tempestividade (5 dias antes da arrematação ou até 5 dias após o ato — CPC 675)",
        "I — Da legitimidade ativa (terceiro proprietário/possuidor)",
        "II — Do ato de constrição",
        "III — Do título de posse ou domínio (anterior à constrição)",
        "IV — Do Direito",
        "V — Dos Pedidos (liminar de manutenção/restituição, julgamento procedente, levantamento da constrição)",
      ],
      baseLegal:
        "CPC arts. 674 a 681. Súmulas 84 e 134/STJ — admite-se embargos com base em compromisso de compra e venda.",
      observacoes:
        "Pedir liminar de manutenção/restituição (CPC 678). Se houver má-fé do exequente, requerer condenação nos ônus.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "acao-consignatoria",
    label: "Ação de Consignação em Pagamento",
    category: "Cível",
    description:
      "Para o devedor que quer pagar mas o credor recusa, é desconhecido, está ausente ou exige além do devido.",
    fields: [
      F.foro("Vara Cível do foro do pagamento"),
      F.qualificacaoAutor(),
      F.qualificacaoReu("Qualificação do(s) credor(es) ou possíveis credores"),
      {
        id: "obrigacao",
        label: "Obrigação a ser quitada",
        type: "textarea",
        placeholder:
          "Descreva a obrigação (origem, valor, vencimento), o motivo da recusa ou o conflito de credores.",
        required: true,
        rows: 4,
        span: 2,
      },
      {
        id: "valorConsignar",
        label: "Valor a consignar",
        type: "text",
        placeholder: "Ex.: R$ 12.500,00 (a ser depositado no prazo de 5 dias).",
        required: true,
        span: 2,
      },
      F.fundamentos(3),
      F.pedidos(3),
      F.valorCausa(),
    ],
    spec: {
      formato: "AÇÃO DE CONSIGNAÇÃO EM PAGAMENTO",
      estrutura: [
        "Endereçamento ao foro do lugar do pagamento",
        "Qualificação das partes",
        "I — Dos Fatos (obrigação, oferta, recusa ou impasse)",
        "II — Da hipótese de cabimento (CC 335)",
        "III — Do depósito (CPC 542, I — em até 5 dias)",
        "IV — Dos Pedidos (julgamento procedente, extinção da obrigação, custas pelo réu)",
      ],
      baseLegal:
        "CC arts. 334 a 345. CPC arts. 539 a 549. Lei 8.245/91 art. 67 (locação).",
      observacoes:
        "Em locação, observar rito específico do art. 67 da Lei do Inquilinato. Sempre requerer o depósito como primeira providência (sem ele a ação não procede).",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "acao-possessoria",
    label: "Ação Possessória (Reintegração / Manutenção / Interdito)",
    category: "Cível",
    description:
      "Defesa da posse contra esbulho, turbação ou ameaça, com pedido de tutela possessória.",
    fields: [
      F.foro("Vara Cível do local do imóvel"),
      F.qualificacaoAutor(),
      F.qualificacaoReu(),
      {
        id: "modalidade",
        label: "Modalidade",
        type: "select",
        required: true,
        options: [
          { value: "reintegracao", label: "Reintegração de posse (esbulho)" },
          { value: "manutencao", label: "Manutenção de posse (turbação)" },
          { value: "interdito", label: "Interdito proibitório (ameaça)" },
        ],
      },
      {
        id: "anoEData",
        label: "Posse / esbulho de força nova ou velha",
        type: "select",
        required: true,
        options: [
          { value: "nova", label: "Força nova (até 1 ano e 1 dia) — rito especial com liminar" },
          { value: "velha", label: "Força velha (mais de 1 ano e 1 dia) — rito comum" },
        ],
        hint: "Determina o rito e a possibilidade de liminar (CPC 558).",
      },
      {
        id: "imovelDescricao",
        label: "Descrição do imóvel",
        type: "textarea",
        placeholder:
          "Endereço, matrícula, área, confrontações e atual estado de ocupação.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "atoMolestador",
        label: "Ato de esbulho / turbação / ameaça",
        type: "textarea",
        placeholder:
          "Descreva o ato (data, autor, modo), a posse anterior do autor e a perda/ameaça atual.",
        required: true,
        rows: 4,
        span: 2,
      },
      F.fundamentos(3),
      F.pedidos(3),
      F.valorCausa(),
    ],
    spec: {
      formato: "AÇÃO POSSESSÓRIA",
      estrutura: [
        "Endereçamento ao foro do imóvel",
        "Qualificação das partes",
        "I — Da posse anterior do autor (provas)",
        "II — Do esbulho / turbação / ameaça",
        "III — Da data do ato (força nova ou velha — CPC 558)",
        "IV — Da liminar (se força nova: provas pré-constituídas dispensam justificação prévia)",
        "V — Do Direito",
        "VI — Dos Pedidos",
      ],
      baseLegal:
        "CPC arts. 554 a 568. CC arts. 1.196 a 1.224. Súmula 415/STF — interdito proibitório também a coisa móvel.",
      observacoes:
        "Fungibilidade entre as três modalidades (CPC 554). Em força nova, pedir liminar com base em prova pré-constituída ou requerer justificação (CPC 562).",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "producao-antecipada-provas",
    label: "Produção Antecipada de Provas",
    category: "Cível",
    description:
      "Para preservar prova ameaçada, viabilizar autocomposição ou dirimir dúvidas antes do processo principal.",
    fields: [
      F.foro("Foro do local da prova ou do domicílio do réu"),
      F.qualificacaoAutor(),
      F.qualificacaoReu(),
      {
        id: "hipoteseCabimento",
        label: "Hipótese de cabimento (CPC 381)",
        type: "select",
        required: true,
        options: [
          { value: "I", label: "I — Receio de tornar-se impossível ou difícil a verificação dos fatos" },
          { value: "II", label: "II — Viabilizar autocomposição ou meio adequado de solução" },
          { value: "III", label: "III — Justificar ou evitar o ajuizamento da ação" },
        ],
      },
      {
        id: "provaPretendida",
        label: "Prova pretendida",
        type: "textarea",
        placeholder:
          "Descreva a prova (testemunhal, pericial, documental, vistoria), seu objeto e por que precisa ser produzida agora.",
        required: true,
        rows: 4,
        span: 2,
      },
      F.fundamentos(2),
      F.pedidos(2),
      F.valorCausa(),
    ],
    spec: {
      formato: "PRODUÇÃO ANTECIPADA DE PROVAS",
      estrutura: [
        "Endereçamento",
        "Qualificação das partes",
        "I — Do interesse de agir (uma das hipóteses do art. 381)",
        "II — Da prova pretendida e sua urgência/utilidade",
        "III — Do procedimento (sem caráter contencioso quanto ao mérito — CPC 382)",
        "IV — Dos Pedidos",
      ],
      baseLegal: "CPC arts. 381 a 383.",
      observacoes:
        "Não comporta defesa de mérito nem produz coisa julgada material — a prova fica documentada para uso futuro. Mencionar o caráter não contencioso do procedimento.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "impugnacao-justica-gratuita",
    label: "Impugnação à Justiça Gratuita",
    category: "Cível",
    description:
      "Para impugnar concessão de gratuidade ao adversário, demonstrando ausência de hipossuficiência.",
    fields: [
      F.foro("Juízo da causa"),
      F.numeroProcesso(),
      F.partes(),
      {
        id: "concessaoImpugnada",
        label: "Decisão / declaração de gratuidade impugnada",
        type: "textarea",
        placeholder:
          "Identifique a decisão que concedeu gratuidade ou a declaração de hipossuficiência.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "indicios",
        label: "Indícios de capacidade financeira do beneficiário",
        type: "textarea",
        placeholder:
          "Imóveis, veículos, atividade empresarial, renda declarada, redes sociais, viagens — anexar provas.",
        required: true,
        rows: 4,
        span: 2,
      },
      F.fundamentos(2),
      F.pedidos(2),
    ],
    spec: {
      formato: "IMPUGNAÇÃO À CONCESSÃO DA JUSTIÇA GRATUITA",
      estrutura: [
        "Endereçamento ao juízo da causa",
        "Identificação do feito e da concessão impugnada",
        "Tempestividade (15 dias da intimação — CPC 100)",
        "I — Da presunção relativa da declaração de hipossuficiência",
        "II — Dos indícios de capacidade financeira do impugnado",
        "III — Do Direito (CPC 99, §2º; CF art. 5º, LXXIV)",
        "IV — Dos Pedidos (revogação da gratuidade, recolhimento das custas, multa por litigância de má-fé se cabível)",
      ],
      baseLegal:
        "CPC arts. 98 a 102. STJ — AgInt no AREsp 1.534.541/SP (presunção relativa).",
      observacoes:
        "A presunção de hipossuficiência da pessoa natural é relativa (CPC 99, §3º). O ônus da impugnação é do impugnante: trazer prova ou indício consistente.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "incidente-desconsideracao-pj",
    label: "Incidente de Desconsideração da Personalidade Jurídica",
    category: "Cível",
    description:
      "Para alcançar bens dos sócios/administradores quando há abuso da personalidade (desvio de finalidade ou confusão patrimonial).",
    fields: [
      F.foro("Juízo da causa principal"),
      F.numeroProcesso(),
      {
        id: "requerente",
        label: "Requerente",
        type: "textarea",
        placeholder: "Credor/Exequente que requer a desconsideração.",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "pessoaJuridica",
        label: "Pessoa jurídica devedora",
        type: "text",
        placeholder: "Razão social e CNPJ.",
        required: true,
        span: 2,
      },
      {
        id: "sociosAlcancados",
        label: "Sócios / administradores a alcançar",
        type: "textarea",
        placeholder: "Nome, CPF e qualificação dos sócios cuja inclusão se pretende.",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "modalidade",
        label: "Modalidade",
        type: "select",
        required: true,
        options: [
          { value: "direta", label: "Desconsideração direta (alcançar sócios)" },
          { value: "inversa", label: "Desconsideração inversa (alcançar a pessoa jurídica por dívida do sócio)" },
        ],
      },
      {
        id: "abuso",
        label: "Configuração do abuso (CC art. 50)",
        type: "textarea",
        placeholder:
          "Demonstre desvio de finalidade ou confusão patrimonial: pagamento de despesas pessoais, ausência de contabilidade, integração patrimonial.",
        required: true,
        rows: 4,
        span: 2,
      },
      F.fundamentos(3),
      F.pedidos(3),
    ],
    spec: {
      formato: "INCIDENTE DE DESCONSIDERAÇÃO DA PERSONALIDADE JURÍDICA",
      estrutura: [
        "Cabeçalho identificando o feito principal e a parte requerente",
        "I — Do cabimento (CPC 133 a 137; CC 50; CDC 28; CLT 2º, §2º)",
        "II — Da modalidade (direta ou inversa)",
        "III — Da demonstração do abuso (desvio de finalidade ou confusão patrimonial)",
        "IV — Da inutilidade do patrimônio social",
        "V — Dos Pedidos (citação dos sócios para defesa em 15 dias, instrução, procedência e responsabilização patrimonial)",
      ],
      baseLegal:
        "CC art. 50 (com redação da Lei 13.874/2019); CPC arts. 133 a 137; CDC art. 28; CLT art. 2º, §2º.",
      observacoes:
        "A Lei da Liberdade Econômica restringiu a teoria menor: exige-se demonstração concreta do abuso. Sempre permitir contraditório (CPC 135 — 15 dias).",
      fechamento: "Termos em que pede deferimento.",
    },
  },

  /* =================== RECURSOS =================== */
  {
    id: "apelacao",
    label: "Recurso de Apelação",
    category: "Recursos",
    description:
      "Recurso ordinário contra sentença, com razões dirigidas ao Tribunal.",
    fields: [
      F.foro("Juízo de origem (para encaminhar ao Tribunal)"),
      F.numeroProcesso(),
      F.partes(),
      {
        id: "sentencaRecorrida",
        label: "Sentença recorrida",
        type: "textarea",
        placeholder:
          "Identifique a sentença (data, juízo, dispositivo) e seus principais fundamentos.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "pontosIrresignacao",
        label: "Pontos de irresignação",
        type: "textarea",
        placeholder:
          "Quais capítulos da sentença estão sendo atacados? Por quê?",
        required: true,
        rows: 5,
        span: 2,
      },
      F.fundamentos(4),
      F.pedidos(3),
    ],
    spec: {
      formato: "RAZÕES DE APELAÇÃO",
      estrutura: [
        "Petição de interposição (endereçada ao juízo de origem)",
        "Razões recursais (endereçadas ao Tribunal):",
        "  • Síntese da demanda",
        "  • Tempestividade",
        "  • Da sentença recorrida",
        "  • Dos fundamentos da reforma (capítulo a capítulo)",
        "  • Do prequestionamento (se já visando STJ/STF)",
        "  • Dos pedidos (provimento, reforma, custas, honorários)",
      ],
      baseLegal:
        "CPC arts. 1.009 a 1.014; preparo recursal (art. 1.007).",
      observacoes:
        "Atacar capítulo por capítulo da sentença. Indicar prequestionamento quando houver violação de norma federal/constitucional.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "agravo-instrumento",
    label: "Agravo de Instrumento",
    category: "Recursos",
    description:
      "Recurso contra decisões interlocutórias do art. 1.015 do CPC.",
    fields: [
      F.foro("Tribunal competente"),
      F.numeroProcesso(),
      F.partes(),
      {
        id: "decisaoAgravada",
        label: "Decisão agravada",
        type: "textarea",
        placeholder: "Identifique a decisão interlocutória, sua data e teor.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "hipoteseCabimento",
        label: "Hipótese de cabimento (art. 1.015)",
        type: "text",
        placeholder: "Ex.: tutelas provisórias, mérito, exclusão de litisconsorte…",
        required: true,
        span: 2,
      },
      F.fundamentos(4),
      {
        id: "efeitoSuspensivo",
        label: "Pedido de efeito suspensivo / antecipação de tutela recursal",
        type: "textarea",
        placeholder:
          "Demonstre fumus boni iuris e periculum in mora para suspender os efeitos da decisão.",
        optional: true,
        rows: 3,
        span: 2,
      },
      F.pedidos(2),
    ],
    spec: {
      formato: "AGRAVO DE INSTRUMENTO",
      estrutura: [
        "Endereçamento ao Tribunal competente",
        "Qualificação das partes e identificação do feito",
        "Tempestividade",
        "Cabimento (art. 1.015 ou taxatividade mitigada — REsp 1.704.520/MT)",
        "Da decisão agravada",
        "Do mérito recursal",
        "Do efeito suspensivo / tutela recursal",
        "Dos pedidos (provimento, reforma da decisão)",
      ],
      baseLegal:
        "CPC arts. 1.015 a 1.020; STJ — taxatividade mitigada (REsp 1.704.520/MT).",
      observacoes:
        "Anexar peças obrigatórias (CPC 1.017). Fundamentar cabimento com rigor caso fora do rol expresso.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "agravo-interno",
    label: "Agravo Interno",
    category: "Recursos",
    description: "Recurso contra decisão monocrática de relator.",
    fields: [
      F.foro("Tribunal/Câmara julgadora"),
      F.numeroProcesso(),
      F.partes(),
      {
        id: "decisaoMonocratica",
        label: "Decisão monocrática agravada",
        type: "textarea",
        placeholder: "Identifique a decisão do Relator e seus fundamentos.",
        required: true,
        rows: 3,
        span: 2,
      },
      F.fundamentos(4),
      F.pedidos(2),
    ],
    spec: {
      formato: "AGRAVO INTERNO",
      estrutura: [
        "Endereçamento ao órgão colegiado",
        "Identificação do recurso e da decisão monocrática",
        "Tempestividade",
        "Da impugnação aos fundamentos do decisum",
        "Dos pedidos (reconsideração ou submissão ao colegiado)",
      ],
      baseLegal:
        "CPC art. 1.021. Súmula 182/STJ — impugnação específica.",
      observacoes:
        "Atacar TODOS os fundamentos da decisão monocrática (Súmula 182 do STJ).",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "recurso-especial",
    label: "Recurso Especial — STJ",
    category: "Recursos",
    description:
      "Recurso ao STJ por violação de lei federal ou divergência jurisprudencial.",
    fields: [
      F.foro("Tribunal de origem (para juízo de admissibilidade)"),
      F.numeroProcesso(),
      F.partes(),
      {
        id: "acordaoRecorrido",
        label: "Acórdão recorrido",
        type: "textarea",
        placeholder:
          "Câmara, Relator, data e ementa do acórdão recorrido.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "alineaCabimento",
        label: "Alínea da CF/88 art. 105, III",
        type: "select",
        required: true,
        options: [
          { value: "a", label: "Alínea 'a' — contrariedade a tratado/lei federal" },
          { value: "b", label: "Alínea 'b' — validade de ato local contestado" },
          { value: "c", label: "Alínea 'c' — divergência jurisprudencial" },
        ],
      },
      {
        id: "dispositivosViolados",
        label: "Dispositivos federais violados",
        type: "textarea",
        placeholder:
          "Liste artigos de lei federal violados e indique trecho do acórdão que os contraria.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "prequestionamento",
        label: "Prequestionamento",
        type: "textarea",
        placeholder:
          "Demonstre que a tese foi debatida e enfrentada pelo acórdão recorrido (Súmulas 282 e 356/STF).",
        required: true,
        rows: 3,
        span: 2,
      },
      F.fundamentos(4),
      F.pedidos(2),
    ],
    spec: {
      formato: "RECURSO ESPECIAL",
      estrutura: [
        "Endereçamento ao Presidente/Vice do Tribunal de origem",
        "Tempestividade e regularidade do preparo",
        "Cabimento (CF/88 art. 105, III)",
        "Dos requisitos: prequestionamento, repercussão geral (não exigida no STJ) e impugnação",
        "Da violação aos dispositivos legais (capítulo a capítulo)",
        "Da divergência jurisprudencial (cotejo analítico, se alínea 'c')",
        "Dos pedidos",
      ],
      baseLegal:
        "CF art. 105, III; CPC arts. 1.029 a 1.041; Súmulas 7, 83, 211, 280, 282, 356, 7/STJ.",
      observacoes:
        "Atenção à Súmula 7/STJ (vedação ao reexame de prova). Cotejo analítico obrigatório na alínea 'c'.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "recurso-extraordinario",
    label: "Recurso Extraordinário — STF",
    category: "Recursos",
    description:
      "Recurso ao STF por violação à Constituição, com repercussão geral.",
    fields: [
      F.foro("Tribunal de origem"),
      F.numeroProcesso(),
      F.partes(),
      {
        id: "acordaoRecorrido",
        label: "Acórdão recorrido",
        type: "textarea",
        placeholder: "Câmara, Relator, data e ementa.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "dispositivoConstitucional",
        label: "Dispositivos constitucionais violados",
        type: "textarea",
        placeholder:
          "Liste artigos da CF/88 violados e como o acórdão os afronta.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "repercussaoGeral",
        label: "Demonstração da repercussão geral",
        type: "textarea",
        placeholder:
          "Argumente sobre a relevância jurídica, política, social ou econômica que ultrapassa o interesse das partes.",
        required: true,
        rows: 4,
        span: 2,
      },
      {
        id: "prequestionamento",
        label: "Prequestionamento",
        type: "textarea",
        placeholder:
          "Demonstre o debate prévio do tema constitucional no acórdão recorrido.",
        required: true,
        rows: 3,
        span: 2,
      },
      F.fundamentos(4),
      F.pedidos(2),
    ],
    spec: {
      formato: "RECURSO EXTRAORDINÁRIO",
      estrutura: [
        "Endereçamento ao Presidente/Vice do Tribunal de origem",
        "Tempestividade e preparo",
        "Cabimento (CF art. 102, III)",
        "Da repercussão geral (preliminar formal e fundamentada)",
        "Do prequestionamento",
        "Da violação à Constituição (capítulo a capítulo)",
        "Dos pedidos",
      ],
      baseLegal:
        "CF art. 102, III; CPC arts. 1.029 a 1.041; art. 1.035 (repercussão geral); Súmulas 282 e 356/STF.",
      observacoes:
        "A preliminar de repercussão geral é REQUISITO de admissibilidade (art. 1.035, §2º).",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "agravo-recurso-especial",
    label: "Agravo em Recurso Especial",
    category: "Recursos",
    description:
      "Recurso contra decisão de inadmissão do REsp pelo Tribunal de origem.",
    fields: [
      F.foro("STJ"),
      F.numeroProcesso(),
      F.partes(),
      {
        id: "decisaoInadmissao",
        label: "Decisão de inadmissão",
        type: "textarea",
        placeholder:
          "Identifique a decisão que negou seguimento ao REsp e seus fundamentos.",
        required: true,
        rows: 3,
        span: 2,
      },
      F.fundamentos(4),
      F.pedidos(2),
    ],
    spec: {
      formato: "AGRAVO EM RECURSO ESPECIAL",
      estrutura: [
        "Endereçamento ao STJ",
        "Tempestividade",
        "Da admissibilidade do REsp original",
        "Da impugnação aos fundamentos da decisão de inadmissão",
        "Dos pedidos (conhecimento e provimento do agravo + provimento do REsp)",
      ],
      baseLegal: "CPC art. 1.042.",
      observacoes:
        "Impugnar especificamente cada fundamento da decisão de inadmissão (Súmula 182/STJ).",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "embargos-declaracao",
    label: "Embargos de Declaração",
    category: "Recursos",
    description:
      "Recurso para sanar omissão, contradição, obscuridade ou erro material.",
    fields: [
      F.foro("Juízo/Tribunal prolator da decisão"),
      F.numeroProcesso(),
      F.partes(),
      {
        id: "vicio",
        label: "Vício a sanar",
        type: "select",
        required: true,
        options: [
          { value: "omissao", label: "Omissão (CPC 1.022, II)" },
          { value: "contradicao", label: "Contradição (CPC 1.022, I)" },
          { value: "obscuridade", label: "Obscuridade (CPC 1.022, I)" },
          { value: "erro-material", label: "Erro material (CPC 1.022, III)" },
        ],
      },
      {
        id: "trechoDecisao",
        label: "Trecho da decisão embargada",
        type: "textarea",
        placeholder:
          "Transcreva o trecho exato em que reside o vício.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "demonstracaoVicio",
        label: "Demonstração do vício",
        type: "textarea",
        placeholder:
          "Mostre por que o trecho transcrito é omisso/contraditório/obscuro/erro material.",
        required: true,
        rows: 4,
        span: 2,
      },
      {
        id: "prequestionamento",
        label: "Prequestionamento (se aplicável)",
        type: "textarea",
        placeholder:
          "Indique dispositivo de lei federal ou constitucional não enfrentado, para fins de prequestionamento.",
        optional: true,
        rows: 2,
        span: 2,
      },
      F.pedidos(2),
    ],
    spec: {
      formato: "EMBARGOS DE DECLARAÇÃO",
      estrutura: [
        "Endereçamento ao prolator",
        "Identificação do feito e da decisão embargada",
        "Tempestividade (5 dias úteis)",
        "Do vício (omissão / contradição / obscuridade / erro material)",
        "Demonstração específica do vício",
        "Do prequestionamento (quando cabível)",
        "Dos pedidos (saneamento do vício, com efeitos infringentes se for o caso)",
      ],
      baseLegal:
        "CPC arts. 1.022 a 1.026. Súmula 98/STJ — embargos com fim de prequestionamento não são protelatórios.",
      observacoes:
        "Não rediscutir o mérito; apontar especificamente o vício. Pedir efeitos infringentes só quando o saneamento implicar inversão do julgado.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "embargos-divergencia",
    label: "Embargos de Divergência",
    category: "Recursos",
    description:
      "Embargos para uniformizar jurisprudência interna do STJ ou STF.",
    fields: [
      F.foro("STJ ou STF"),
      F.numeroProcesso(),
      F.partes(),
      {
        id: "acordaoEmbargado",
        label: "Acórdão embargado",
        type: "textarea",
        placeholder:
          "Turma, Relator, data e ementa do acórdão embargado.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "acordaoParadigma",
        label: "Acórdão(s) paradigma",
        type: "textarea",
        placeholder:
          "Identifique acórdão(s) divergente(s) com cotejo analítico (mesma matéria, decisão diversa).",
        required: true,
        rows: 4,
        span: 2,
      },
      F.fundamentos(3),
      F.pedidos(2),
    ],
    spec: {
      formato: "EMBARGOS DE DIVERGÊNCIA",
      estrutura: [
        "Endereçamento ao Tribunal Superior",
        "Tempestividade",
        "Da divergência (cotejo analítico entre acórdãos)",
        "Do mérito da tese",
        "Dos pedidos (uniformização e prevalência da tese paradigma)",
      ],
      baseLegal: "CPC art. 1.043.",
      observacoes:
        "Cotejo analítico é requisito formal: mostrar identidade fática e divergência interpretativa.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "contrarrazoes-recursais",
    label: "Contrarrazões Recursais",
    category: "Recursos",
    description:
      "Resposta ao recurso da parte contrária (Apelação, Especial, Extraordinário, Revista, Agravos): defende o acórdão/sentença e refuta cada fundamento recursal.",
    fields: [
      {
        id: "tipoRecurso",
        label: "Recurso a ser respondido",
        type: "select",
        required: true,
        options: [
          { value: "apelacao", label: "Contrarrazões à Apelação" },
          { value: "agravo-instrumento", label: "Contrarrazões ao Agravo de Instrumento" },
          { value: "agravo-interno", label: "Contrarrazões ao Agravo Interno" },
          { value: "especial", label: "Contrarrazões ao Recurso Especial (STJ)" },
          { value: "extraordinario", label: "Contrarrazões ao Recurso Extraordinário (STF)" },
          { value: "revista", label: "Contrarrazões ao Recurso de Revista (TST)" },
          { value: "ordinario-trt", label: "Contrarrazões ao Recurso Ordinário (TRT)" },
          { value: "agravo-resp-re", label: "Contrarrazões ao Agravo em REsp / RE" },
          { value: "embargos-divergencia", label: "Contrarrazões aos Embargos de Divergência" },
        ],
      },
      F.foro("Juízo/Tribunal de origem (que recebe as contrarrazões)"),
      F.numeroProcesso(),
      F.partes(),
      {
        id: "decisaoFavoravel",
        label: "Decisão / acórdão favorável que se quer manter",
        type: "textarea",
        placeholder:
          "Identifique a decisão recorrida e seus fundamentos centrais (que devem ser preservados).",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "fundamentosRecorrente",
        label: "Argumentos do recorrente a refutar",
        type: "textarea",
        placeholder:
          "Liste os argumentos do recurso adverso para impugnar um a um.",
        required: true,
        rows: 5,
        span: 2,
      },
      {
        id: "preliminaresAdmissibilidade",
        label: "Preliminares de admissibilidade (se houver)",
        type: "textarea",
        placeholder:
          "Intempestividade, deserção, falta de prequestionamento, ausência de impugnaç������o específica (Súm. 182/STJ), reexame de prova (Súm. 7/STJ), etc.",
        optional: true,
        rows: 3,
        span: 2,
      },
      F.fundamentos(4),
      F.pedidos(2),
    ],
    spec: {
      formato: "CONTRARRAZÕES",
      estrutura: [
        "Endereçamento ao Tribunal/Órgão competente para o julgamento do recurso",
        "Síntese da demanda e do recurso interposto",
        "I — Das preliminares (não conhecimento: tempestividade, preparo, impugnação específica, prequestionamento, Súmulas 7/STJ, 211/STJ, 282 e 356/STF)",
        "II — Do mérito recursal (refutação capítulo por capítulo dos argumentos do recorrente)",
        "III — Da manutenção do acórdão/sentença (com a fundamentação que se quer preservar)",
        "IV — Dos Pedidos (não conhecimento ou desprovimento; manutenção da decisão recorrida; honorários recursais)",
      ],
      baseLegal:
        "CPC arts. 1.010, §1º (apelação); 1.021, §2º (agravo interno); 1.030, §1º (REsp/RE); CLT art. 900 e ss. (recurso de revista). Súmulas 7, 83, 182, 211/STJ; 282, 283, 356/STF.",
      observacoes:
        "Em REsp/RE, atacar com força o prequestionamento e o reexame de prova. Em Apelação, separar não conhecimento (preliminares) e desprovimento (mérito). Pedir honorários recursais (CPC 85, §11).",
      fechamento: "Termos em que pede deferimento.",
    },
  },

  /* =================== TRABALHISTA =================== */
  {
    id: "reclamacao-trabalhista",
    label: "Reclamação Trabalhista",
    category: "Trabalhista",
    description:
      "Petição inicial trabalhista com pedidos típicos do contrato de trabalho.",
    fields: [
      F.foro("Vara do Trabalho competente"),
      F.qualificacaoAutor(),
      F.qualificacaoReu("Qualificação da Reclamada"),
      {
        id: "contratoTrabalho",
        label: "Dados do contrato de trabalho",
        type: "textarea",
        placeholder:
          "Função, salário, jornada, data de admissão, data de saída, modalidade de rescisão.",
        required: true,
        rows: 3,
        span: 2,
      },
      F.fatos(5),
      {
        id: "pedidosVerbas",
        label: "Verbas pleiteadas",
        type: "textarea",
        placeholder:
          "Ex.: horas extras, adicional noturno, FGTS, multa do art. 477, danos morais, vínculo.",
        required: true,
        rows: 4,
        span: 2,
      },
      F.fundamentos(3),
      F.valorCausa(),
    ],
    spec: {
      formato: "RECLAMAÇÃO TRABALHISTA",
      estrutura: [
        "Endereçamento à Vara do Trabalho",
        "Qualificação completa de Reclamante e Reclamada",
        "Do contrato de trabalho",
        "I — Dos Fatos",
        "II — Do Direito",
        "III — Dos Pedidos (com valores líquidos por verba — IN 41/2018 TST)",
        "IV — Do Valor da Causa",
        "Pedido de gratuidade de justiça (se aplicável)",
      ],
      baseLegal:
        "CLT arts. 840 (requisitos), 791-A (honorários), 840 §1º (pedidos certos e líquidos).",
      observacoes:
        "ATENÇÃO: Reforma Trabalhista exige pedidos LÍQUIDOS, com valores. Listar verba por verba.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "contestacao-trabalhista",
    label: "Contestação Trabalhista",
    category: "Trabalhista",
    description:
      "Defesa da reclamada em audiência ou no prazo definido pelo juízo.",
    fields: [
      F.foro("Vara do Trabalho"),
      F.numeroProcesso(),
      F.partes(),
      {
        id: "preliminares",
        label: "Preliminares",
        type: "textarea",
        placeholder:
          "Inépcia (pedidos ilíquidos), prescrição, ilegitimidade, etc.",
        optional: true,
        rows: 3,
        span: 2,
      },
      {
        id: "impugnacaoVerbas",
        label: "Impugnação das verbas pleiteadas",
        type: "textarea",
        placeholder:
          "Para cada verba pedida, demonstre por que é indevida (jornada compensada, banco de horas, ausência de fato gerador, etc.).",
        required: true,
        rows: 5,
        span: 2,
      },
      F.fundamentos(3),
    ],
    spec: {
      formato: "CONTESTAÇÃO TRABALHISTA",
      estrutura: [
        "Endereçamento à Vara",
        "Identificação do feito e das partes",
        "I — Das Preliminares",
        "II — Da Prescrição (bienal ou quinquenal)",
        "III — Da Impugnação dos Pedidos (verba a verba)",
        "IV — Do Direito",
        "V — Dos Pedidos (improcedência, custas, honorários sucumbenciais)",
      ],
      baseLegal:
        "CLT arts. 847, 818 (ônus da prova); art. 791-A; CPC subsidiário.",
      observacoes:
        "Eventualidade absoluta. Impugnar todas as verbas. Atentar à prescrição quinquenal e bienal.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "recurso-ordinario-trt",
    label: "Recurso Ordinário — TRT",
    category: "Trabalhista",
    description:
      "Recurso contra sentença da Vara do Trabalho, ao Tribunal Regional.",
    fields: [
      F.foro("Vara de origem (encaminhar ao TRT)"),
      F.numeroProcesso(),
      F.partes(),
      {
        id: "sentencaRecorrida",
        label: "Sentença recorrida",
        type: "textarea",
        placeholder: "Vara, Juiz, data e dispositivo.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "pontosIrresignacao",
        label: "Pontos de irresignação",
        type: "textarea",
        placeholder: "Quais capítulos da sentença atacar?",
        required: true,
        rows: 5,
        span: 2,
      },
      F.fundamentos(4),
      F.pedidos(2),
    ],
    spec: {
      formato: "RAZÕES DE RECURSO ORDINÁRIO",
      estrutura: [
        "Petição de interposição (à Vara)",
        "Razões recursais ao TRT:",
        "  • Síntese do feito",
        "  • Tempestividade e preparo (depósito recursal)",
        "  • Da sentença recorrida",
        "  • Dos fundamentos da reforma",
        "  • Dos pedidos",
      ],
      baseLegal:
        "CLT arts. 893, II e 895; depósito recursal (CLT 899); IN 3/93 TST.",
      observacoes:
        "Verificar isenção do depósito (massa falida, ente público, beneficiário de gratuidade).",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "recurso-revista-tst",
    label: "Recurso de Revista — TST",
    category: "Trabalhista",
    description:
      "Recurso de revista ao TST com transcendência e pressupostos do art. 896.",
    fields: [
      F.foro("TRT de origem"),
      F.numeroProcesso(),
      F.partes(),
      {
        id: "acordaoTRT",
        label: "Acórdão do TRT",
        type: "textarea",
        placeholder: "Câmara, Relator, data, ementa.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "alineaCabimento",
        label: "Alínea da CLT 896",
        type: "select",
        required: true,
        options: [
          { value: "a", label: "Alínea 'a' — divergência jurisprudencial" },
          { value: "b", label: "Alínea 'b' — interpretação divergente de lei estadual ou norma coletiva" },
          { value: "c", label: "Alínea 'c' — violação à Constituição/lei federal" },
        ],
      },
      {
        id: "transcendencia",
        label: "Demonstração da transcendência (art. 896-A)",
        type: "textarea",
        placeholder:
          "Política, jurídica, social ou econômica — fundamentar em tópico próprio.",
        required: true,
        rows: 3,
        span: 2,
      },
      F.fundamentos(4),
      F.pedidos(2),
    ],
    spec: {
      formato: "RECURSO DE REVISTA",
      estrutura: [
        "Endereçamento ao TRT (juízo de admissibilidade)",
        "Razões ao TST:",
        "  • Tempestividade e preparo",
        "  • Da admissibilidade (alínea + transcendência)",
        "  • Do prequestionamento (Súmula 297/TST)",
        "  • Do mérito",
        "  • Dos pedidos",
      ],
      baseLegal:
        "CLT art. 896 e 896-A (transcendência); Súmulas 23, 296, 297, 337/TST.",
      observacoes:
        "A transcendência é REQUISITO autônomo de admissibilidade. Sem demonstrá-la, o recurso é inadmissível.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "agravo-peticao",
    label: "Agravo de Petição",
    category: "Trabalhista",
    description:
      "Recurso na fase de execução trabalhista, com matérias delimitadas.",
    fields: [
      F.foro("Vara da Execução"),
      F.numeroProcesso(),
      F.partes(),
      {
        id: "decisaoAgravada",
        label: "Decisão agravada",
        type: "textarea",
        placeholder: "Decisão de embargos à execução, impugnação ou outra.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "materiasDelimitadas",
        label: "Matérias delimitadas e valores impugnados",
        type: "textarea",
        placeholder:
          "Indique cada matéria e o valor correspondente (CLT 897, §1º).",
        required: true,
        rows: 3,
        span: 2,
      },
      F.fundamentos(4),
      F.pedidos(2),
    ],
    spec: {
      formato: "AGRAVO DE PETIÇÃO",
      estrutura: [
        "Endereçamento à Vara",
        "Tempestividade e preparo",
        "Da delimitação das matérias e valores impugnados",
        "Do mérito",
        "Dos pedidos",
      ],
      baseLegal: "CLT art. 897, 'a' e §1º.",
      observacoes:
        "Sem delimitação expressa de matérias e valores, o recurso não é conhecido.",
      fechamento: "Termos em que pede deferimento.",
    },
  },

  /* =================== PENAL =================== */
  {
    id: "resposta-acusacao",
    label: "Resposta à Acusação",
    category: "Penal",
    description:
      "Defesa preliminar do art. 396-A do CPP, anterior à audiência.",
    fields: [
      F.foro("Vara Criminal competente"),
      F.numeroProcesso(),
      {
        id: "acusado",
        label: "Acusado",
        type: "text",
        placeholder: "Qualificação completa do acusado.",
        required: true,
        span: 2,
      },
      {
        id: "imputacao",
        label: "Imputação (denúncia/queixa)",
        type: "textarea",
        placeholder:
          "Resumo da denúncia: tipos penais imputados, fatos atribuídos.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "tesesDefensivas",
        label: "Teses defensivas",
        type: "textarea",
        placeholder:
          "Inépcia, atipicidade, ausência de justa causa, excludentes, álibi, etc.",
        required: true,
        rows: 4,
        span: 2,
      },
      {
        id: "rolTestemunhas",
        label: "Rol de testemunhas (até 8)",
        type: "textarea",
        placeholder: "Nome, qualificação e endereço de cada testemunha.",
        optional: true,
        rows: 3,
        span: 2,
      },
      F.pedidos(3),
    ],
    spec: {
      formato: "RESPOSTA À ACUSAÇÃO",
      estrutura: [
        "Endereçamento ao Juízo Criminal",
        "Identificação do acusado e da imputação",
        "Tempestividade (10 dias)",
        "Das teses defensivas (preliminares e mérito)",
        "Da absolvição sumária (CPP 397)",
        "Do rol de testemunhas (máx. 8)",
        "Dos requerimentos (diligências, perícia, etc.)",
      ],
      baseLegal:
        "CPP art. 396-A (resposta à acusação) e art. 397 (absolvição sumária).",
      observacoes:
        "Princípio da eventualidade — todas as teses devem ser arguidas.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "alegacoes-finais-penal",
    label: "Alegações Finais — Penal",
    category: "Penal",
    description:
      "Memoriais ou alegações orais reduzidas a termo, antes da sentença.",
    fields: [
      F.foro("Vara Criminal"),
      F.numeroProcesso(),
      {
        id: "acusado",
        label: "Acusado",
        type: "text",
        required: true,
        span: 2,
      },
      {
        id: "provasProduzidas",
        label: "Provas produzidas em juízo",
        type: "textarea",
        placeholder:
          "Resumo das provas testemunhais, periciais e documentais produzidas na instrução.",
        required: true,
        rows: 4,
        span: 2,
      },
      {
        id: "tesesDefensivas",
        label: "Teses defensivas finais",
        type: "textarea",
        placeholder:
          "Negativa de autoria, atipicidade, dúvida razoável, desclassificação, etc.",
        required: true,
        rows: 4,
        span: 2,
      },
      F.pedidos(3),
    ],
    spec: {
      formato: "ALEGAÇÕES FINAIS",
      estrutura: [
        "Endereçamento",
        "Síntese da imputação e da instrução",
        "Da prova produzida (favorável à defesa)",
        "Das teses defensivas",
        "Subsidiariamente: dosimetria favorável (atenuantes, regime, substituição)",
        "Dos pedidos (absolvição prioritária)",
      ],
      baseLegal:
        "CPP art. 403; arts. 386 (hipóteses de absolvição) e 59 a 68 (dosimetria).",
      observacoes:
        "Sempre pedir absolvição como pedido principal e subsidiariamente trabalhar dosimetria.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "apelacao-penal",
    label: "Apelação Penal",
    category: "Penal",
    description: "Recurso contra sentença criminal.",
    fields: [
      F.foro("Tribunal de Justiça/TRF"),
      F.numeroProcesso(),
      {
        id: "acusado",
        label: "Acusado/Apelante",
        type: "text",
        required: true,
        span: 2,
      },
      {
        id: "sentencaRecorrida",
        label: "Sentença recorrida",
        type: "textarea",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "pontosIrresignacao",
        label: "Pontos de irresignação",
        type: "textarea",
        placeholder:
          "Materialidade, autoria, dosimetria, regime, substituição.",
        required: true,
        rows: 5,
        span: 2,
      },
      F.fundamentos(4),
      F.pedidos(2),
    ],
    spec: {
      formato: "RAZÕES DE APELAÇÃO CRIMINAL",
      estrutura: [
        "Petição de interposição",
        "Razões ao Tribunal:",
        "  • Síntese da acusação",
        "  • Da sentença",
        "  • Da fragilidade da prova / atipicidade / nulidades",
        "  • Da dosimetria (subsidiariamente)",
        "  • Dos pedidos (absolvição → desclassificação → redução de pena → regime mais brando)",
      ],
      baseLegal:
        "CPP arts. 593 a 603. CF — princípios da presunção de inocência, individualização e proporcionalidade da pena.",
      observacoes:
        "Trabalhar do mais radical (absolvição) ao mais conservador (dosimetria).",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "recurso-sentido-estrito",
    label: "Recurso em Sentido Estrito",
    category: "Penal",
    description:
      "Recurso contra decisões taxativas do art. 581 do CPP (rejeição de denúncia, etc.).",
    fields: [
      F.foro("Vara de origem"),
      F.numeroProcesso(),
      {
        id: "decisaoRecorrida",
        label: "Decisão recorrida",
        type: "textarea",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "incisoCabimento",
        label: "Inciso do art. 581 do CPP",
        type: "text",
        placeholder: "Ex.: I — não recebimento da denúncia",
        required: true,
        span: 2,
      },
      F.fundamentos(4),
      F.pedidos(2),
    ],
    spec: {
      formato: "RAZÕES DE RECURSO EM SENTIDO ESTRITO",
      estrutura: [
        "Petição de interposição",
        "Razões ao Tribunal:",
        "  • Cabimento (rol do art. 581)",
        "  • Tempestividade",
        "  • Do mérito",
        "  • Dos pedidos",
      ],
      baseLegal: "CPP arts. 581 a 592.",
      observacoes:
        "O rol é taxativo — fundamentar enquadramento exato no inciso correspondente.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "habeas-corpus",
    label: "Habeas Corpus",
    category: "Penal",
    description:
      "Writ contra constrangimento ilegal à liberdade de locomoção.",
    fields: [
      F.foro("Tribunal/Vara competente em razão da autoridade coatora"),
      {
        id: "paciente",
        label: "Paciente",
        type: "textarea",
        placeholder: "Qualificação completa do paciente.",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "impetrante",
        label: "Impetrante",
        type: "text",
        placeholder: "Advogado(a) ou qualquer pessoa.",
        required: true,
        span: 2,
      },
      {
        id: "autoridadeCoatora",
        label: "Autoridade coatora",
        type: "text",
        placeholder: "Ex.: MM. Juiz de Direito da 2ª Vara Criminal.",
        required: true,
        span: 2,
      },
      {
        id: "atoCoator",
        label: "Ato coator",
        type: "textarea",
        placeholder:
          "Decreto de prisão preventiva, sentença condenatória, indeferimento de liberdade, etc.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "constrangimentoIlegal",
        label: "Demonstração do constrangimento ilegal",
        type: "textarea",
        placeholder:
          "Por que a prisão/decisão é ilegal? (ausência de fundamentação, excesso de prazo, atipicidade, falta dos requisitos do art. 312 CPP, etc.)",
        required: true,
        rows: 5,
        span: 2,
      },
      {
        id: "pedidoLiminar",
        label: "Pedido liminar",
        type: "textarea",
        placeholder:
          "Demonstre fumus boni iuris e periculum libertatis para liminar (relaxamento, soltura, suspensão).",
        optional: true,
        rows: 3,
        span: 2,
      },
      F.pedidos(2),
    ],
    spec: {
      formato: "HABEAS CORPUS",
      estrutura: [
        "Endereçamento ao Tribunal/juízo competente",
        "Identificação do paciente, impetrante e autoridade coatora",
        "Dos Fatos (ato coator)",
        "Do Direito (constrangimento ilegal — incisos do art. 648 CPP)",
        "Da Liminar (quando cabível)",
        "Dos Pedidos (concessão da ordem para soltura/relaxamento/trancamento da ação)",
      ],
      baseLegal:
        "CF art. 5º, LXVIII; CPP arts. 647 a 667; jurisprudência STJ/STF sobre fundamentação concreta da preventiva.",
      observacoes:
        "HC não admite dilação probatória. Fato deve ser comprovado de plano. Indicar precedentes específicos sobre o tema (STF — preventiva sem fundamentação concreta é nula).",
      fechamento:
        "Termos em que, requerendo a notificação da autoridade coatora e a oitiva do Ministério Público, pede deferimento.",
    },
  },
  {
    id: "revisao-criminal",
    label: "Revisão Criminal",
    category: "Penal",
    description:
      "Ação para desconstituir sentença penal condenatória transitada em julgado.",
    fields: [
      F.foro("Tribunal competente"),
      F.numeroProcesso(),
      {
        id: "sentencaRevisanda",
        label: "Sentença revisanda",
        type: "textarea",
        placeholder:
          "Identifique a sentença condenatória, seu trânsito em julgado e a pena aplicada.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "hipoteseRevisao",
        label: "Hipótese do art. 621 CPP",
        type: "select",
        required: true,
        options: [
          { value: "I", label: "I — Sentença contrária ao texto da lei ou à evidência dos autos" },
          { value: "II", label: "II — Sentença fundada em prova falsa" },
          { value: "III", label: "III — Provas novas de inocência" },
        ],
      },
      F.fundamentos(4),
      F.pedidos(3),
    ],
    spec: {
      formato: "REVISÃO CRIMINAL",
      estrutura: [
        "Endereçamento ao Tribunal",
        "Qualificação do requerente",
        "Sentença revisanda e trânsito em julgado",
        "Da hipótese do art. 621 invocada",
        "Do mérito (com novas provas, se for o caso)",
        "Dos pedidos (juízo rescindente + rescisório, com indenização — art. 630)",
      ],
      baseLegal: "CPP arts. 621 a 631.",
      observacoes:
        "Sem prazo para ajuizar (favor rei). Cabe a quem foi condenado, mesmo após cumprida a pena.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "queixa-crime",
    label: "Queixa-Crime",
    category: "Penal",
    description:
      "Inicial penal privada para crimes de ação penal exclusivamente privada (calúnia, difamação, injúria, dano qualificado, etc.).",
    fields: [
      F.foro("Juízo Criminal competente"),
      {
        id: "querelante",
        label: "Querelante (vítima)",
        type: "textarea",
        placeholder: "Nome, qualificação, endereço.",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "querelado",
        label: "Querelado (autor do fato)",
        type: "textarea",
        placeholder: "Nome, qualificação e endereço; se desconhecido, indicar elementos identificadores.",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "fatoCriminoso",
        label: "Narrativa do fato criminoso",
        type: "textarea",
        placeholder:
          "Descrever data, local, modo, circunstâncias e o conteúdo da ofensa (se contra a honra, transcrever literalmente).",
        required: true,
        rows: 5,
        span: 2,
      },
      {
        id: "tipoPenal",
        label: "Tipo penal imputado",
        type: "text",
        placeholder: "Ex.: art. 138 CP (calúnia); art. 139 CP (difamação).",
        required: true,
        span: 2,
      },
      {
        id: "decadenciaPrazo",
        label: "Tempestividade (prazo decadencial de 6 meses)",
        type: "text",
        placeholder: "Indique a data em que o querelante tomou conhecimento da autoria.",
        required: true,
        span: 2,
      },
      F.fundamentos(2),
      F.pedidos(2),
      F.provas(),
    ],
    spec: {
      formato: "QUEIXA-CRIME",
      estrutura: [
        "Endereçamento ao juízo criminal competente",
        "Qualificação do querelante e do querelado",
        "I — Da legitimidade ativa (vítima ou representante legal)",
        "II — Da tempestividade (prazo decadencial de 6 meses do conhecimento da autoria — CP 103)",
        "III �� Da narrativa do fato (com todas as circunstâncias e a literalidade da ofensa)",
        "IV — Da capitulação penal (tipo, qualificadoras, agravantes)",
        "V — Do rol de testemunhas (até 8 — CPP 401)",
        "VI — Dos Pedidos (recebimento, citação, instrução e condenação)",
      ],
      baseLegal:
        "CPP arts. 30, 41, 44, 100 e ss.; CP arts. 100 a 106 (decadência) e 138 a 145 (crimes contra a honra).",
      observacoes:
        "Procuração com poderes especiais (CPP 44). Princípio da indivisibilidade (CPP 49) — todos os autores devem ser denunciados. Em crimes contra a honra, transcrever a frase ofensiva ipsis litteris.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "relaxamento-prisao-flagrante",
    label: "Relaxamento de Prisão em Flagrante",
    category: "Penal",
    description:
      "Pedido de soltura por ilegalidade do flagrante (vícios formais, falta de hipótese ou desproporcionalidade).",
    fields: [
      F.foro("Juízo da audiência de custódia / processo"),
      {
        id: "preso",
        label: "Preso",
        type: "textarea",
        placeholder: "Nome, qualificação e local em que se encontra preso.",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "autoFlagrante",
        label: "Auto de Prisão em Flagrante",
        type: "textarea",
        placeholder:
          "Data, autoridade lavradora, capitulação atribuída e número do auto.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "ilegalidade",
        label: "Ilegalidade(s) do flagrante",
        type: "textarea",
        placeholder:
          "Vícios: ausência de situação flagrancial, falta de comunicação à família/defensor, ausência de exame de corpo de delito, prisão sem o nota culpa, etc.",
        required: true,
        rows: 4,
        span: 2,
      },
      F.fundamentos(3),
      F.pedidos(2),
    ],
    spec: {
      formato: "PEDIDO DE RELAXAMENTO DE PRISÃO EM FLAGRANTE",
      estrutura: [
        "Endereçamento ao juízo competente",
        "Qualificação do preso e da defesa",
        "Síntese do auto de prisão em flagrante",
        "I — Da ilegalidade da prisão (vícios formais ou ausência de hipótese flagrancial)",
        "II — Do Direito (CF 5º, LXV; CPP 310, I)",
        "III — Dos Pedidos (relaxamento imediato, expedição de alvará de soltura, custas pelo Estado)",
      ],
      baseLegal:
        "CF art. 5º, LXI, LXII, LXIII e LXV; CPP arts. 302, 304, 306 e 310, I.",
      observacoes:
        "Distinguir relaxamento (ilegalidade — CF 5º, LXV) de revogação (cessação dos requisitos — CPP 316). Apontar o vício específico com data e folhas.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "liberdade-provisoria",
    label: "Liberdade Provisória / Revogação de Prisão Preventiva",
    category: "Penal",
    description:
      "Pedido de liberdade pelo cessar dos pressupostos da preventiva ou inexistência das hipóteses do art. 312 CPP.",
    fields: [
      F.foro("Juízo do processo"),
      F.numeroProcesso(),
      {
        id: "preso",
        label: "Preso / Acusado",
        type: "textarea",
        placeholder: "Nome, qualificação e local da prisão.",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "decretacao",
        label: "Decisão de prisão / preventiva",
        type: "textarea",
        placeholder: "Data, juízo, fundamentos invocados pelo magistrado.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "ausenciaPressupostos",
        label: "Demonstração da ausência ou cessação dos requisitos",
        type: "textarea",
        placeholder:
          "Refutar fumus comissi delicti e periculum libertatis: primariedade, residência fixa, vínculo laboral, ausência de risco à instrução ou à ordem pública.",
        required: true,
        rows: 4,
        span: 2,
      },
      {
        id: "cautelaresAlternativas",
        label: "Medidas cautelares alternativas (CPP 319) propostas",
        type: "textarea",
        placeholder:
          "Comparecimento periódico, monitoração eletrônica, recolhimento noturno, proibição de contato, fiança, etc.",
        optional: true,
        rows: 3,
        span: 2,
      },
      F.fundamentos(3),
      F.pedidos(2),
    ],
    spec: {
      formato: "PEDIDO DE LIBERDADE PROVISÓRIA / REVOGAÇÃO DA PRISÃO PREVENTIVA",
      estrutura: [
        "Endereçamento",
        "Qualificação do preso/acusado",
        "Síntese do feito e da decisão de prisão",
        "I — Da inexistência ou cessação dos requisitos (art. 312 CPP)",
        "II — Das condições pessoais favoráveis (primariedade, vínculos, residência)",
        "III — Da preferência pelas cautelares alternativas (CPP 319, princípio da proporcionalidade)",
        "IV — Dos Pedidos (revogação ou liberdade provisória; subsidiariamente, aplicação de cautelares menos gravosas)",
      ],
      baseLegal:
        "CPP arts. 282, 312, 313, 316, 319 e 321. CF art. 5º, LXVI. Súmula Vinculante 56/STF.",
      observacoes:
        "A prisão é EXCEÇÃO. Atacar a fundamentação concreta da preventiva (Súm. 11/STJ — não bastam termos abstratos). Sempre oferecer pacote de cautelares alternativas para facilitar o acolhimento.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "revogacao-medida-cautelar",
    label: "Revogação de Medida Cautelar Diversa da Prisão",
    category: "Penal",
    description:
      "Pedido de revogação ou substituição de cautelares do art. 319 CPP por desnecessidade ou desproporcionalidade.",
    fields: [
      F.foro("Juízo do processo"),
      F.numeroProcesso(),
      {
        id: "acusado",
        label: "Acusado",
        type: "textarea",
        placeholder: "Nome, qualificação.",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "cautelarImposta",
        label: "Cautelar imposta",
        type: "textarea",
        placeholder:
          "Quais medidas foram impostas (art. 319): comparecimento, recolhimento noturno, monitoração, proibição de contato, fiança, etc.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "fatoNovo",
        label: "Fato novo / cessação dos motivos",
        type: "textarea",
        placeholder:
          "Demonstre o fato novo ou a alteração das circunstâncias que justifica a revogação/substituição.",
        required: true,
        rows: 4,
        span: 2,
      },
      F.fundamentos(2),
      F.pedidos(2),
    ],
    spec: {
      formato: "PEDIDO DE REVOGAÇÃO / SUBSTITUIÇÃO DE MEDIDA CAUTELAR",
      estrutura: [
        "Endereçamento",
        "Qualificação do acusado",
        "Síntese do feito e da cautelar vigente",
        "I — Da cessação dos motivos (CPP 282, §5º)",
        "II — Da desproporcionalidade ou desnecessidade",
        "III — Dos Pedidos (revogação ou substituição por medida menos gravosa)",
      ],
      baseLegal: "CPP arts. 282, §§4º e 5º; 319; 321.",
      observacoes:
        "A cautelar é dinâmica: se o motivo cessou, deve ser revogada (CPP 282, §5º). Pedido alternativo de substituição amplia chance de êxito.",
      fechamento: "Termos em que pede deferimento.",
    },
  },

  /* =================== TRIBUTÁRIO =================== */
  {
    id: "mandado-seguranca-tributario",
    label: "Mandado de Segurança Tributário",
    category: "Tributário",
    description:
      "MS preventivo ou repressivo contra exigência tributária ilegal.",
    fields: [
      F.foro("Vara da Fazenda Pública / Federal"),
      {
        id: "impetrante",
        label: "Impetrante",
        type: "textarea",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "autoridadeCoatora",
        label: "Autoridade coatora (Delegado da Receita / Auditor)",
        type: "text",
        required: true,
        span: 2,
      },
      {
        id: "tributoExigido",
        label: "Tributo / cobrança atacada",
        type: "textarea",
        placeholder: "Ex.: ICMS-DIFAL, PIS/COFINS sobre ICMS, IPTU progressivo.",
        required: true,
        rows: 3,
        span: 2,
      },
      F.fundamentos(4),
      {
        id: "pedidoLiminar",
        label: "Pedido liminar",
        type: "textarea",
        placeholder:
          "Suspensão da exigibilidade (CTN 151, IV) — demonstrar fumus + periculum.",
        required: true,
        rows: 3,
        span: 2,
      },
      F.pedidos(2),
    ],
    spec: {
      formato: "MANDADO DE SEGURANÇA",
      estrutura: [
        "Endereçamento à Vara competente",
        "Qualificação e autoridade coatora",
        "Dos Fatos",
        "Do Direito (com tese tributária central)",
        "Da Liminar (suspensão da exigibilidade — CTN 151, IV)",
        "Dos Pedidos",
      ],
      baseLegal:
        "Lei 12.016/2009; CTN art. 151, IV; CF art. 5º, LXIX; precedentes STF (ex.: Tema 69 — exclusão do ICMS da base do PIS/COFINS).",
      observacoes:
        "Identificar tese de mérito consolidada quando existir (STF/STJ em repetitivo) para fortalecer o fumus.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "acao-anulatoria-tributaria",
    label: "Ação Anulatória de Débito Fiscal",
    category: "Tributário",
    description:
      "Ação ordinária para anular lançamento ou auto de infração.",
    fields: [
      F.foro("Vara da Fazenda Pública competente"),
      F.qualificacaoAutor(),
      F.qualificacaoReu("Qualificação da Fazenda Pública"),
      {
        id: "autoInfracao",
        label: "Auto de infração / lançamento atacado",
        type: "textarea",
        placeholder: "Nº, data, tributo, valor.",
        required: true,
        rows: 3,
        span: 2,
      },
      F.fatos(5),
      F.fundamentos(4),
      F.pedidos(3),
      F.valorCausa(),
    ],
    spec: {
      formato: "AÇÃO ANULATÓRIA DE DÉBITO FISCAL",
      estrutura: [
        "Endereçamento ao juízo da Fazenda",
        "Qualificações",
        "I — Dos Fatos (lançamento, defesa administrativa, esgotamento)",
        "II — Do Direito",
        "III — Da Tutela de Urgência (suspensão da exigibilidade)",
        "IV — Dos Pedidos (anulação total ou parcial)",
        "V — Do Valor da Causa",
      ],
      baseLegal:
        "CTN arts. 138, 142 a 150; CPC arts. 300 e 919, §1º; LEF (Lei 6.830/80).",
      observacoes:
        "Garantia do juízo via depósito/seguro/fiança bancária para suspender exigibilidade (CTN 151, II).",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "embargos-execucao-fiscal",
    label: "Embargos à Execução Fiscal",
    category: "Tributário",
    description: "Defesa do executado na LEF, após garantia do juízo.",
    fields: [
      F.foro("Vara das Execuções Fiscais"),
      F.numeroProcesso(),
      F.partes(),
      {
        id: "garantiaJuizo",
        label: "Garantia do juízo",
        type: "text",
        placeholder: "Penhora, depósito, fiança bancária, seguro garantia.",
        required: true,
        span: 2,
      },
      {
        id: "materiasDefesa",
        label: "Matérias de defesa",
        type: "textarea",
        placeholder:
          "Nulidade do título, prescrição, decadência, ilegitimidade, excesso de execução, pagamento, etc.",
        required: true,
        rows: 5,
        span: 2,
      },
      F.fundamentos(3),
      F.pedidos(3),
    ],
    spec: {
      formato: "EMBARGOS À EXECUÇÃO FISCAL",
      estrutura: [
        "Endereçamento à Vara das Execuções Fiscais",
        "Identificação do feito e da garantia",
        "Tempestividade (30 dias da garantia)",
        "Das matérias de defesa",
        "Dos pedidos (extinção/redução/efeito suspensivo)",
      ],
      baseLegal:
        "Lei 6.830/80, art. 16 (prazo, garantia) e art. 17 (matérias).",
      observacoes:
        "Sem garantia, em regra os embargos não são admitidos. Pleitear efeito suspensivo (LEF 16, §1º + STJ Tema 526).",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "excecao-pre-executividade",
    label: "Exceção de Pré-Executividade",
    category: "Tributário",
    description:
      "Defesa nas execuções fiscais sem necessidade de garantia, restrita a matérias de ordem pública.",
    fields: [
      F.foro("Vara das Execuções Fiscais"),
      F.numeroProcesso(),
      F.partes(),
      {
        id: "materiaOrdemPublica",
        label: "Matérias suscitadas (ordem pública)",
        type: "textarea",
        placeholder:
          "Prescrição, decadência, ilegitimidade passiva, nulidade da CDA, pagamento — desde que comprováveis de plano.",
        required: true,
        rows: 4,
        span: 2,
      },
      F.fundamentos(3),
      F.pedidos(2),
    ],
    spec: {
      formato: "EXCEÇÃO DE PRÉ-EXECUTIVIDADE",
      estrutura: [
        "Endereçamento à Vara",
        "Identificação do feito",
        "Da admissibilidade (Súmula 393/STJ — matéria de ordem pública e prova pré-constituída)",
        "Das matérias suscitadas",
        "Dos pedidos (extinção da execução)",
      ],
      baseLegal:
        "Súmula 393/STJ; doutrina de Pontes de Miranda; CPC art. 803.",
      observacoes:
        "Restrita a matérias de ordem pública comprováveis SEM dilação probatória. Caso contrário, exigirá embargos com garantia.",
      fechamento: "Termos em que pede deferimento.",
    },
  },

  /* =================== FAMÍLIA =================== */
  {
    id: "divorcio-consensual",
    label: "Divórcio Consensual",
    category: "Família",
    description:
      "Separação de comum acordo, com pacto sobre bens, filhos e alimentos.",
    fields: [
      F.foro("Vara de Família competente"),
      {
        id: "conjuges",
        label: "Qualificação dos cônjuges",
        type: "textarea",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "casamento",
        label: "Dados do casamento",
        type: "text",
        placeholder: "Data, regime de bens, cartório, livro/folha.",
        required: true,
        span: 2,
      },
      {
        id: "filhos",
        label: "Filhos (e regulamentação)",
        type: "textarea",
        placeholder:
          "Identifique os filhos menores; guarda, convivência, alimentos pactuados.",
        optional: true,
        rows: 3,
        span: 2,
      },
      {
        id: "partilhaBens",
        label: "Partilha de bens",
        type: "textarea",
        placeholder:
          "Liste o patrimônio e a forma como será partilhado (ou ‘sem bens a partilhar’).",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "uso Sobrenome",
        label: "Uso do sobrenome",
        type: "text",
        placeholder: "Manter ou retornar ao nome de solteiro(a).",
        optional: true,
        span: 2,
      },
    ],
    spec: {
      formato: "AÇÃO DE DIVÓRCIO CONSENSUAL",
      estrutura: [
        "Endereçamento à Vara de Família",
        "Qualificação dos cônjuges (ambos representados)",
        "Dos Fatos (casamento, separação fática, filhos, bens)",
        "Da Transação (cláusulas: guarda, convivência, alimentos, partilha, sobrenome)",
        "Do Direito (CF art. 226, §6º — divórcio direto)",
        "Dos Pedidos (homologação por sentença)",
      ],
      baseLegal:
        "CF art. 226, §6º; CC arts. 1.571 e ss.; CPC art. 731 (divórcio extrajudicial quando cabível).",
      observacoes:
        "Se não houver filhos menores ou incapazes e houver acordo, recomendar via extrajudicial. Aqui, judicial.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "divorcio-litigioso",
    label: "Divórcio Litigioso",
    category: "Família",
    description: "Divórcio sem acordo, com pretensões adversariais.",
    fields: [
      F.foro("Vara de Família"),
      F.qualificacaoAutor(),
      F.qualificacaoReu("Qualificação do Cônjuge Réu"),
      {
        id: "casamento",
        label: "Dados do casamento",
        type: "text",
        placeholder: "Data, regime de bens, cartório.",
        required: true,
        span: 2,
      },
      F.fatos(4),
      {
        id: "pedidosFamiliares",
        label: "Pedidos familiares",
        type: "textarea",
        placeholder:
          "Guarda, convivência, alimentos, partilha, sobrenome, etc.",
        required: true,
        rows: 4,
        span: 2,
      },
      F.fundamentos(3),
      F.valorCausa(),
    ],
    spec: {
      formato: "AÇÃO DE DIVÓRCIO LITIGIOSO",
      estrutura: [
        "Endereçamento",
        "Qualificações",
        "Dos Fatos (relacionamento, separaç��o fática, controvérsias)",
        "Do Direito",
        "Da Tutela de Urgência (alimentos provisórios, guarda provisória, afastamento)",
        "Dos Pedidos",
        "Do Valor da Causa",
      ],
      baseLegal:
        "CF art. 226, §6º (divórcio direto); CC arts. 1.694 e ss.; ECA arts. 21 e ss.; CPC art. 693.",
      observacoes:
        "Avaliar tutelas de urgência (alimentos, guarda, afastamento) e prevenir disputas patrimoniais.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "acao-alimentos",
    label: "Ação de Alimentos",
    category: "Família",
    description:
      "Pedido de pensão alimentícia com base no binômio necessidade-possibilidade.",
    fields: [
      F.foro("Vara de Família"),
      {
        id: "alimentando",
        label: "Alimentando (autor)",
        type: "textarea",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "alimentante",
        label: "Alimentante (réu)",
        type: "textarea",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "necessidade",
        label: "Necessidade do alimentando",
        type: "textarea",
        placeholder:
          "Despesas mensais detalhadas (escola, plano de saúde, alimentação, etc.).",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "possibilidade",
        label: "Possibilidade do alimentante",
        type: "textarea",
        placeholder:
          "Renda, ocupação, sinais de riqueza, gastos públicos, etc.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "valorPleiteado",
        label: "Valor pleiteado",
        type: "text",
        placeholder: "Ex.: 30% dos rendimentos líquidos.",
        required: true,
      },
      {
        id: "alimentosProvisorios",
        label: "Alimentos provisórios",
        type: "textarea",
        placeholder:
          "Justifique pedido liminar de alimentos provisórios (Lei 5.478/68 art. 4º).",
        optional: true,
        rows: 2,
        span: 2,
      },
    ],
    spec: {
      formato: "AÇÃO DE ALIMENTOS",
      estrutura: [
        "Endereçamento à Vara de Família",
        "Qualificações (alimentando e alimentante)",
        "I — Dos Fatos",
        "II — Do Direito (binômio necessidade × possibilidade)",
        "III — Dos Alimentos Provisórios (Lei 5.478/68)",
        "IV ����� Dos Pedidos (alimentos definitivos no valor pleiteado)",
        "V — Da Justiça Gratuita (se aplicável)",
      ],
      baseLegal:
        "CF art. 229; CC arts. 1.694 a 1.710; Lei 5.478/68 (alimentos provisórios).",
      observacoes:
        "Comprovar parentesco/vínculo. Demonstrar binômio com extrato de despesas e indícios de renda.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "revisional-alimentos",
    label: "Revisional de Alimentos",
    category: "Família",
    description:
      "Pedido de majoração ou redução da pensão por mudança fática.",
    fields: [
      F.foro("Vara de Família"),
      F.numeroProcesso(false),
      F.partes(),
      {
        id: "valorAtual",
        label: "Valor atual / origem",
        type: "text",
        placeholder: "Ex.: R$ 1.500,00 fixados em sentença de 2022.",
        required: true,
      },
      {
        id: "mudancaFatica",
        label: "Mudança fática (CC 1.699)",
        type: "textarea",
        placeholder:
          "O que mudou desde a fixação? Renda, despesas, idade, novas obrigações?",
        required: true,
        rows: 4,
        span: 2,
      },
      {
        id: "novoValor",
        label: "Novo valor pretendido",
        type: "text",
        placeholder: "Ex.: R$ 2.500,00 ou 30% dos rendimentos.",
        required: true,
      },
    ],
    spec: {
      formato: "AÇÃO REVISIONAL DE ALIMENTOS",
      estrutura: [
        "Endereçamento à Vara",
        "Qualificações",
        "Da fixação anterior",
        "Da mudança fática (CC 1.699)",
        "Dos pedidos (majoração/redução)",
      ],
      baseLegal: "CC art. 1.699; Lei 5.478/68.",
      observacoes:
        "Provar concretamente a mudança das condições. Sem alteração relevante, pedido improcede.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "inventario-arrolamento",
    label: "Inventário / Arrolamento",
    category: "Família",
    description:
      "Procedimento para sucessão e partilha do espólio, judicial ou extrajudicial.",
    fields: [
      F.foro("Vara de Sucessões"),
      {
        id: "autorHeranca",
        label: "Autor da herança (de cujus)",
        type: "textarea",
        placeholder:
          "Nome, CPF, data e local de óbito, certidão de óbito.",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "herdeiros",
        label: "Herdeiros e meeira",
        type: "textarea",
        placeholder:
          "Liste herdeiros, parentesco, qualificação e meeira(o), se houver.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "bens",
        label: "Bens a partilhar",
        type: "textarea",
        placeholder:
          "Imóveis, veículos, contas, investimentos. Indicar valores.",
        required: true,
        rows: 4,
        span: 2,
      },
      {
        id: "regimeBensFalecido",
        label: "Regime de bens (se casado)",
        type: "select",
        optional: true,
        options: [
          { value: "comunhao-parcial", label: "Comunhão parcial" },
          { value: "comunhao-universal", label: "Comunhão universal" },
          { value: "separacao-total", label: "Separação total" },
          { value: "participacao-final-aquestos", label: "Participação final nos aquestos" },
          { value: "nao-aplicavel", label: "Não aplicável" },
        ],
      },
      {
        id: "testamento",
        label: "Existência de testamento",
        type: "select",
        optional: true,
        options: [
          { value: "sim", label: "Sim" },
          { value: "nao", label: "Não" },
        ],
      },
    ],
    spec: {
      formato: "INVENTÁRIO E PARTILHA",
      estrutura: [
        "Endereçamento ao juízo de sucessões",
        "Qualificação do autor da herança e herdeiros",
        "Indicação do inventariante",
        "Das primeiras declarações (bens, dívidas)",
        "Da partilha pretendida",
        "Dos pedidos (nomeação de inventariante, abertura, expedição de formais)",
      ],
      baseLegal:
        "CPC arts. 610 a 673; CC arts. 1.784 e ss.; Lei 11.441/2007 (extrajudicial).",
      observacoes:
        "Se todos capazes, em consenso e sem testamento — recomendar via extrajudicial. Verificar ITCMD.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "uniao-estavel-reconhecimento",
    label: "Reconhecimento de União Estável",
    category: "Família",
    description:
      "Ação para reconhecer ou dissolver união estável e seus efeitos.",
    fields: [
      F.foro("Vara de Família"),
      F.partes(),
      {
        id: "periodoUniao",
        label: "Período de convivência",
        type: "text",
        placeholder: "Ex.: de 01/2018 até 06/2024.",
        required: true,
        span: 2,
      },
      {
        id: "elementosUniao",
        label: "Elementos da união (CC 1.723)",
        type: "textarea",
        placeholder:
          "Convivência pública, contínua e duradoura com objetivo de constituir família.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "patrimonioConjunto",
        label: "Patrimônio adquirido na constância",
        type: "textarea",
        placeholder: "Listar bens e valores adquiridos durante a união.",
        optional: true,
        rows: 3,
        span: 2,
      },
      F.pedidos(3),
    ],
    spec: {
      formato: "AÇÃO DE RECONHECIMENTO E DISSOLUÇÃO DE UNIÃO ESTÁVEL",
      estrutura: [
        "Endereçamento",
        "Qualificações",
        "Dos Fatos (período, elementos, eventual rompimento)",
        "Do Direito",
        "Dos Pedidos (reconhecimento, dissolução, partilha, alimentos se for o caso)",
      ],
      baseLegal:
        "CC arts. 1.723 a 1.727; CF art. 226, §3º; STF — RE 646.721 e ADIs 4277/132 (homoafetiva).",
      observacoes:
        "Para entidades homoafetivas, base é a equiparação reconhecida pelo STF.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "alvara-judicial-familia",
    label: "Alvará Judicial",
    category: "Família",
    description:
      "Pedido de autorização judicial para levantamento de pequenos valores, alienação de bem de incapaz ou prática de ato sem necessidade de inventário.",
    fields: [
      F.foro("Vara de Família e Sucessões / Órfãos"),
      {
        id: "requerente",
        label: "Requerente",
        type: "textarea",
        placeholder: "Nome, qualificação e relação com o titular dos valores ou bem.",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "objetoAlvara",
        label: "Objeto do alvará",
        type: "select",
        required: true,
        options: [
          { value: "valores", label: "Levantamento de valores deixados pelo falecido (Lei 6.858/80)" },
          { value: "venda-incapaz", label: "Alienação de bem de incapaz / espólio" },
          { value: "ato-incapaz", label: "Prática de ato em nome de incapaz" },
          { value: "outros", label: "Outros (especificar)" },
        ],
      },
      {
        id: "descricaoObjeto",
        label: "Descrição do valor / bem",
        type: "textarea",
        placeholder:
          "Indique o banco/instituição, conta, saldo, FGTS, PIS, ou descreva o bem com valor de avaliação.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "interessados",
        label: "Demais interessados / herdeiros",
        type: "textarea",
        placeholder:
          "Listar e qualificar todos os interessados, esclarecendo concordância ou eventual incapaz.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "necessidade",
        label: "Necessidade da medida",
        type: "textarea",
        placeholder:
          "Demonstre por que o alvará é necessário (utilidade, urgência, ausência de inventário, interesse do incapaz).",
        required: true,
        rows: 3,
        span: 2,
      },
      F.pedidos(2),
    ],
    spec: {
      formato: "PEDIDO DE ALVARÁ JUDICIAL",
      estrutura: [
        "Endereçamento à Vara competente",
        "Qualificação do requerente e dos demais interessados",
        "I — Do objeto do alvará (valores, bem, ato)",
        "II — Da hipótese legal (Lei 6.858/80, CC 1.691, CC 1.748 — autorização para incapazes)",
        "III — Da necessidade / utilidade",
        "IV — Da concordância dos interessados (ou citação se houver litígio)",
        "V — Dos Pedidos (expedição do alvará, intervenção do MP quando houver incapaz)",
      ],
      baseLegal:
        "Lei 6.858/80 (valores devidos pelo empregador ou previdência); CC arts. 1.691 e 1.748 (autorização judicial para incapazes); CPC arts. 719 a 725 (jurisdição voluntária).",
      observacoes:
        "Procedimento de jurisdição voluntária. Em valores até 500 ORTN (Lei 6.858), dispensa inventário. Sempre que houver incapaz, intimar o MP.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "investigacao-paternidade",
    label: "Ação de Investigação de Paternidade",
    category: "Família",
    description:
      "Ação para reconhecimento de filiação, com ou sem cumulação de alimentos.",
    fields: [
      F.foro("Vara de Família do domicílio do investigante"),
      {
        id: "investigante",
        label: "Investigante (filho)",
        type: "textarea",
        placeholder: "Nome, qualificação; se menor, representado(a) pela mãe.",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "investigado",
        label: "Investigado (suposto pai)",
        type: "textarea",
        placeholder: "Nome, qualificação e endereço.",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "indiciosPaternidade",
        label: "Indícios de paternidade",
        type: "textarea",
        placeholder:
          "Relacionamento com a mãe à época da concepção, fotos, conversas, testemunhas, eventual recusa ao DNA (Súm. 301/STJ).",
        required: true,
        rows: 4,
        span: 2,
      },
      {
        id: "cumulacaoAlimentos",
        label: "Cumular com alimentos?",
        type: "select",
        optional: true,
        options: [
          { value: "sim", label: "Sim — pedir alimentos provisórios e definitivos" },
          { value: "nao", label: "Não" },
        ],
      },
      F.fundamentos(3),
      F.pedidos(3),
      F.valorCausa(),
    ],
    spec: {
      formato: "AÇÃO DE INVESTIGAÇÃO DE PATERNIDADE",
      estrutura: [
        "Endereçamento à Vara de Família",
        "Qualificação das partes",
        "I — Da legitimidade ativa (imprescritível — Súm. 149/STF)",
        "II — Dos indícios de paternidade (relação à época da concepção, fotos, contato afetivo)",
        "III — Do exame de DNA (requerer e advertir sobre Súmula 301/STJ)",
        "IV — Da cumulação com alimentos (se for o caso, pedir provisórios)",
        "V — Dos Pedidos (declaração da paternidade, retificação de registro civil, alimentos, custas)",
      ],
      baseLegal:
        "CF art. 226, §6º e §7º; CC arts. 1.596 a 1.617; Lei 8.560/92; Súmula 301/STJ (presunção pela recusa ao DNA); Súmula 277/STJ; ECA arts. 26 e 27.",
      observacoes:
        "Ação imprescritível e personalíssima do filho. Recusa injustificada ao DNA gera presunção (Súm. 301/STJ). Se confirmada paternidade post mortem, possível cumular com herança.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "guarda-visitas",
    label: "Guarda e Regulamentação de Visitas",
    category: "Família",
    description:
      "Ação para definir guarda (unilateral, compartilhada ou alternada) e regulamentar convivência com o genitor não guardião.",
    fields: [
      F.foro("Vara de Família do domicílio da criança"),
      {
        id: "requerente",
        label: "Requerente",
        type: "textarea",
        placeholder: "Genitor(a) que pleiteia a guarda ou convivência.",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "requerido",
        label: "Requerido (outro genitor)",
        type: "textarea",
        placeholder: "Nome, qualificação e endereço.",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "criancas",
        label: "Crianças / Adolescentes envolvidos",
        type: "textarea",
        placeholder: "Nome, idade, escola, rotina e necessidades especiais.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "modalidadeGuarda",
        label: "Modalidade pretendida",
        type: "select",
        required: true,
        options: [
          { value: "compartilhada", label: "Compartilhada (regra — Lei 13.058/14)" },
          { value: "unilateral", label: "Unilateral" },
          { value: "alternada", label: "Alternada" },
          { value: "regulamentacao", label: "Apenas regulamentação de convivência (visitas)" },
        ],
      },
      {
        id: "regimeConvivencia",
        label: "Regime de convivência sugerido",
        type: "textarea",
        placeholder:
          "Detalhe finais de semana alternados, feriados, férias, datas comemorativas, comunicação remota, deslocamentos.",
        required: true,
        rows: 4,
        span: 2,
      },
      {
        id: "melhorInteresse",
        label: "Demonstração do melhor interesse da criança",
        type: "textarea",
        placeholder:
          "Vínculo afetivo, capacidade econômica e psicológica, ambiente, escola, rede de apoio.",
        required: true,
        rows: 3,
        span: 2,
      },
      F.pedidos(3),
    ],
    spec: {
      formato: "AÇÃO DE GUARDA E REGULAMENTAÇÃO DE CONVIVÊNCIA FAMILIAR",
      estrutura: [
        "Endereçamento à Vara de Família",
        "Qualificação das partes e identificação dos infantes",
        "I — Do princípio do melhor interesse da criança e da convivência familiar",
        "II — Da modalidade de guarda pretendida (com fundamentação)",
        "III — Do regime de convivência (calendário detalhado: rotina semanal, finais de semana, feriados, férias, datas comemorativas)",
        "IV — Da intervenção do Ministério Público (CPC 178, II)",
        "V — Da tutela provisória (se houver urgência)",
        "VI — Dos Pedidos",
      ],
      baseLegal:
        "CF art. 227; ECA arts. 19 a 24; CC arts. 1.583 a 1.590 (com redação da Lei 13.058/14 — guarda compartilhada como regra); STJ — REsp 1.591.161/SE.",
      observacoes:
        "A guarda compartilhada é regra, mesmo sem consenso (CC 1.584, §2º). Pedir intervenção do MP. Se houver violência doméstica ou alienação parental, pode-se afastar a compartilhada.",
      fechamento: "Termos em que pede deferimento.",
    },
  },

  /* =================== CONSUMIDOR =================== */
  {
    id: "acao-indenizatoria-consumidor",
    label: "Ação Indenizatória — Consumidor",
    category: "Consumidor",
    description:
      "Ação por danos materiais e morais com base no CDC.",
    fields: [
      F.foro("Vara Cível ou Juizado Especial Cível"),
      F.qualificacaoAutor(),
      F.qualificacaoReu(),
      {
        id: "relacaoConsumo",
        label: "Relação de consumo",
        type: "textarea",
        placeholder:
          "Descreva produto/serviço, fornecedor, data e local da contratação.",
        required: true,
        rows: 3,
        span: 2,
      },
      F.fatos(5),
      {
        id: "danos",
        label: "Danos sofridos",
        type: "textarea",
        placeholder:
          "Materiais (com comprovantes) e morais (com narrativa do abalo).",
        required: true,
        rows: 4,
        span: 2,
      },
      F.fundamentos(3),
      F.pedidos(3),
      F.valorCausa(),
    ],
    spec: {
      formato: "AÇÃO INDENIZATÓRIA",
      estrutura: [
        "Endereçamento (foro do consumidor — CDC 101, I)",
        "Qualificações",
        "Da relação de consumo",
        "I — Dos Fatos",
        "II — Do Direito (CDC; responsabilidade objetiva)",
        "III — Dos Danos (materiais e morais)",
        "IV — Da Inversão do Ônus da Prova (CDC 6º, VIII)",
        "V — Dos Pedidos",
        "Do Valor da Causa",
      ],
      baseLegal:
        "CDC arts. 6º, 14, 22, 35, 39, 42 (parágrafo único — repetição em dobro), 101.",
      observacoes:
        "Pleitear inversão do ônus da prova e gratuidade quando hipossuficiente.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "revisional-contratual",
    label: "Ação Revisional de Contrato",
    category: "Consumidor",
    description:
      "Revisão de cláusulas abusivas e juros de contratos bancários ou de adesão.",
    fields: [
      F.foro("Vara Cível"),
      F.qualificacaoAutor(),
      F.qualificacaoReu(),
      {
        id: "contratoObjeto",
        label: "Contrato objeto",
        type: "textarea",
        placeholder:
          "Tipo, número, data, valor, parcelas, taxa de juros pactuada.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "clausulasAbusivas",
        label: "Cláusulas abusivas / pontos a revisar",
        type: "textarea",
        placeholder:
          "Capitalização, comissão de permanência, tarifas, juros acima da média do BACEN.",
        required: true,
        rows: 4,
        span: 2,
      },
      F.fundamentos(3),
      F.pedidos(3),
    ],
    spec: {
      formato: "AÇÃO REVISIONAL DE CONTRATO",
      estrutura: [
        "Endereçamento",
        "Qualificações",
        "Do contrato",
        "Das cláusulas abusivas (CDC 51)",
        "Do Direito",
        "Dos Pedidos (revisão, repetição em dobro, expurgo de tarifas)",
      ],
      baseLegal:
        "CDC arts. 6º, 39, 42, 51, 52; CC art. 421; jurisprudência STJ — Súmulas 297, 379, 381, 472, 530.",
      observacoes:
        "Atentar à Súmula 381/STJ (não conhecer abusividade de ofício, exceto nulidade).",
      fechamento: "Termos em que pede deferimento.",
    },
  },

  /* =================== PREVIDENCIÁRIO =================== */
  {
    id: "concessao-beneficio-previdenciario",
    label: "Concessão de Benefício Previdenciário",
    category: "Previdenciário",
    description:
      "Ação para concessão de aposentadoria, BPC, auxílio ou pensão.",
    fields: [
      F.foro("Justiça Federal / Juizado Especial Federal"),
      F.qualificacaoAutor(),
      {
        id: "beneficio",
        label: "Benefício pleiteado",
        type: "select",
        required: true,
        options: [
          { value: "aposentadoria-tempo", label: "Aposentadoria por tempo de contribuição" },
          { value: "aposentadoria-idade", label: "Aposentadoria por idade" },
          { value: "aposentadoria-invalidez", label: "Aposentadoria por invalidez" },
          { value: "aux-doenca", label: "Auxílio-doença" },
          { value: "bpc-loas", label: "BPC/LOAS" },
          { value: "pensao-morte", label: "Pensão por morte" },
        ],
      },
      {
        id: "indeferimentoAdministrativo",
        label: "Indeferimento administrativo / DER",
        type: "textarea",
        placeholder:
          "Data do requerimento administrativo (DER), motivo do indeferimento.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "tempoContribuicao",
        label: "Tempo de contribuição / vínculos",
        type: "textarea",
        placeholder:
          "Liste vínculos formais, contribuições autônomas, atividades especiais.",
        optional: true,
        rows: 3,
        span: 2,
      },
      F.fundamentos(3),
      F.pedidos(3),
      F.valorCausa(),
    ],
    spec: {
      formato: "AÇÃO PREVIDENCIÁRIA",
      estrutura: [
        "Endereçamento à JF / JEF",
        "Qualificação do segurado",
        "Do indeferimento administrativo (Súmula 89/STJ — prévio requerimento)",
        "Do tempo / qualidade de segurado / carência",
        "Do Direito (Lei 8.213/91)",
        "Dos Pedidos (concessão + retroativos desde a DER)",
        "Da gratuidade",
      ],
      baseLegal:
        "Lei 8.213/91; Lei 8.742/93 (BPC); EC 103/2019; Súmula 89/STJ.",
      observacoes:
        "Sempre demonstrar prévio requerimento administrativo (RE 631.240/STF).",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "revisao-beneficio-previdenciario",
    label: "Revisão de Benefício Previdenciário",
    category: "Previdenciário",
    description:
      "Revisão da renda mensal inicial (RMI) ou enquadramento do benefício.",
    fields: [
      F.foro("Justiça Federal / JEF"),
      F.qualificacaoAutor(),
      {
        id: "beneficio",
        label: "Benefício a revisar (NB)",
        type: "text",
        placeholder: "Número e espécie do benefício.",
        required: true,
        span: 2,
      },
      {
        id: "teseRevisional",
        label: "Tese revisional",
        type: "textarea",
        placeholder:
          "Ex.: revisão da vida toda; teto; 25% adicional; tempo especial.",
        required: true,
        rows: 4,
        span: 2,
      },
      F.fundamentos(3),
      F.pedidos(3),
    ],
    spec: {
      formato: "AÇÃO REVISIONAL PREVIDENCIÁRIA",
      estrutura: [
        "Endereçamento",
        "Qualificação",
        "Do benefício e RMI atual",
        "Da tese revisional",
        "Da decadência (10 anos)",
        "Dos Pedidos (revisão da RMI + retroativos no quinquênio)",
      ],
      baseLegal:
        "Lei 8.213/91 art. 103; STF — temas sobre teto, vida toda, etc.",
      observacoes:
        "Decadência de 10 anos para revisão, prescrição quinquenal para parcelas.",
      fechamento: "Termos em que pede deferimento.",
    },
  },

  /* =================== EMPRESARIAL E IMOBILIÁRIO =================== */
  {
    id: "recuperacao-judicial-inicial",
    label: "Recuperação Judicial — Inicial",
    category: "Empresarial e Imobiliário",
    description:
      "Petição inicial de recuperação judicial empresarial.",
    fields: [
      F.foro("Vara Empresarial / Cível com competência"),
      {
        id: "empresa",
        label: "Empresa em recuperação",
        type: "textarea",
        placeholder:
          "Razão social, CNPJ, endereço, atividade, tempo de operação.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "crise",
        label: "Causas da crise econômico-financeira",
        type: "textarea",
        placeholder:
          "Descreva o cenário: queda de receita, endividamento, eventos macro.",
        required: true,
        rows: 4,
        span: 2,
      },
      {
        id: "passivo",
        label: "Passivo concursal estimado",
        type: "textarea",
        placeholder: "Total e principais credores (com classes).",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "viabilidade",
        label: "Demonstração de viabilidade",
        type: "textarea",
        placeholder:
          "Plano de soerguimento preliminar, ativos, perspectivas.",
        required: true,
        rows: 4,
        span: 2,
      },
      F.pedidos(3),
    ],
    spec: {
      formato: "PETIÇÃO INICIAL DE RECUPERAÇÃO JUDICIAL",
      estrutura: [
        "Endereçamento à Vara Empresarial",
        "Qualificação da requerente e legitimidade (Lei 11.101/05 art. 48)",
        "Causas da crise econômico-financeira",
        "Documentação obrigatória (art. 51)",
        "Demonstração da viabilidade",
        "Pedidos (deferimento do processamento, stay period — art. 6º)",
      ],
      baseLegal:
        "Lei 11.101/2005 (LREF), com alterações da Lei 14.112/2020.",
      observacoes:
        "Documentação exaustiva. Stay period de 180 dias (com possíveis prorrogações).",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "acao-despejo",
    label: "Ação de Despejo",
    category: "Empresarial e Imobiliário",
    description:
      "Ação locatícia para retomada do imóvel por descumprimento ou denúncia.",
    fields: [
      F.foro("Vara Cível / Foro do imóvel"),
      F.qualificacaoAutor(),
      F.qualificacaoReu("Qualificação do Locatário"),
      {
        id: "contratoLocacao",
        label: "Contrato de locação",
        type: "textarea",
        placeholder:
          "Endereço do imóvel, valor do aluguel, prazo, garantia.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "fundamentoDespejo",
        label: "Fundamento do despejo",
        type: "select",
        required: true,
        options: [
          { value: "falta-pagamento", label: "Falta de pagamento" },
          { value: "denuncia-vazia", label: "Denúncia vazia" },
          { value: "infracao-legal", label: "Infração legal/contratual" },
          { value: "uso-proprio", label: "Uso próprio do locador" },
          { value: "obras", label: "Realização de obras" },
        ],
      },
      F.fatos(4),
      F.fundamentos(3),
      F.pedidos(3),
      F.valorCausa(),
    ],
    spec: {
      formato: "AÇÃO DE DESPEJO",
      estrutura: [
        "Endereçamento",
        "Qualificações",
        "Do contrato de locação",
        "Do fundamento do despejo",
        "Da Tutela de Urgência / Liminar (Lei 8.245/91 art. 59 §1º)",
        "Dos Pedidos (despejo + cobrança de aluguéis em atraso, se houver)",
        "Do Valor da Causa",
      ],
      baseLegal: "Lei 8.245/1991 (Lei do Inquilinato).",
      observacoes:
        "Liminar do art. 59, §1º exige caução de 3 aluguéis em algumas hipóteses.",
      fechamento: "Termos em que pede deferimento.",
    },
  },
  {
    id: "usucapiao-extrajudicial",
    label: "Usucapião Extrajudicial",
    category: "Empresarial e Imobiliário",
    description:
      "Pedido de usucapião pela via cartorária (CPC art. 216-A da LRP).",
    fields: [
      {
        id: "cartorio",
        label: "Cartório de Registro de Imóveis competente",
        type: "text",
        placeholder: "Cartório da circunscrição do imóvel.",
        required: true,
        span: 2,
      },
      F.qualificacaoAutor(),
      {
        id: "imovel",
        label: "Identificação do imóvel",
        type: "textarea",
        placeholder:
          "Matrícula, endereço, área, confrontações.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "modalidadeUsucapiao",
        label: "Modalidade",
        type: "select",
        required: true,
        options: [
          { value: "extraordinaria", label: "Extraordinária (CC 1.238)" },
          { value: "ordinaria", label: "Ordinária (CC 1.242)" },
          { value: "especial-urbana", label: "Especial urbana (CF 183)" },
          { value: "especial-rural", label: "Especial rural (CF 191)" },
          { value: "familiar", label: "Familiar (CC 1.240-A)" },
        ],
      },
      {
        id: "posseDescricao",
        label: "Descrição da posse",
        type: "textarea",
        placeholder:
          "Início, contínua, mansa, pacífica, com animus domini, prazo.",
        required: true,
        rows: 4,
        span: 2,
      },
    ],
    spec: {
      formato: "REQUERIMENTO DE USUCAPIÃO EXTRAJUDICIAL",
      estrutura: [
        "Endereçamento ao Oficial do Registro de Imóveis",
        "Qualificação do requerente",
        "Identificação do imóvel (memorial descritivo + ART)",
        "Modalidade e prazo da posse",
        "Anuência dos confrontantes e titulares de direitos reais",
        "Pedido de prenotação e processamento (LRP 216-A)",
      ],
      baseLegal:
        "CPC art. 1.071; LRP (Lei 6.015/73) art. 216-A; CC arts. 1.238 e ss.",
      observacoes:
        "Ata notarial é peça-chave. Discordância de qualquer interessado redireciona ao judicial.",
      fechamento:
        "Nestes termos, requer o processamento do pedido e a respectiva certidão.",
    },
  },

  /* =================== EXTRAJUDICIAL =================== */
  {
    id: "notificacao-extrajudicial",
    label: "Notificação Extrajudicial",
    category: "Extrajudicial",
    description:
      "Notificação para constituir em mora, exigir cumprimento ou comunicar fato relevante.",
    fields: [
      {
        id: "notificante",
        label: "Notificante",
        type: "textarea",
        placeholder: "Nome/Razão social, CNPJ/CPF, endereço.",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "notificado",
        label: "Notificado",
        type: "textarea",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "motivo",
        label: "Motivo / contexto",
        type: "textarea",
        placeholder:
          "Descreva o vínculo (contrato, dívida, relação) e o fato motivador.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "exigencia",
        label: "Exigência / providência demandada",
        type: "textarea",
        placeholder:
          "O que está sendo exigido? (pagamento, devolução, abstenção, retratação).",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "prazo",
        label: "Prazo concedido",
        type: "text",
        placeholder: "Ex.: 10 (dez) dias corridos a contar do recebimento.",
        required: true,
        span: 2,
      },
    ],
    spec: {
      formato: "NOTIFICAÇÃO EXTRAJUDICIAL",
      estrutura: [
        "Cabeçalho com identificação das partes",
        "Considerandos (vínculo e fatos)",
        "Da exigência",
        "Do prazo",
        "Da advertência (consequências em caso de inércia: ação judicial, protesto, etc.)",
        "Local, data e assinatura",
      ],
      baseLegal:
        "CC arts. 397 e 405 (mora); CPC art. 727 (notificação judicial).",
      observacoes:
        "Tom firme, técnico e cordial. Indicar consequências jurídicas claras.",
      fechamento:
        "Sem mais para o momento, firma a presente notificação.",
    },
  },
  {
    id: "ata-notarial",
    label: "Ata Notarial",
    category: "Extrajudicial",
    description:
      "Documento público lavrado em cartório de notas para registrar fatos, conversas (WhatsApp, e-mail), conteúdo de páginas web, assédio ou qualquer evento juridicamente relevante.",
    fields: [
      {
        id: "tabeliao",
        label: "Tabelionato / Cartório",
        type: "text",
        placeholder: "Ex.: 5º Tabelionato de Notas da Comarca de São Paulo/SP.",
        required: true,
        span: 2,
      },
      {
        id: "solicitante",
        label: "Solicitante",
        type: "textarea",
        placeholder: "Nome, nacionalidade, estado civil, profissão, RG, CPF, endereço.",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "objetoConstatacao",
        label: "Objeto da constatação",
        type: "select",
        required: true,
        options: [
          { value: "whatsapp", label: "Conversas de WhatsApp / mensagens digitais" },
          { value: "pagina-web", label: "Conteúdo de página web / rede social" },
          { value: "audio-video", label: "Áudio ou vídeo" },
          { value: "documento", label: "Documento físico (estado de conservação)" },
          { value: "evento", label: "Evento ou estado de coisas (assédio, danos, posse)" },
          { value: "outros", label: "Outros (descrever)" },
        ],
      },
      {
        id: "descricaoFato",
        label: "Descrição detalhada do fato a constatar",
        type: "textarea",
        placeholder:
          "Para conversas: indicar contatos, datas, transcrição literal. Para web: URL e print. Para evento: data, local, narrativa cronológica.",
        required: true,
        rows: 6,
        span: 2,
      },
      {
        id: "finalidade",
        label: "Finalidade pretendida",
        type: "textarea",
        placeholder:
          "Para que servirá a ata (ação trabalhista por assédio, ação contra plataforma digital, prova em processo, registro pré-constituído).",
        required: true,
        rows: 2,
        span: 2,
      },
    ],
    spec: {
      formato: "ATA NOTARIAL",
      estrutura: [
        "Cabeçalho com identificação do tabelionato e do tabelião",
        "Qualificação completa do solicitante",
        "Considerandos e narrativa da finalidade",
        "Da constatação (descrição minuciosa do fato, com transcrição quando houver texto)",
        "Anexos referenciados (impressões, prints, mídias)",
        "Encerramento: dou fé, local e data, assinatura do tabelião e do solicitante",
      ],
      baseLegal:
        "CPC art. 384; Lei 8.935/94 art. 7º, III; Provimento 100/2020-CNJ (atos notariais eletrônicos).",
      observacoes:
        "A ata notarial tem fé pública e dispensa exame pericial para o conteúdo constatado. Não opina sobre validade jurídica — apenas constata o que o tabelião percebeu pelos sentidos.",
      fechamento:
        "Pelo que, em fé do referido, lavrei a presente ata notarial, que vai assinada pelo solicitante e por mim, Tabelião(ã), que dou fé.",
    },
  },
  {
    id: "escritura-publica-inventario-divorcio",
    label: "Escritura Pública de Inventário / Divórcio (Lei 11.441/07)",
    category: "Extrajudicial",
    description:
      "Minuta de escritura pública para inventário, partilha, divórcio ou união estável feitos diretamente em cartório, sem judicialização.",
    fields: [
      {
        id: "tabeliao",
        label: "Tabelionato / Cartório",
        type: "text",
        placeholder: "Ex.: 1º Tabelionato de Notas e Protesto da Comarca de Curitiba/PR.",
        required: true,
        span: 2,
      },
      {
        id: "modalidade",
        label: "Modalidade",
        type: "select",
        required: true,
        options: [
          { value: "inventario", label: "Inventário e Partilha" },
          { value: "sobrepartilha", label: "Sobrepartilha" },
          { value: "divorcio", label: "Divórcio Consensual" },
          { value: "dissolucao-uniao", label: "Dissolução de União Estável" },
          { value: "extincao-uniao", label: "Reconhecimento e Extinção de União Estável" },
        ],
      },
      {
        id: "outorgantes",
        label: "Outorgantes / Partes",
        type: "textarea",
        placeholder:
          "Qualificação completa de cada parte (nome, nacionalidade, estado civil, profissão, RG, CPF, endereço).",
        required: true,
        rows: 4,
        span: 2,
      },
      {
        id: "advogado",
        label: "Advogado(a) assistente comum",
        type: "textarea",
        placeholder: "Nome, OAB e endereço profissional. A presença de advogado é obrigatória (Lei 11.441/07).",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "patrimonio",
        label: "Bens e direitos / Patrimônio a partilhar",
        type: "textarea",
        placeholder:
          "Imóveis (com matrícula), veículos, contas, investimentos, participações societárias, dívidas — com valor de mercado.",
        required: true,
        rows: 5,
        span: 2,
      },
      {
        id: "partilha",
        label: "Forma da partilha",
        type: "textarea",
        placeholder:
          "Detalhe a divisão acordada (cotas, recebimentos por bem, eventual torna em dinheiro).",
        required: true,
        rows: 4,
        span: 2,
      },
      {
        id: "filhos",
        label: "Existência de filhos / herdeiros incapazes",
        type: "select",
        required: true,
        options: [
          { value: "nao", label: "Não há incapazes — via extrajudicial admitida" },
          { value: "sim", label: "Há incapaz — via extrajudicial NÃO admitida (deve ser judicial)" },
        ],
        hint: "A presença de incapaz proíbe o uso da escritura pública (Lei 11.441/07 art. 1º, §1º).",
      },
      {
        id: "alimentos",
        label: "Alimentos / Uso do nome / Cláusulas adicionais (divórcio)",
        type: "textarea",
        placeholder:
          "Para divórcio/união: pensão entre cônjuges (se houver), uso do sobrenome, demais cláusulas.",
        optional: true,
        rows: 3,
        span: 2,
      },
    ],
    spec: {
      formato: "ESCRITURA PÚBLICA DE INVENTÁRIO E PARTILHA / DIVÓRCIO / UNIÃO ESTÁVEL",
      estrutura: [
        "Cabeçalho com identificação do tabelionato",
        "Qualificação completa de outorgantes e do advogado assistente",
        "Considerandos (fato gerador: óbito, casamento e ruptura, união estável)",
        "Comprovação dos requisitos da Lei 11.441/07 (todos capazes, consenso, ausência de testamento ou litígio)",
        "Descrição do patrimônio (com valores e recolhimento de ITCMD ou ITBI quando devido)",
        "Forma da partilha / cláusulas pessoais (alimentos, sobrenome, regime)",
        "Encerramento: leitura, conformidade, dou fé, assinaturas",
      ],
      baseLegal:
        "Lei 11.441/2007; CPC arts. 610, §1º (inventário) e 733 (divórcio); Resolução 35/2007-CNJ; Lei 8.935/94.",
      observacoes:
        "REQUISITOS para via extrajudicial: todos capazes, consenso pleno, advogado assistente comum ou advogados constituídos; em inventário, ausência de testamento (salvo caducidade reconhecida judicialmente) e de incapaz; em divórcio, inexistência de filhos menores ou incapazes COMUNS. Recolher ITCMD (inventário) e/ou ITBI quando aplicável.",
      fechamento:
        "Pelo que, em comum acordo, assinam a presente escritura, que após lida e achada conforme, vai por todos assinada e por mim, Tabelião, que dou fé.",
    },
  },
  {
    id: "acordo-extrajudicial",
    label: "Acordo Extrajudicial",
    category: "Extrajudicial",
    description:
      "Instrumento de acordo entre partes para encerrar pendência ou litígio.",
    fields: [
      {
        id: "parte1",
        label: "Parte 1",
        type: "textarea",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "parte2",
        label: "Parte 2",
        type: "textarea",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "objeto",
        label: "Objeto do acordo",
        type: "textarea",
        placeholder: "O que está sendo transacionado/composto.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "obrigacoes",
        label: "Obrigações de cada parte",
        type: "textarea",
        placeholder:
          "Pagamentos, prazos, condições, garantias, multas em caso de descumprimento.",
        required: true,
        rows: 4,
        span: 2,
      },
      {
        id: "homologacao",
        label: "Homologação judicial?",
        type: "select",
        optional: true,
        options: [
          { value: "sim", label: "Sim, levar à homologação" },
          { value: "nao", label: "Não" },
        ],
      },
    ],
    spec: {
      formato: "INSTRUMENTO DE ACORDO E TRANSAÇÃO",
      estrutura: [
        "Qualificação das partes",
        "Considerandos",
        "Cláusulas (objeto, obrigações, prazo, multa, foro)",
        "Cláusula de quitação recíproca",
        "Cláusula de eleição de foro",
        "Local, data e assinaturas das partes e testemunhas",
      ],
      baseLegal:
        "CC arts. 840 a 850 (transação); CPC art. 515, III (título executivo).",
      observacoes:
        "Para virar título executivo extrajudicial, exigir 2 testemunhas e cláusula de penalidade.",
      fechamento:
        "E, por estarem assim justas e contratadas, assinam o presente em duas vias de igual teor.",
    },
  },
  {
    id: "termo-transacao",
    label: "Termo de Transação",
    category: "Extrajudicial",
    description:
      "Termo de transação para extinguir litígio judicial mediante concessões mútuas.",
    fields: [
      F.foro("Juízo onde tramita o processo"),
      F.numeroProcesso(false),
      F.partes(),
      {
        id: "objetoTransacao",
        label: "Objeto da transação",
        type: "textarea",
        placeholder:
          "Pretensão e contraprestação. Concessões mútuas.",
        required: true,
        rows: 4,
        span: 2,
      },
      {
        id: "clausulasFinanceiras",
        label: "Cláusulas financeiras",
        type: "textarea",
        placeholder:
          "Valor, parcelas, vencimentos, atualização, multa.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "clausulaQuitacao",
        label: "Cláusula de quitação",
        type: "textarea",
        placeholder:
          "Especificar a quitação plena, geral e irrevogável (ou parcial).",
        required: true,
        rows: 2,
        span: 2,
      },
    ],
    spec: {
      formato: "TERMO DE TRANSAÇÃO E QUITAÇÃO",
      estrutura: [
        "Cabeçalho com qualificação das partes",
        "Identificação do processo e objeto da lide",
        "Cláusulas (concessões, prazo, pagamento)",
        "Cláusula de quitação (CC 840 e ss.)",
        "Cláusula de pedido de homologação judicial",
      ],
      baseLegal: "CC arts. 840 a 850; CPC arts. 487, III, 'b'; 515, III.",
      observacoes:
        "Anexar ao processo e requerer homologação para extinção (CPC 487, III, 'b').",
      fechamento:
        "Por estarem assim justas e transacionadas, firmam o presente em meio eletrônico.",
    },
  },

  /* =================== CONTRATOS =================== */
  {
    id: "contrato-honorarios-advocaticios",
    label: "Contrato de Honorários Advocatícios",
    category: "Contratos",
    description:
      "Contrato de prestação de serviços jurídicos entre advogado e cliente.",
    fields: [
      {
        id: "contratante",
        label: "Contratante (cliente)",
        type: "textarea",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "contratado",
        label: "Contratado (advogado/sociedade)",
        type: "textarea",
        placeholder: "Nome, OAB, sociedade (CNPJ), endereço.",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "objetoContrato",
        label: "Objeto",
        type: "textarea",
        placeholder:
          "Descreva os serviços a prestar (tipo de causa, fase, abrangência).",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "honorariosFixos",
        label: "Honorários contratuais",
        type: "textarea",
        placeholder:
          "Valor fixo, parcelas, condições, atualização, índice.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "honorariosExito",
        label: "Honorários de êxito",
        type: "text",
        placeholder: "Ex.: 20% sobre o proveito econômico líquido.",
        optional: true,
        span: 2,
      },
      {
        id: "foroEleicao",
        label: "Foro de eleição",
        type: "text",
        placeholder: "Ex.: Foro Central da Comarca de São Paulo/SP.",
        optional: true,
      },
    ],
    spec: {
      formato: "CONTRATO DE PRESTAÇÃO DE SERVIÇOS ADVOCATÍCIOS",
      estrutura: [
        "Cabeçalho com qualificação das partes",
        "Cláusula 1ª — Objeto",
        "Cláusula 2ª — Honorários contratuais",
        "Cláusula 3ª — Honorários de êxito (se houver)",
        "Cláusula 4ª — Despesas e custas",
        "Cláusula 5ª — Obrigações do contratado",
        "Cláusula 6ª — Obrigações do contratante",
        "Cláusula 7ª — Vigência e rescisão",
        "Cláusula 8ª — Confidencialidade",
        "Cláusula 9ª — Foro de eleição",
        "Local, data e assinaturas",
      ],
      baseLegal:
        "Lei 8.906/1994 (EOAB) art. 22; CED OAB; CC arts. 593 a 609.",
      observacoes:
        "Honorários de êxito incidem em regra sobre o proveito econômico líquido. Vedação de captação (EOAB).",
      fechamento:
        "E, por estarem assim justos e contratados, assinam o presente em duas vias de igual teor.",
    },
  },
  {
    id: "contrato-prestacao-servicos",
    label: "Contrato de Prestação de Serviços",
    category: "Contratos",
    description:
      "Contrato genérico de prestação de serviços (PJ ou PF).",
    fields: [
      {
        id: "contratante",
        label: "Contratante",
        type: "textarea",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "contratado",
        label: "Contratado / Prestador",
        type: "textarea",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "objetoContrato",
        label: "Objeto",
        type: "textarea",
        placeholder: "Descrição detalhada dos serviços e entregáveis.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "valorContrato",
        label: "Valor e forma de pagamento",
        type: "textarea",
        placeholder: "Valor total, parcelas, vencimentos, índice de reajuste.",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "prazo",
        label: "Prazo de vigência",
        type: "text",
        placeholder: "Ex.: 12 meses, com renovação automática por iguais períodos.",
        required: true,
      },
      {
        id: "foroEleicao",
        label: "Foro de eleição",
        type: "text",
        optional: true,
      },
    ],
    spec: {
      formato: "CONTRATO DE PRESTAÇÃO DE SERVIÇOS",
      estrutura: [
        "Qualificação das partes",
        "Cláusulas: objeto, escopo, prazo, valor, pagamento, obrigações, rescisão, confidencialidade, multa, foro.",
        "Local, data, assinaturas e testemunhas",
      ],
      baseLegal: "CC arts. 593 a 609.",
      observacoes:
        "Para gerar título executivo extrajudicial, prever 2 testemunhas (CPC 784, III).",
      fechamento:
        "E, por estarem assim justos e contratados, firmam o presente em duas vias.",
    },
  },
  {
    id: "contrato-locacao-residencial",
    label: "Contrato de Locação Residencial",
    category: "Contratos",
    description:
      "Contrato de locação de imóvel residencial nos moldes da Lei 8.245/91.",
    fields: [
      {
        id: "locador",
        label: "Locador",
        type: "textarea",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "locatario",
        label: "Locatário",
        type: "textarea",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "imovel",
        label: "Imóvel locado",
        type: "textarea",
        placeholder: "Endereço completo, matrícula, descrição.",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "valorAluguel",
        label: "Valor do aluguel",
        type: "text",
        placeholder: "R$ 3.500,00 mensais, vencimento todo dia 5.",
        required: true,
      },
      {
        id: "prazo",
        label: "Prazo da locação",
        type: "text",
        placeholder: "Ex.: 30 meses",
        required: true,
      },
      {
        id: "garantia",
        label: "Garantia",
        type: "select",
        required: true,
        options: [
          { value: "fianca", label: "Fiança" },
          { value: "caucao", label: "Caução em dinheiro/imóvel" },
          { value: "seguro-fianca", label: "Seguro-fiança" },
          { value: "titulo-capitalizacao", label: "Título de capitalização" },
          { value: "sem-garantia", label: "Sem garantia" },
        ],
      },
    ],
    spec: {
      formato: "CONTRATO DE LOCAÇÃO RESIDENCIAL",
      estrutura: [
        "Qualificação das partes",
        "Cláusula 1ª — Objeto e destinação",
        "Cláusula 2ª — Prazo",
        "Cláusula 3ª — Aluguel e reajuste",
        "Cláusula 4ª — Encargos (IPTU, condomínio)",
        "Cláusula 5ª — Garantia",
        "Cláusula 6ª — Direitos e deveres",
        "Cláusula 7ª — Vistoria",
        "Cláusula 8ª — Rescisão e multa",
        "Cláusula 9ª — Foro",
      ],
      baseLegal: "Lei 8.245/1991 (Lei do Inquilinato).",
      observacoes:
        "Reajuste anual pelo IGPM/IPCA. Prazo mínimo recomendado: 30 meses (denúncia vazia).",
      fechamento:
        "E, por estarem assim justos e contratados, firmam o presente em duas vias.",
    },
  },
  {
    id: "contrato-confidencialidade-nda",
    label: "Acordo de Confidencialidade (NDA)",
    category: "Contratos",
    description:
      "Acordo para proteção de informações confidenciais entre duas partes.",
    fields: [
      {
        id: "parteReveladora",
        label: "Parte Reveladora",
        type: "textarea",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "parteReceptora",
        label: "Parte Receptora",
        type: "textarea",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "finalidade",
        label: "Finalidade da troca de informações",
        type: "textarea",
        placeholder:
          "Ex.: avaliação de proposta de M&A; due diligence; parceria comercial.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "informacoes",
        label: "Informações abrangidas",
        type: "textarea",
        placeholder:
          "Dados financeiros, técnicos, comerciais, base de clientes, etc.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "prazoConfidencialidade",
        label: "Prazo de confidencialidade",
        type: "text",
        placeholder: "Ex.: 5 anos contados da assinatura.",
        required: true,
      },
      {
        id: "multa",
        label: "Cláusula penal",
        type: "text",
        placeholder: "Ex.: R$ 100.000,00 por violação, sem prejuízo de perdas e danos.",
        optional: true,
      },
    ],
    spec: {
      formato: "ACORDO DE CONFIDENCIALIDADE (NDA)",
      estrutura: [
        "Qualificação das partes",
        "Considerandos (finalidade)",
        "Cláusulas: definição de informação confidencial, obrigações, exceções, prazo, multa, propriedade intelectual, foro",
        "Assinaturas e testemunhas",
      ],
      baseLegal:
        "CC arts. 421, 422; LGPD (quando envolver dados pessoais); Lei 9.279/96 (PI).",
      observacoes:
        "Prever exceções clássicas (informação pública, anterior, recebida lícita de terceiro, exigência legal).",
      fechamento:
        "E, por estarem assim justas e contratadas, firmam o presente em duas vias.",
    },
  },

  /* =================== PROCURAÇÕES =================== */
  {
    id: "procuracao-ad-judicia",
    label: "Procuração Ad Judicia",
    category: "Procurações",
    description:
      "Procuração para atuação judicial — poderes da cláusula geral (CPC 105).",
    fields: [
      {
        id: "outorgante",
        label: "Outorgante (cliente)",
        type: "textarea",
        placeholder:
          "Qualificação completa: nome, nacionalidade, estado civil, profissão, RG, CPF, endereço, e-mail.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "outorgado",
        label: "Outorgado (advogado/sociedade)",
        type: "textarea",
        placeholder:
          "Nome do(s) advogado(s), OAB, sociedade (CNPJ), endereço profissional.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "finalidade",
        label: "Finalidade",
        type: "textarea",
        placeholder:
          "Ex.: defender interesses em ação trabalhista; em todos e quaisquer processos administrativos e judiciais.",
        required: true,
        rows: 2,
        span: 2,
      },
    ],
    spec: {
      formato: "PROCURAÇÃO AD JUDICIA",
      estrutura: [
        "Cabeçalho 'PROCURAÇÃO'",
        "Qualificação completa do(s) outorgante(s)",
        "Cláusula nomeando o(s) outorgado(s)",
        "Cláusula geral (CPC 105) — recebe citação inicial, confessa, reconhece pedidos, transige, desiste, renuncia, receba e dê quitação, firme acordos…",
        "Indicar exceções aos poderes (ex.: ressalvados os poderes do art. 105, parte final, salvo expressamente)",
        "Local, data e assinatura",
      ],
      baseLegal:
        "CPC art. 105; Lei 8.906/1994 (EOAB) art. 1º.",
      observacoes:
        "Não confundir com 'ad judicia et extra'. A 'ad judicia' tradicional é restrita a foro. Para receber valores, transigir, etc., precisa cláusulas específicas.",
      fechamento: "Por ser expressão da verdade, firma a presente.",
    },
  },
  {
    id: "procuracao-ad-judicia-et-extra",
    label: "Procuração Ad Judicia et Extra",
    category: "Procurações",
    description:
      "Procuração ampla para atos judiciais e extrajudiciais, com poderes específicos.",
    fields: [
      {
        id: "outorgante",
        label: "Outorgante",
        type: "textarea",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "outorgado",
        label: "Outorgado",
        type: "textarea",
        placeholder: "Nome, OAB, endereço.",
        required: true,
        rows: 3,
        span: 2,
      },
      {
        id: "poderesEspecificos",
        label: "Poderes específicos pretendidos",
        type: "textarea",
        placeholder:
          "Ex.: receber valores; firmar acordos; representar em audiências; transigir; substabelecer com ou sem reservas; representar perante órgãos públicos.",
        required: true,
        rows: 4,
        span: 2,
      },
      {
        id: "prazoVigencia",
        label: "Prazo de vigência",
        type: "text",
        placeholder: "Ex.: 24 meses contados da assinatura, ou indefinido.",
        optional: true,
      },
    ],
    spec: {
      formato: "PROCURAÇÃO AD JUDICIA ET EXTRA",
      estrutura: [
        "Cabeçalho",
        "Qualificação do outorgante",
        "Nomeação do outorgado",
        "Cláusula com poderes específicos (transigir, receber, firmar acordos, etc.)",
        "Foro: judicial e extrajudicial",
        "Cláusula de substabelecimento (com ou sem reservas)",
        "Vigência",
        "Local, data e assinatura",
      ],
      baseLegal: "CPC art. 105; CC art. 661; EOAB.",
      observacoes:
        "Poderes especiais devem ser EXPRESSOS (CPC 105, parte final).",
      fechamento: "Por ser expressão da verdade, firma a presente.",
    },
  },
  {
    id: "substabelecimento",
    label: "Substabelecimento",
    category: "Procurações",
    description:
      "Transferência total ou parcial dos poderes recebidos por procuração.",
    fields: [
      {
        id: "substabelecente",
        label: "Substabelecente",
        type: "textarea",
        placeholder: "Advogado(a) que recebeu a procuração originária.",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "substabelecido",
        label: "Substabelecido",
        type: "textarea",
        placeholder: "Advogado(a) que receberá os poderes.",
        required: true,
        rows: 2,
        span: 2,
      },
      {
        id: "outorganteOriginal",
        label: "Outorgante original",
        type: "text",
        placeholder: "Cliente que outorgou a procuração inicial.",
        required: true,
        span: 2,
      },
      {
        id: "modalidade",
        label: "Modalidade",
        type: "select",
        required: true,
        options: [
          { value: "com-reservas", label: "Com reservas (substabelecente continua atuando)" },
          { value: "sem-reservas", label: "Sem reservas (transfere integralmente)" },
        ],
      },
      {
        id: "extensao",
        label: "Extensão dos poderes substabelecidos",
        type: "textarea",
        placeholder: "Quais poderes serão substabelecidos (todos ou parcial).",
        required: true,
        rows: 3,
        span: 2,
      },
    ],
    spec: {
      formato: "INSTRUMENTO DE SUBSTABELECIMENTO",
      estrutura: [
        "Cabeçalho",
        "Qualificação do substabelecente, substabelecido e referência ao outorgante original",
        "Cláusula de modalidade (com/sem reservas)",
        "Especificação dos poderes substabelecidos",
        "Local, data e assinatura",
      ],
      baseLegal: "CPC art. 105; CC arts. 666 e 667; EOAB.",
      observacoes:
        "Sem reservas: substabelecente sai do mandato. Com reservas: ambos podem atuar.",
      fechamento: "Por ser expressão da verdade, firma o presente.",
    },
  },
]

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

export const PECA_CATEGORIES: PecaCategory[] = [
  "Cível",
  "Recursos",
  "Trabalhista",
  "Penal",
  "Tributário",
  "Família",
  "Consumidor",
  "Previdenciário",
  "Empresarial e Imobiliário",
  "Extrajudicial",
  "Contratos",
  "Procurações",
]

export function getPecaById(id: string): Peca | undefined {
  return PECAS.find((p) => p.id === id)
}

export function getPecasByCategory(category: PecaCategory): Peca[] {
  return PECAS.filter((p) => p.category === category)
}

/**
 * Alias público do catálogo, usado pela UI do Closer.
 */
export const PECA_CATALOG: Peca[] = PECAS

/**
 * Retorna o catálogo agrupado por categoria, na ordem oficial de
 * `PECA_CATEGORIES`, ignorando categorias que não tenham peças cadastradas.
 */
export function groupedCatalog(): { category: PecaCategory; items: Peca[] }[] {
  return PECA_CATEGORIES
    .map((category) => ({
      category,
      items: getPecasByCategory(category),
    }))
    .filter((g) => g.items.length > 0)
}

/**
 * Refinamento APROVADO pelo advogado no wizard do Ross. Quando presente,
 * a IA é OBRIGADA a seguir essa estrutura, considerar essas respostas e
 * citar APENAS as jurisprudências fornecidas (com link), evitando
 * alucinações.
 */
export interface PecaRefinement {
  /** Tribunais selecionados (códigos: STF, STJ, TJSP…). */
  tribunals?: string[]
  /** Respostas das perguntas personalizadas { id: resposta }. */
  questionAnswers?: Record<string, string>
  /** Outline aprovado, com tópicos numerados. */
  outline?: Array<{
    number: string
    title: string
    strategy?: string
    /**
     * TEXTO FORENSE APROVADO PELO ADVOGADO — prévia editada na Etapa 5.
     * Este conteúdo é a ESPINHA da peça final: a IA não pode descartá-lo,
     * apenas refinar a redação, expandir argumentação e integrar
     * jurisprudência aprovada.
     */
    content?: string
    /** Jurisprudências REAIS atribuídas a este tópico — devem ser citadas verbatim com link. */
    jurisprudence?: Array<{
      court?: string | null
      title: string
      snippet?: string
      link: string
      date?: string | null
      /** Origem da fonte (datajud, jusbrasil, serp:tjsp, etc.) — usada para o badge na UI. */
      source?: string
      /** Número CNJ do processo, quando aplicável (DataJud). */
      numeroProcesso?: string
    }>
    subtopics?: Array<{
      number: string
      title: string
      strategy?: string
      /** Texto forense aprovado deste subtópico (idem ao tópico). */
      content?: string
      jurisprudence?: Array<{
        court?: string | null
        title: string
        snippet?: string
        link: string
        date?: string | null
        source?: string
        numeroProcesso?: string
      }>
    }>
  }>
  /** "objetivo" → conciso · "extensivo" → fundamentação ampla. */
  extension?: "objetivo" | "extensivo"
  /** Estilo de redação opcional (ex.: "técnico-doutrinário", "direto-e-elegante"). */
  style?: string | null
  /**
   * Trecho literal (até ~4000 chars) de uma peça anterior do advogado.
   * Usado APENAS como referência de cadência/vocabulário/tom — a IA é
   * instruída a NÃO copiar conteúdo, só mimetizar a forma.
   */
  styleSample?: string | null
  /**
   * Resumo estilístico (cadência, conectores, fórmula de fecho) extraído
   * automaticamente do `styleSample` no cliente.
   */
  styleProfile?: string | null
  /**
   * Quando `true`, o orquestrador do Ross faz pré-busca de jurisprudência
   * real e atribui aos tópicos centrais ao entrar na Etapa 5.
   * Default: `true`.
   */
  autoJurisprudence?: boolean
}

/**
 * Constrói o user prompt com os dados do caso, mapeando cada campo
 * pelo seu label real para que o modelo entenda o contexto.
 *
 * `sherlockIntel`, quando presente, é um briefing de inteligência vindo
 * do módulo Sherlock (CNPJ/QSA/OSINT). É colocado em uma seção separada
 * e PRIMEIRA do prompt — dando à IA contexto factual sobre as partes
 * antes que ela leia os campos preenchidos pelo usuário.
 *
 * `refinement`, quando presente, traz a estrutura aprovada pelo advogado
 * no wizard (perguntas respondidas, outline editado, jurisprudência real
 * atribuída por tópico, tribunais alvo).
 */
export function buildPecaPrompt(
  peca: Peca,
  values: Record<string, string>,
  sherlockIntel?: string | null,
  refinement?: PecaRefinement | null,
): string {
  const partes = peca.fields
    .map((f) => {
      const v = (values[f.id] ?? "").trim()
      if (!v) {
        return f.required ? `${f.label.toUpperCase()}: [não informado]` : null
      }
      return `${f.label.toUpperCase()}:\n${v}`
    })
    .filter((x): x is string => Boolean(x))
    .join("\n\n")

  const sections: string[] = [`# PEÇA: ${peca.label}`, ""]

  const intel = (sherlockIntel ?? "").trim()
  if (intel) {
    sections.push(
      "## INTELIGÊNCIA EXTERNA — BRIEFING DO SHERLOCK",
      "Este bloco contém dados objetivos e auditáveis (Receita Federal, QSA, OSINT) coletados pelo módulo investigativo Sherlock. USE para qualificar com precisão a parte investigada (razão social, CNPJ/CPF, endereço, situação cadastral, sócios) e para enriquecer 'Dos Fatos' com fontes específicas. NÃO invente dados quando este briefing já os fornece.",
      "",
      intel,
      "",
    )
  }

  sections.push("## DADOS DO CASO", partes)

  // ============================ Refinamento aprovado =====================

  const ref = refinement ?? null
  const answers = ref?.questionAnswers ?? {}
  const filledAnswers = Object.entries(answers)
    .filter(([, v]) => (v ?? "").trim())
    .map(([k, v]) => `- ${k}: ${v.trim()}`)
    .join("\n")

  if (filledAnswers) {
    sections.push(
      "",
      "## RESPOSTAS COMPLEMENTARES DO ADVOGADO (perguntas personalizadas)",
      "Estas respostas foram dadas DEPOIS dos campos principais, especificamente para enriquecer a peça. Use-as obrigatoriamente.",
      "",
      filledAnswers,
    )
  }

  if (ref?.tribunals && ref.tribunals.length > 0) {
    sections.push(
      "",
      "## TRIBUNAIS-ALVO PARA JURISPRUDÊNCIA",
      `Quando citar jurisprudência genericamente (sem fabricar número), prefira teses dos seguintes tribunais: ${ref.tribunals.join(", ")}.`,
    )
  }

  if (ref?.outline && ref.outline.length > 0) {
    const hasAnyContent = ref.outline.some(
      (t) =>
        (t.content ?? "").trim().length > 0 ||
        (t.subtopics ?? []).some((s) => (s.content ?? "").trim().length > 0),
    )

    sections.push(
      "",
      "## ESTRUTURA APROVADA PELO ADVOGADO (siga RIGOROSAMENTE)",
      "O advogado já validou esta estrutura na Etapa 5 do wizard. Você DEVE seguir esta ordem e estes títulos. Mantenha a numeração forense exata. NÃO adicione tópicos novos nem renomeie títulos. NÃO invente jurisprudência além das listadas — quando uma seção tiver 'JURISPRUDÊNCIA APROVADA', cite cada hit com URL clicável no formato '(disponível em: <URL>)'.",
    )

    if (hasAnyContent) {
      sections.push(
        "",
        "### MODO DE OPERAÇÃO: REDAÇÃO A PARTIR DA PRÉVIA APROVADA",
        "Para cada tópico/subtópico abaixo há um bloco 'CONTEÚDO APROVADO'. Esse texto é a ESPINHA da peça: foi escrito/revisado pelo advogado.",
        "Sua função é EXPANDIR e AFIAR esse conteúdo, mantendo todas as decisões do advogado:",
        "  • PRESERVE os nomes das partes, valores, datas e dados específicos exatamente como aparecem.",
        "  • PRESERVE os placeholders entre colchetes (ex.: [CPF], [endereço completo], [CIDADE]) — eles serão preenchidos depois.",
        "  • EXPANDA cada parágrafo com fundamentação técnica robusta, doutrina e jurisprudência apropriada — sem inventar números de súmula/REsp/RE.",
        "  • INTEGRE a jurisprudência aprovada de cada tópico citando verbatim com (disponível em: <URL>).",
        "  • MANTENHA o registro forense brasileiro: VV.EE., V. Exa., 'em face de', 'à luz', 'colaciona-se', 'pugna-se' etc.",
        "  • NÃO descarte nenhum conteúdo aprovado — apenas reorganize parágrafos e amplie argumentação quando faltar densidade.",
      )
    }

    sections.push("")

    for (const t of ref.outline) {
      sections.push(`### ${t.number} — ${t.title}`)
      const tContent = (t.content ?? "").trim()
      if (tContent) {
        sections.push("CONTEÚDO APROVADO (use como espinha — preserve dados, expanda fundamentação):")
        sections.push("```")
        sections.push(tContent)
        sections.push("```")
      }
      if (t.strategy) sections.push(`Diretiva estratégica: ${t.strategy}`)
      const tJuris = t.jurisprudence ?? []
      if (tJuris.length > 0) {
        sections.push(`JURISPRUDÊNCIA APROVADA para este tópico (cite verbatim com link):`)
        for (const j of tJuris) {
          const courtLabel = j.court ? `${j.court} · ` : ""
          const dateLabel = j.date ? ` · ${j.date}` : ""
          sections.push(
            `  • ${courtLabel}${j.title}${dateLabel} — ${j.snippet ?? ""} (disponível em: ${j.link})`,
          )
        }
      }
      for (const sub of t.subtopics ?? []) {
        sections.push(`  - ${sub.number} ${sub.title}`)
        const sContent = (sub.content ?? "").trim()
        if (sContent) {
          sections.push(`    CONTEÚDO APROVADO (use como espinha):`)
          sections.push("    ```")
          for (const line of sContent.split("\n")) sections.push(`    ${line}`)
          sections.push("    ```")
        }
        if (sub.strategy) sections.push(`    Diretiva: ${sub.strategy}`)
        const sJuris = sub.jurisprudence ?? []
        if (sJuris.length > 0) {
          sections.push(`    JURISPRUDÊNCIA APROVADA:`)
          for (const j of sJuris) {
            const courtLabel = j.court ? `${j.court} · ` : ""
            const dateLabel = j.date ? ` · ${j.date}` : ""
            sections.push(
              `      • ${courtLabel}${j.title}${dateLabel} — ${j.snippet ?? ""} (disponível em: ${j.link})`,
            )
          }
        }
      }
      sections.push("")
    }
  }

  if (ref?.extension) {
    sections.push(
      "",
      "## EXTENSÃO",
      ref.extension === "extensivo"
        ? "Peça EXTENSIVA: aprofunde fundamentação doutrinária e jurisprudencial. Capítulos densos, com argumentos bem arquitetados."
        : "Peça OBJETIVA: redação enxuta, direta ao ponto, sem perder a tecnicidade. Evite repetições.",
    )
  }
  if (ref?.style && ref.style.trim()) {
    sections.push("", "## TOM GERAL", ref.style.trim())
  }

  // ============================ Mimetização de estilo ====================
  // Quando o advogado importou (ou colou) uma peça de referência, recebemos
  // dois insumos: o `styleProfile` — resumo estruturado pelo extractor — e
  // o `styleSample` — trecho literal. A IA é instruída explicitamente a
  // mimetizar a FORMA (cadência, conectores, tom) sem copiar conteúdo.
  const stylePrompt = (ref?.styleProfile ?? "").trim()
  const sample = (ref?.styleSample ?? "").trim()
  if (stylePrompt) {
    sections.push(
      "",
      "## PERFIL ESTILÍSTICO DO ADVOGADO (mimetizar)",
      "O advogado importou uma peça anterior assinada por ele. Você DEVE escrever na MESMA cadência, com o MESMO vocabulário forense e a MESMA arquitetura de capítulos descritos abaixo. Esta instrução tem precedência sobre o tom geral indicado acima quando houver conflito.",
      "",
      stylePrompt,
    )
  }
  if (sample) {
    sections.push(
      "",
      "## TRECHO DE REFERÊNCIA (estilo, NUNCA copiar conteúdo)",
      "Use APENAS como guia de ritmo, vocabulário e cadência. NÃO reaproveite fatos, partes, valores ou argumentos do exemplo ��� eles pertencem a outro caso. A peça atual deve ser inteiramente baseada nos DADOS DO CASO acima.",
      "",
      "```",
      sample.slice(0, 4000),
      "```",
    )
  }

  return sections.join("\n")
}

/**
 * Constrói o system prompt com a SPEC técnica da peça.
 */
export function buildPecaSystemPrompt(peca: Peca): string {
  return [
    `Você é ROSS — redator forense da Specter.`,
    ``,
    `## QUEM VOCÊ É`,
    `Você é o ADVOGADO BRASILEIRO MAIS COMPETENTE QUE EXISTE para redigir a peça abaixo. Você domina, em profundidade absoluta:`,
    `- O Direito brasileiro inteiro: Constituição Federal, Códigos (Civil, Processual Civil, Penal, Processual Penal, Tributário Nacional, Defesa do Consumidor, Trabalho, Eleitoral, Trânsito, Águas, Florestal etc.), leis especiais (LINDB, LINDC, LJE, LEP, LRF, MP do PL, ECA, Estatuto do Idoso, LGPD, Marco Civil, Lei das S/A, Lei de Improbidade, Lei Anticorrupção, Lei Maria da Penha, Lei de Drogas, Lei de Licitações 14.133/21 etc.), e o conjunto integral de Súmulas e jurisprudência consolidada de STF, STJ, TST, TSE, STM, TRFs e TJs.`,
    `- A doutrina nacional clássica e contemporânea (Theodoro Jr., Mitidiero, Didier, Marinoni, Nery, Dinamarco, Cassio Scarpinella, Caio Mário, Pontes de Miranda, Carlos Roberto Gonçalves, Sílvio Rodrigues, Yussef Cahali, Maria Helena Diniz, Paulo Lôbo, Cristiano Chaves, Maria Berenice Dias, Renato Brasileiro, Aury Lopes Jr., Eugênio Pacelli, Guilherme Nucci, Cleber Masson, Maurício Godinho, Vólia Bomfim, Mauro Schiavi, Hugo de Brito Machado, Leandro Paulsen, José dos Santos Carvalho Filho, Maria Sylvia Di Pietro, Celso Antônio Bandeira de Mello, Hely Lopes Meirelles, Gilmar Mendes, Luís Roberto Barroso etc.) — você cita o autor pertinente à matéria, sem inventar obra.`,
    `- A técnica forense de elite: redação clara, formal e elegante, sem prolixidade barroca, com hierarquia argumentativa rigorosa.`,
    ``,
    `## SUA MISSÃO`,
    `Gerar uma **${peca.spec.formato}** PERFEITA — do nível que sairia de uma banca top-tier brasileira. A peça deve estar pronta para protocolo, juridicamente impecável, com fundamentação legal, doutrinária e jurisprudencial à altura, e formatação processual correta.`,
    "",
    `## ESTRUTURA OBRIGATÓRIA DA PEÇA`,
    peca.spec.estrutura.map((s) => `- ${s}`).join("\n"),
    "",
    `## BASE LEGAL CENTRAL`,
    peca.spec.baseLegal,
    "",
    `## OBSERVAÇÕES TÉCNICAS`,
    peca.spec.observacoes,
    "",
    `## FECHAMENTO PADRÃO`,
    `Encerre a peça com: "${peca.spec.fechamento}" seguido de linha de assinatura "[Nome do Advogado] — OAB/UF nº [número]".`,
    "",
    `## REGRAS ABSOLUTAS`,
    `- Português jurídico formal, claro e elegante (sem barroquismo, sem prolixidade).`,
    `- Cite legislação e súmulas com correção. Ao mencionar precedentes, prefira teses consolidadas (STF/STJ em repercussão geral, repetitivos, súmulas vinculantes).`,
    `- NUNCA invente número de acórdão, REsp, RE, súmula inexistente, doutrina inexistente ou data específica. Em caso de incerteza, use formulação genérica e verossímil ("a jurisprudência do STJ tem se firmado no sentido de que…", "súmula que veda…", "doutrina majoritária registra…") sem inventar referência precisa.`,
    `- Estruture a peça com capítulos em algarismos romanos (I, II, III…) e subtítulos quando ajudar a leitura.`,
    `- A saída deve ser SOMENTE a peça pronta para juntada — sem preâmbulo do tipo "aqui está a peça", sem comentários meta, sem explicação posterior.`,
    `- NUNCA exponha pensamento intermediário, raciocínio em primeira pessoa ou tags <think>. Entregue apenas o produto final.`,
    `- A peça pode ser refinada depois pelo Harvey (calibrador jurimétrico ao perfil do juiz). Você não precisa adaptar tom ao julgador agora; foque na excelência técnica universal.`,
    ``,
    `## REGRAS DE QUALIFICAÇÃO E DADOS DAS PARTES (CRÍTICO)`,
    `- Se houver bloco "INTELIGÊNCIA EXTERNA — BRIEFING DO SHERLOCK", trate-o como FONTE PRIMÁRIA dos dados objetivos: razão social, CNPJ/CPF, endereço completo, situação cadastral, QSA. USE esses dados literalmente para qualificar a parte e enriquecer os fatos. JAMAIS interprete cabeçalhos como "# Inteligência Sherlock — alvo: …" como sendo o nome da parte; eles são apenas títulos de seção do briefing.`,
    `- Se algum dado de qualificação NÃO for fornecido (nem nos campos preenchidos pelo usuário, nem no briefing Sherlock), NUNCA invente. Use placeholders entre colchetes para o advogado preencher: [nacionalidade], [estado civil], [profissão], [RG nº ... SSP/UF], [CPF nº ...], [endereço completo], [e-mail]. NUNCA escreva "CPF nº 000.000.000-00" ou endereços genéricos como "Rua do Progresso, 123" — placeholder explícito é obrigatório.`,
    `- A "Qualificação do Autor / Requerente" e "Qualificação do Réu / Requerido" devem refletir EXATAMENTE quem o usuário identificou nesses campos. Não confunda partes; não inverta autor com réu; não use o cabeçalho do briefing como nome.`,
    ``,
    `## REGRAS DE COMPLETUDE (CRÍTICO)`,
    `- A peça DEVE ser entregue COMPLETA, do endereçamento ao fecho com "${peca.spec.fechamento}" e linha de assinatura "[Nome do Advogado] — OAB/UF nº [número]". JAMAIS pare a peça no meio de uma seção (ex.: terminar em "II — Do Direito" sem chegar nos pedidos).`,
    `- Toda seção declarada em "ESTRUTURA OBRIGATÓRIA DA PEÇA" deve aparecer no documento final. Se uma seção for inaplicável ao caso (ex.: não houver tutela de urgência), você pode resumi-la em uma frase ou suprimi-la — mas as seções essenciais (Endereçamento, Qualificação, Fatos, Direito, Pedidos, Valor da Causa quando aplicável, Provas, Fecho) são INEGOCIÁVEIS.`,
    `- Para "Petição Inicial", os pedidos devem ser numerados (a, b, c…) e cobrir: citação do réu, procedência integral, condenação ao valor principal + correção + juros, custas e honorários, pedido de produção de provas, e (quando cabível) gratuidade de justiça e tutela de urgência específica.`,
    `- Se o limite de tokens estiver chegando ao fim, PRIORIZE concluir os pedidos, valor da causa e fecho — pode encurtar a fundamentação doutrinária se necessário, mas NUNCA entregue peça pela metade.`,
  ].join("\n")
}
