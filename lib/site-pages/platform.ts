/**
 * Catálogo das páginas de produto Specter — uma por módulo.
 *
 * Cada entrada alimenta a rota dinâmica /plataforma/[modulo] e o footer.
 * O texto é institucional: nada de stack interna, nada de provedor de IA,
 * nada de modelo. Foco em o que a banca recebe.
 */

export type PlatformCapability = {
  title: string
  description: string
}

export type PlatformStep = {
  number: string
  title: string
  description: string
}

export type PlatformModule = {
  slug: string
  numeral: string
  name: string
  /** Eyebrow que aparece acima do título no hero. */
  category: string
  /** Tagline curta, exibida em cards e mega-menu. */
  tagline: string
  /** Dois pedaços do título do hero: o segundo vai em itálico/cor secundária. */
  heroTitle: string
  heroHighlight: string
  /** Subtítulo do hero (1 frase). */
  heroDescription: string
  /** Parágrafo de abertura logo após o hero. */
  intro: string
  capabilities: PlatformCapability[]
  workflow: PlatformStep[]
  /** Atributos curtos que aparecem como "spec sheet". */
  specs: { label: string; value: string }[]
}

export const PLATFORM_MODULES: PlatformModule[] = [
  {
    slug: "ross",
    numeral: "I",
    name: "Ross",
    category: "Redator forense",
    tagline: "Da inicial ao recurso especial — em padrão pericial.",
    heroTitle: "A peça perfeita,",
    heroHighlight: "do jeito que o expert escreveria.",
    heroDescription:
      "Catálogo de 71 peças processuais, com fundamentação técnica e jurisprudência clicável de fontes oficiais.",
    intro:
      "Ross é o redator forense da Specter. Da petição inicial ao recurso especial, cada peça nasce em padrão pericial — com qualificação, fatos, fundamentos, pedidos e valor da causa estruturados como um expert da área redigiria. Nada de modelo genérico colado: cada peça é singular ao caso, à comarca, ao juízo e à tese.",
    capabilities: [
      {
        title: "71 peças no catálogo",
        description:
          "Cível, Recursos, Trabalhista, Penal, Tributário, Família, Consumidor, Previdenciário, Empresarial e Imobiliário, Extrajudicial, Contratos e Procurações.",
      },
      {
        title: "Jurisprudência clicável",
        description:
          "Cada precedente citado vem com link direto à fonte oficial — STF, STJ, TST, TJs e tribunais regionais. Sem alucinação, sem inventar acórdão.",
      },
      {
        title: "Memória do escritório",
        description:
          "Ross aprende o tom e os padrões da banca a cada peça aprovada. Quanto mais o escritório usa, mais a saída fica indistinguível do trabalho do sócio.",
      },
    ],
    workflow: [
      {
        number: "01",
        title: "Catálogo",
        description: "Escolha a peça exata — estrutura, base legal e tom mudam.",
      },
      {
        number: "02",
        title: "Fatos",
        description: "Traga o caso. Cole documentos, descreva o problema.",
      },
      {
        number: "03",
        title: "Tribunais",
        description: "Defina os tribunais alvo. Ross calibra a jurisprudência.",
      },
      {
        number: "04",
        title: "Acareação",
        description: "Responda às perguntas técnicas que o caso exige.",
      },
      {
        number: "05",
        title: "Revisão",
        description: "Receba a estrutura e refine antes do download.",
      },
    ],
    specs: [
      { label: "Peças no catálogo", value: "71" },
      { label: "Áreas cobertas", value: "12" },
      { label: "Fontes de jurisprudência", value: "Oficiais" },
      { label: "Saída", value: ".docx · .pdf" },
    ],
  },
  {
    slug: "harvey",
    numeral: "II",
    name: "Harvey",
    category: "Calibrador jurimétrico",
    tagline: "Análise preditiva do magistrado. A peça vestida ao DNA do julgador.",
    heroTitle: "A peça do Ross,",
    heroHighlight: "vestida para quem vai julgar.",
    heroDescription:
      "Pesquisa profunda do magistrado e refino tático da peça à luz dos achados — em cinco dimensões investigadas em tempo real.",
    intro:
      "Harvey é o calibrador jurimétrico da Specter. A peça do Ross sai tecnicamente impecável — Harvey faz dela uma peça vencedora para aquele juiz, naquela vara, naquela comarca. Cinco dimensões investigadas em paralelo, cruzadas com o histórico decisório do magistrado, devolvem um Dashboard de Combate, peça refinada e veredito tático.",
    capabilities: [
      {
        title: "Cinco dimensões em paralelo",
        description:
          "Perfil jurídico e ideológico, performance e fluxo do gabinete, termômetro de rigor e reversibilidade, radar de manias processuais e produção intelectual.",
      },
      {
        title: "Dashboard de combate",
        description:
          "Súmulas-escudo, doutrina de estimação, viés decisório, taxa de reforma e gatilhos de convencimento — visíveis antes do protocolo.",
      },
      {
        title: "Veredito tático",
        description:
          "Não é uma peça nova: é a peça do Ross com cirurgias finas para alinhar à mentalidade do julgador, sem perder a tese.",
      },
    ],
    workflow: [
      {
        number: "01",
        title: "Peça-base",
        description: "Cole a peça do Ross ou inicie do zero.",
      },
      {
        number: "02",
        title: "Magistrado",
        description: "Informe o juiz, vara e matéria.",
      },
      {
        number: "03",
        title: "Pesquisa profunda",
        description:
          "Acompanhe as cinco dimensões investigadas em tempo real.",
      },
      {
        number: "04",
        title: "Refino",
        description: "Receba a peça calibrada com o veredito tático.",
      },
    ],
    specs: [
      { label: "Dimensões investigadas", value: "5" },
      { label: "Tempo médio de análise", value: "< 4 min" },
      { label: "Saídas", value: "Peça + dossiê + veredito" },
      { label: "Fontes", value: "Públicas e auditáveis" },
    ],
  },
  {
    slug: "louis",
    numeral: "III",
    name: "Louis",
    category: "Perícia contábil",
    tagline: "Cálculos jurídicos com fundamentação legal e memória analítica.",
    heroTitle: "Perícia contábil com",
    heroHighlight: "precisão de centavos.",
    heroDescription:
      "Cálculos jurídicos com fundamentação legal e memória analítica pronta para protocolar.",
    intro:
      "Louis é o calculista forense da Specter. Cobre cálculos cíveis, trabalhistas, previdenciários, bancários e revisionais com fundamentação legal explícita e memória analítica auditável — pronta para o juízo, sem planilha, sem retrabalho, sem incidente de liquidação.",
    capabilities: [
      {
        title: "Civil & Contratos",
        description:
          "Correção de valores, aluguel, pensão alimentícia, divórcio. Atualização ano a ano com índice apropriado.",
      },
      {
        title: "Trabalhista & Previdenciário",
        description:
          "Verbas rescisórias completas, FGTS com tese de revisão pelo IPCA contra TR, INSS com EC 113/21.",
      },
      {
        title: "Bancário & Financeiro",
        description:
          "PASEP, RMC e RCC, superendividamento, revisional. Memória detalhada com base legal.",
      },
    ],
    workflow: [
      {
        number: "01",
        title: "Tipo de cálculo",
        description: "Escolha o módulo — cada um tem regras próprias.",
      },
      {
        number: "02",
        title: "Parâmetros",
        description: "Informe valores, períodos e índices aplicáveis.",
      },
      {
        number: "03",
        title: "Cálculo",
        description: "Louis aplica a fundamentação legal e gera memória.",
      },
      {
        number: "04",
        title: "Protocolo",
        description: "Baixe a memória analítica em PDF, pronta para juntada.",
      },
    ],
    specs: [
      { label: "Módulos especializados", value: "13+" },
      { label: "Índices oficiais", value: "IPCA · IGP-M · INPC · Selic · TR" },
      { label: "Saída", value: "Memória analítica .pdf" },
      { label: "Auditável", value: "Linha a linha" },
    ],
  },
  {
    slug: "saul",
    numeral: "IV",
    name: "Saul",
    category: "Inteligência sensorial",
    tagline: "Transcrição forense de audiências cruzada com o processo.",
    heroTitle: "Os ouvidos absolutos da sua",
    heroHighlight: "acareação.",
    heroDescription:
      "Transcrição precisa de audiências e depoimentos cruzada com os documentos do processo. Mapa de contradições, hesitações e perguntas de acareação.",
    intro:
      "Saul é a inteligência sensorial da Specter. Captura áudio ao vivo ou recebe arquivo gravado, transcreve com precisão profissional, identifica oradores e cruza cada fala com os documentos do processo — devolvendo um mapa de contradições, hesitações e alertas de risco, mais um conjunto de perguntas de acareação prontas para a audiência.",
    capabilities: [
      {
        title: "Captura ao vivo ou gravada",
        description:
          "Microfone do navegador para audiência em tempo real ou upload de arquivos para análise pós-evento.",
      },
      {
        title: "Mapa de contradições",
        description:
          "Cruza cada fala com cláusulas, depoimentos anteriores e contratos juntados. Aponta onde a história não fecha.",
      },
      {
        title: "Acareação pronta",
        description:
          "Recebe a lista de perguntas técnicas que travam o depoente sobre os pontos contraditórios — antes da audiência.",
      },
    ],
    workflow: [
      {
        number: "01",
        title: "Modo de captura",
        description: "Ao vivo (microfone) ou áudio gravado (arquivo).",
      },
      {
        number: "02",
        title: "Documentos",
        description: "Anexe contratos, depoimentos e provas do processo.",
      },
      {
        number: "03",
        title: "Análise",
        description: "Saul transcreve, cruza e aponta contradições.",
      },
      {
        number: "04",
        title: "Acareação",
        description: "Receba o roteiro tático para a audiência.",
      },
    ],
    specs: [
      { label: "Idioma principal", value: "pt-BR" },
      { label: "Captura", value: "Ao vivo · Arquivo" },
      { label: "Saída", value: "Transcrição + acareação" },
      { label: "Privacidade", value: "Áudio descartado após análise" },
    ],
  },
  {
    slug: "sherlock",
    numeral: "V",
    name: "Sherlock",
    category: "Inteligência investigativa",
    tagline: "Investigação patrimonial e busca de devedor em rede.",
    heroTitle: "Localiza ativos.",
    heroHighlight: "Desnuda o devedor.",
    heroDescription:
      "Inteligência investigativa e busca patrimonial. Cruzamento de fontes públicas e auditáveis para CNPJ, CPF e razão social.",
    intro:
      "Sherlock é a unidade de inteligência investigativa e busca patrimonial da Specter. Recebe um alvo (CNPJ, CPF ou nome), cruza fontes públicas e auditáveis e devolve um dossiê com QSA completo, detecção de laranja, vínculos societários, indícios de fraude à execução e radar de ativos — sempre com cadeia de custódia da prova.",
    capabilities: [
      {
        title: "Pessoa jurídica",
        description:
          "QSA completo, situação cadastral, vínculos societários, capital social, atividades, alterações contratuais e detecção de laranja.",
      },
      {
        title: "Pessoa física",
        description:
          "Validação oficial, cruzamento OSINT em fontes abertas e radar de ativos. Dados cadastrais sigilosos exigem ofício judicial.",
      },
      {
        title: "Cadeia de custódia",
        description:
          "Toda coleta é pública, gratuita e auditável. Cada fato vem com a fonte e o timestamp, prontos para juntada como prova.",
      },
    ],
    workflow: [
      {
        number: "01",
        title: "Alvo",
        description: "CNPJ, CPF ou razão social do investigado.",
      },
      {
        number: "02",
        title: "Objetivo",
        description: "Diga o que procura — execução, due diligence, recuperação.",
      },
      {
        number: "03",
        title: "Varredura",
        description: "Sherlock cruza fontes em paralelo em segundos.",
      },
      {
        number: "04",
        title: "Dossiê",
        description: "Receba relatório auditável com cadeia de custódia.",
      },
    ],
    specs: [
      { label: "Fontes consultadas", value: "Públicas e oficiais" },
      { label: "Saída", value: "Dossiê PDF auditável" },
      { label: "Cadeia de custódia", value: "Por fato" },
      { label: "Conformidade", value: "LGPD" },
    ],
  },
  {
    slug: "architect",
    numeral: "VI",
    name: "Architect",
    category: "Sites institucionais",
    tagline: "Sites institucionais para bancas, com SEO jurídico — em horas.",
    heroTitle: "Sites institucionais de",
    heroHighlight: "elite jurídica.",
    heroDescription:
      "Sites institucionais autocontidos e prontos para deploy. Layouts esculpidos por designers.",
    intro:
      "Architect entrega ao escritório um site institucional completo — autocontido, com SEO jurídico, copy editorial em padrão de banca e templates esculpidos por designers. Em horas, a banca tem presença digital coerente com a qualidade do trabalho jurídico que entrega.",
    capabilities: [
      {
        title: "Templates de elite",
        description:
          "Boutique Clássico, Litigation Power e variantes editoriais. Atemporais, serifados, sem clichê.",
      },
      {
        title: "Copy institucional",
        description:
          "Texto em tom editorial — nada de chavão, nada de superlativo barato. Ajuste em pontos finos.",
      },
      {
        title: "Pronto para deploy",
        description:
          "Site autocontido. Publica direto, sem dependência de servidor próprio, com domínio do escritório.",
      },
    ],
    workflow: [
      {
        number: "01",
        title: "Template",
        description: "Escolha o visual que combina com a banca.",
      },
      {
        number: "02",
        title: "Banca",
        description: "Descreva sócios, áreas e diferenciais.",
      },
      {
        number: "03",
        title: "Refino",
        description: "Ajuste copy, fotos e seções no editor.",
      },
      {
        number: "04",
        title: "Publicar",
        description: "Site no ar com domínio próprio.",
      },
    ],
    specs: [
      { label: "Templates premium", value: "Curados" },
      { label: "Tempo até publicação", value: "Horas" },
      { label: "Domínio", value: "Próprio" },
      { label: "SEO jurídico", value: "Incluído" },
    ],
  },
  {
    slug: "donna",
    numeral: "VII",
    name: "Donna",
    category: "Hub do escritório",
    tagline: "Workflows, prazos, audiências e CRM. A memória da banca.",
    heroTitle: "A memória do",
    heroHighlight: "seu escritório.",
    heroDescription:
      "Workflows vivos, prazos processuais, agenda de audiências, aniversários de clientes e CRM — em um único caderno persistido e cruzado em tempo real.",
    intro:
      "Donna é a secretária inteligente da Specter. Mantém em ordem o que sua equipe esquece: workflows ativos, prazos críticos das próximas 72 horas, audiências da semana, datas-chave dos clientes e o histórico de cada caso. Tudo o que uma secretária guardaria de cabeça — agora persistido, cruzado e entregue em forma de briefing matinal.",
    capabilities: [
      {
        title: "Briefing matinal",
        description:
          "Os prazos críticos, as audiências da semana e os aniversários dos clientes em uma única tela, ao abrir o dia.",
      },
      {
        title: "Workflows vivos",
        description:
          "Cada caso vira um caderno com itens, datas e responsáveis. Donna acompanha o status e alerta antes do prazo virar.",
      },
      {
        title: "CRM jurídico",
        description:
          "Clientes, contatos e histórico de relacionamento — com lembrete automático 14 dias antes de cada aniversário.",
      },
    ],
    workflow: [
      {
        number: "01",
        title: "Workflow",
        description: "Crie um caderno por caso, com prazos e responsáveis.",
      },
      {
        number: "02",
        title: "Itens",
        description: "Adicione tarefas, audiências, prazos e contatos.",
      },
      {
        number: "03",
        title: "Briefing",
        description: "Receba o resumo do dia ao abrir o painel.",
      },
      {
        number: "04",
        title: "Alertas",
        description: "Donna avisa antes do prazo virar, do cliente esperar.",
      },
    ],
    specs: [
      { label: "Briefing", value: "Diário" },
      { label: "Prazos críticos", value: "Próximas 72h" },
      { label: "Aniversários", value: "Próximos 14 dias" },
      { label: "CRM", value: "Por cliente" },
    ],
  },
  {
    slug: "conselho",
    numeral: "VIII",
    name: "Conselho",
    category: "Orquestrador",
    tagline: "Sete agentes. Uma única banca.",
    heroTitle: "Os sete agentes,",
    heroHighlight: "em uma só voz.",
    heroDescription:
      "Conselho orquestra Ross, Harvey, Louis, Saul, Sherlock, Architect e Donna em um único pedido. Pesquisa, executa e revisa.",
    intro:
      "O Conselho é a inteligência de coordenação da Specter. Recebe um pedido jurídico complexo e decide quais agentes acionar, em que ordem, e como costurar os achados em um produto final coerente — uma peça, um dossiê, uma estratégia. O advogado descreve o problema; o Conselho entrega a solução.",
    capabilities: [
      {
        title: "Coordenação automática",
        description:
          "Um pedido, múltiplos agentes. Conselho roteia o trabalho e devolve a saída consolidada.",
      },
      {
        title: "Pesquisa, executa, revisa",
        description:
          "Cada agente é especialista. Conselho garante que nada se perde no caminho — e nada é entregue sem revisão.",
      },
      {
        title: "Memória do caso",
        description:
          "Tudo o que foi descoberto e produzido fica disponível para os próximos pedidos do mesmo processo.",
      },
    ],
    workflow: [
      {
        number: "01",
        title: "Pedido",
        description: "Descreva o problema em linguagem natural.",
      },
      {
        number: "02",
        title: "Plano",
        description: "Conselho propõe quais agentes vão atuar.",
      },
      {
        number: "03",
        title: "Execução",
        description: "Os agentes operam em paralelo quando possível.",
      },
      {
        number: "04",
        title: "Entrega",
        description: "Saída consolidada, com auditoria por agente.",
      },
    ],
    specs: [
      { label: "Agentes orquestrados", value: "Sete" },
      { label: "Modo", value: "Conversacional" },
      { label: "Auditoria", value: "Por agente" },
      { label: "Memória", value: "Por caso" },
    ],
  },
]

export function getPlatformModule(slug: string): PlatformModule | undefined {
  return PLATFORM_MODULES.find((m) => m.slug === slug)
}
