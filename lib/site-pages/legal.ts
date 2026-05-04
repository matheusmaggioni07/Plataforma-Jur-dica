/**
 * Conteúdo das quatro páginas jurídicas do Specter:
 *  - termos-de-uso
 *  - privacidade
 *  - lgpd
 *  - conformidade-oab
 *
 * Cada documento é estruturado em seções que viram um sumário lateral
 * (igual ao Harvey/Privacy Policy) e renderizam corpo em prosa serif/sans
 * com a mesma estética cream/ink/gold do Specter.
 *
 * Importante: este conteúdo é institucional e não substitui assessoria
 * jurídica formal. As datas seguem o ano corrente (5/4/2026) para que
 * pareçam vivos.
 */

export type LegalSection = {
  id: string
  title: string
  paragraphs: string[]
  /**
   * Lista opcional de bullets para encerrar a seção (ex.: lista de
   * direitos do titular, lista de medidas de segurança).
   */
  bullets?: string[]
}

export type LegalDoc = {
  slug: string
  category: string
  title: string
  intro: string
  updatedAt: string
  sections: LegalSection[]
}

const today = "5 de abril de 2026"

export const legalDocs: Record<string, LegalDoc> = {
  "termos-de-uso": {
    slug: "termos-de-uso",
    category: "Jurídico",
    title: "Termos de Uso",
    updatedAt: today,
    intro:
      "Estes Termos de Uso regem o acesso e a utilização da plataforma Specter por escritórios de advocacia, departamentos jurídicos e profissionais habilitados perante a Ordem dos Advogados do Brasil. A aceitação destes Termos é condição indispensável para o uso da plataforma e ocorre no momento da criação de conta institucional.",
    sections: [
      {
        id: "objeto",
        title: "1. Objeto",
        paragraphs: [
          "A Specter é uma plataforma de inteligência jurídica destinada exclusivamente a profissionais e bancas de advocacia regularmente inscritos na OAB. A plataforma oferece módulos de redação de peças, pesquisa do magistrado, cálculo forense, transcrição de audiências, busca patrimonial, geração de sites institucionais e workspace de equipe.",
          "Os recursos disponibilizados configuram ferramentas de apoio à atividade advocatícia, não substituindo o juízo técnico do profissional habilitado. Toda peça, parecer, cálculo ou diligência produzido na plataforma deve ser revisado, validado e assinado pelo advogado responsável antes de qualquer protocolo, comunicação a cliente ou produção de efeito jurídico.",
        ],
      },
      {
        id: "elegibilidade",
        title: "2. Elegibilidade e cadastro",
        paragraphs: [
          "Somente pessoas físicas ou jurídicas regularmente inscritas na OAB podem manter conta ativa. O cadastro exige nome completo, e-mail profissional, número de inscrição e seccional, e está sujeito a validação prévia pela equipe da Specter.",
          "O usuário se compromete a manter os dados cadastrais atualizados e a comunicar imediatamente qualquer suspeita de uso indevido de suas credenciais. A Specter pode, a seu critério, recusar, suspender ou encerrar contas que descumpram os requisitos de elegibilidade ou que apresentem indícios de fraude, sem prejuízo das sanções legais cabíveis.",
        ],
      },
      {
        id: "uso-aceitavel",
        title: "3. Uso aceitável",
        paragraphs: [
          "É vedado utilizar a plataforma para fins ilícitos, contrários à ética profissional, em desacordo com o Código de Ética e Disciplina da OAB ou em violação a qualquer norma de propriedade intelectual.",
          "É expressamente proibido tentar contornar limites técnicos, fazer engenharia reversa, raspar conteúdo de forma automatizada, revender acesso, compartilhar credenciais com terceiros ou alimentar a plataforma com dados sigilosos sem autorização do respectivo cliente ou parte.",
        ],
      },
      {
        id: "propriedade-intelectual",
        title: "4. Propriedade intelectual",
        paragraphs: [
          "A marca Specter, o software, os layouts, a identidade visual e a documentação são de propriedade exclusiva da Specter Tecnologia Jurídica e estão protegidos pelas leis de propriedade intelectual aplicáveis. O usuário recebe licença pessoal, intransferível e revogável, restrita ao período de vigência da assinatura.",
          "Os conteúdos, peças e cálculos produzidos pelo usuário na plataforma permanecem de sua titularidade e responsabilidade. A Specter não reivindica direitos sobre o trabalho jurídico produzido pelas bancas usuárias.",
        ],
      },
      {
        id: "responsabilidades",
        title: "5. Responsabilidades",
        paragraphs: [
          "A Specter empenha esforços razoáveis para manter a plataforma disponível, segura e atualizada. Contudo, não há garantia de funcionamento ininterrupto, especialmente nos casos de manutenção programada, instabilidade de serviços de terceiros, eventos de força maior ou incidentes alheios ao controle da Specter.",
          "Em nenhuma hipótese a Specter responderá por lucros cessantes, danos indiretos, perda de oportunidade processual ou prejuízo decorrente de decisão tomada exclusivamente com base em conteúdo gerado pela plataforma sem revisão técnica do profissional habilitado.",
        ],
      },
      {
        id: "rescisao",
        title: "6. Rescisão",
        paragraphs: [
          "O usuário pode encerrar sua conta a qualquer tempo solicitando o cancelamento à equipe de suporte. A Specter pode rescindir o contrato em caso de descumprimento destes Termos, mediante comunicação prévia, salvo nas hipóteses de risco iminente à integridade da plataforma ou de terceiros, em que a suspensão pode ser imediata.",
          "Após a rescisão, os dados pessoais e processuais serão tratados conforme a Política de Privacidade, com observância dos prazos de retenção legais e da política de portabilidade.",
        ],
      },
      {
        id: "foro",
        title: "7. Lei aplicável e foro",
        paragraphs: [
          "Estes Termos são regidos pelas leis da República Federativa do Brasil. Fica eleito o foro da Comarca de Porto Alegre/RS para dirimir quaisquer controvérsias decorrentes deste instrumento, com renúncia expressa a qualquer outro, por mais privilegiado que seja.",
        ],
      },
    ],
  },

  privacidade: {
    slug: "privacidade",
    category: "Jurídico",
    title: "Política de Privacidade",
    updatedAt: today,
    intro:
      "Esta Política de Privacidade descreve como a Specter coleta, utiliza, compartilha e protege dados pessoais e dados profissionais de seus usuários, em conformidade com a Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018) e com as melhores práticas internacionais de governança de dados.",
    sections: [
      {
        id: "controlador",
        title: "1. Controlador e contato",
        paragraphs: [
          "A Specter Tecnologia Jurídica atua como controladora dos dados pessoais coletados no âmbito da plataforma. Quando o usuário trata, na plataforma, dados pessoais de seus próprios clientes ou de terceiros envolvidos em processos, a Specter atua como operadora, sob instruções do usuário-controlador.",
          "Encarregado de Proteção de Dados (DPO): privacidade@specter.legal. Solicitações relativas ao exercício de direitos do titular são respondidas em até 15 dias úteis a contar do recebimento.",
        ],
      },
      {
        id: "dados-coletados",
        title: "2. Dados coletados",
        paragraphs: [
          "A plataforma coleta as seguintes categorias de dados: dados de cadastro (nome, e-mail profissional, telefone, OAB e seccional, banca de origem), dados de uso (logs de acesso, endereço IP, dispositivo, identificador de sessão), dados de pagamento (quando aplicável, processados por subadquirente certificado PCI-DSS) e dados profissionais inseridos voluntariamente pelo usuário no curso da utilização dos módulos.",
          "Não coletamos categorias sensíveis de dados pessoais sem base legal expressa. Dados de processos sigilosos, segredo de justiça ou clientes do usuário permanecem sob domínio do próprio usuário e são tratados com isolamento lógico em ambiente exclusivo da banca.",
        ],
      },
      {
        id: "finalidades",
        title: "3. Finalidades de tratamento",
        paragraphs: [
          "Tratamos dados pessoais para: (i) viabilizar o cadastro e a autenticação na plataforma; (ii) prestar os serviços contratados; (iii) cumprir obrigações legais e regulatórias; (iv) prevenir fraudes e zelar pela segurança da plataforma; (v) aprimorar nossos serviços com base em métricas agregadas e anonimizadas; e (vi) comunicar atualizações relevantes ao titular.",
        ],
      },
      {
        id: "bases-legais",
        title: "4. Bases legais",
        paragraphs: [
          "As operações de tratamento adotam, conforme o caso, as seguintes bases legais previstas na LGPD: execução de contrato, cumprimento de obrigação legal ou regulatória, legítimo interesse devidamente balanceado, exercício regular de direitos e, quando estritamente necessário, consentimento específico e destacado do titular.",
        ],
      },
      {
        id: "compartilhamento",
        title: "5. Compartilhamento",
        paragraphs: [
          "Dados pessoais não são vendidos. Compartilhamos dados estritamente necessários com operadores qualificados, como provedor de hospedagem em território nacional, processador de pagamentos e ferramentas de observabilidade — todos sujeitos a contratos formais de tratamento de dados, cláusulas de confidencialidade e auditoria periódica.",
          "Compartilhamentos com autoridades públicas ocorrem somente mediante ordem judicial ou requisição legalmente fundamentada, com registro auditável e comunicação ao titular sempre que permitido.",
        ],
      },
      {
        id: "direitos",
        title: "6. Direitos do titular",
        paragraphs: [
          "O titular pode exercer, a qualquer tempo, mediante solicitação ao DPO, os seguintes direitos:",
        ],
        bullets: [
          "Confirmação da existência de tratamento e acesso aos dados.",
          "Correção de dados incompletos, inexatos ou desatualizados.",
          "Anonimização, bloqueio ou eliminação de dados desnecessários ou tratados em desconformidade com a LGPD.",
          "Portabilidade dos dados a outro fornecedor, observados os segredos comercial e industrial.",
          "Eliminação de dados tratados com base em consentimento.",
          "Informação sobre entidades públicas e privadas com as quais houve uso compartilhado de dados.",
          "Revogação do consentimento, nas hipóteses em que aplicável.",
          "Revisão de decisões tomadas unicamente com base em tratamento automatizado.",
        ],
      },
      {
        id: "retencao",
        title: "7. Retenção e eliminação",
        paragraphs: [
          "Os dados são retidos pelo período necessário ao cumprimento das finalidades, à observância de obrigações legais (notadamente prazos prescricionais cíveis e tributários) e à preservação de direitos em eventual processo judicial. Findo esse período, os dados são eliminados ou anonimizados de forma irreversível.",
        ],
      },
      {
        id: "seguranca",
        title: "8. Segurança da informação",
        paragraphs: [
          "Adotamos medidas técnicas e administrativas compatíveis com o estado da arte para proteger dados pessoais, incluindo:",
        ],
        bullets: [
          "Criptografia em trânsito (TLS 1.3) e em repouso (AES-256).",
          "Isolamento lógico por banca, com chaves dedicadas.",
          "Controle de acesso baseado em papéis e autenticação multifator.",
          "Trilha de auditoria imutável de todos os acessos e alterações.",
          "Programa contínuo de testes de segurança e gestão de vulnerabilidades.",
          "Plano formal de resposta a incidentes, com comunicação à ANPD e aos titulares no prazo legal.",
        ],
      },
      {
        id: "alteracoes",
        title: "9. Alterações desta política",
        paragraphs: [
          "Esta política pode ser atualizada para refletir mudanças regulatórias ou operacionais. Alterações materiais serão comunicadas com antecedência razoável pelos canais oficiais da plataforma. A versão vigente é sempre a publicada nesta página, com data de atualização indicada no topo.",
        ],
      },
    ],
  },

  lgpd: {
    slug: "lgpd",
    category: "Jurídico",
    title: "Conformidade LGPD",
    updatedAt: today,
    intro:
      "A Specter foi concebida desde o primeiro código com privacidade por desenho e por padrão. Esta página resume, em linguagem objetiva, como atendemos integralmente à Lei Geral de Proteção de Dados (Lei nº 13.709/2018) e como a sua banca pode se apoiar nessa estrutura para demonstrar conformidade perante reguladores e clientes.",
    sections: [
      {
        id: "estrutura",
        title: "1. Estrutura de governança",
        paragraphs: [
          "A governança de privacidade é coordenada por um Encarregado de Proteção de Dados (DPO) formalmente designado, com canal direto de reporte à diretoria. Comitê de Privacidade & Segurança reúne-se trimestralmente para revisar o programa, riscos e indicadores.",
          "Mantemos Registro de Operações de Tratamento (ROPA) atualizado, classificação de dados por sensibilidade, política de retenção formalizada e plano de resposta a incidentes testado anualmente.",
        ],
      },
      {
        id: "soberania",
        title: "2. Soberania de dados",
        paragraphs: [
          "Toda a operação ocorre em infraestrutura sediada em território nacional, com replicação geográfica entre regiões brasileiras. Dados de clientes não atravessam a fronteira sem instrumento contratual específico e base legal documentada.",
        ],
      },
      {
        id: "isolamento",
        title: "3. Isolamento por banca",
        paragraphs: [
          "Cada banca opera em workspace logicamente isolado, com chaves criptográficas dedicadas. Não há mistura de dados entre clientes e não utilizamos conteúdo de uma banca para treinar modelos servidos a outra. Modelos de inteligência operam em modo zero-retention contratual.",
        ],
      },
      {
        id: "direitos-titular",
        title: "4. Direitos do titular",
        paragraphs: [
          "O fluxo de atendimento de solicitações de titulares (acesso, correção, eliminação, portabilidade, revogação de consentimento, revisão de decisão automatizada) é todo registrado em sistema, com SLA de 15 dias úteis e relatório auditável disponível à banca.",
        ],
      },
      {
        id: "fornecedores",
        title: "5. Cadeia de fornecedores",
        paragraphs: [
          "Subprocessadores são submetidos a due diligence prévia e contrato de tratamento de dados (DPA). Lista atualizada está disponível mediante solicitação. Toda alteração relevante na cadeia é comunicada com antecedência aos clientes corporativos.",
        ],
      },
      {
        id: "incidentes",
        title: "6. Resposta a incidentes",
        paragraphs: [
          "Possuímos procedimento formal de resposta a incidentes, com classificação por severidade, comunicação à ANPD e aos titulares afetados nos prazos legais, retenção de evidências para cadeia de custódia e revisão pós-incidente (post-mortem) com plano de remediação.",
        ],
      },
      {
        id: "auditoria",
        title: "7. Auditoria",
        paragraphs: [
          "Mantemos trilhas de auditoria de todas as operações sensíveis. Clientes corporativos podem solicitar relatório SOC 2 Type II e ISO/IEC 27001 sob NDA, além de auditorias específicas mediante acordo prévio.",
        ],
      },
    ],
  },

  "conformidade-oab": {
    slug: "conformidade-oab",
    category: "Jurídico",
    title: "Conformidade OAB",
    updatedAt: today,
    intro:
      "A Specter foi desenhada para se alinhar aos princípios do Código de Ética e Disciplina da OAB, ao Provimento nº 205/2021 do Conselho Federal e às normas que disciplinam o uso de tecnologia, marketing e inteligência artificial na advocacia brasileira.",
    sections: [
      {
        id: "principios",
        title: "1. Princípios orientadores",
        paragraphs: [
          "Todas as funcionalidades partem do pressuposto de que a atividade advocatícia é privativa do profissional habilitado e indelegável a sistemas automatizados. A plataforma é instrumento de apoio ao raciocínio jurídico, jamais substituto.",
          "Adotamos linguagem técnica, sóbria e compatível com a dignidade da profissão. Não veiculamos promessas de resultado, mercantilização da advocacia, comparações com colegas ou qualquer prática vedada pelo Código de Ética.",
        ],
      },
      {
        id: "provimento-205",
        title: "2. Provimento nº 205/2021",
        paragraphs: [
          "O Provimento nº 205/2021 disciplina a publicidade e a informação na advocacia. A plataforma fornece à banca templates de site, comunicação e materiais institucionais que respeitam integralmente as vedações ali previstas — em especial a proibição de captação indevida de clientela, mercantilização e divulgação de causas, valores ou clientes específicos.",
        ],
      },
      {
        id: "ia-judiciario",
        title: "3. Inteligência artificial e Judiciário",
        paragraphs: [
          "Acompanhamos as resoluções do Conselho Nacional de Justiça e os normativos correlatos sobre uso de inteligência artificial. Os módulos de redação e pesquisa indicam expressamente quando há sugestão automatizada e mantêm o profissional como autor revisor — preservando a responsabilidade técnica e a hipótese de revisão humana significativa.",
        ],
      },
      {
        id: "sigilo",
        title: "4. Sigilo profissional",
        paragraphs: [
          "Honramos rigorosamente o sigilo profissional do advogado. Conteúdos processuais permanecem sob domínio da banca, não são compartilhados com terceiros sem ordem judicial específica e não alimentam modelos servidos a outras bancas. Cláusula contratual expressa veda subprocessadores de utilizarem o conteúdo para qualquer finalidade alheia ao serviço prestado à Specter.",
        ],
      },
      {
        id: "auditabilidade",
        title: "5. Auditabilidade",
        paragraphs: [
          "Toda peça redigida, cálculo executado, transcrição produzida e diligência realizada gera registro auditável, com timestamp, autor, fonte consultada e hash de integridade. Esse registro pode ser exportado pela banca a qualquer tempo para arquivamento próprio ou para juntada em processo administrativo disciplinar, se necessário.",
        ],
      },
      {
        id: "dever-revisao",
        title: "6. Dever de revisão",
        paragraphs: [
          "A banca usuária mantém integralmente o dever de revisão técnica. Ao protocolar peça gerada na plataforma, o advogado responsável atesta sua adequação ao caso concreto, à legislação vigente e à jurisprudência aplicável. A Specter reforça esse dever no fluxo de uso e em todos os artefatos exportados.",
        ],
      },
    ],
  },
}

/**
 * Lista ordenada dos documentos jurídicos. Usada por
 * `app/legal/[doc]/page.tsx` em `generateStaticParams` para pré-renderizar
 * cada slug em build time. Mantemos a ordem fixa (mesma do footer) para
 * que o sumário lateral siga a hierarquia natural: Termos -> Privacidade
 * -> LGPD -> OAB.
 *
 * Importante: declarado como literal explícito (não derivado de
 * Object.values) para que o Turbopack consiga fazer tree-shake correto e
 * resolver o export estaticamente em build time.
 */
export const legalDocList: LegalDoc[] = [
  legalDocs["termos-de-uso"],
  legalDocs["privacidade"],
  legalDocs["lgpd"],
  legalDocs["conformidade-oab"],
]

export function getLegalDoc(slug: string): LegalDoc | undefined {
  return legalDocs[slug]
}
