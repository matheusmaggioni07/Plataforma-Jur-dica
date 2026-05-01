/**
 * Ross — Geração da ESTRUTURA EDITÁVEL da peça com PRÉVIA DE CONTEÚDO.
 *
 * Política: outline DETERMINÍSTICO sempre tem prioridade.
 *
 *   1. A spec.estrutura da peça (em peca-catalog) já dita o esqueleto canônico.
 *   2. Aplicamos uma camada de heurística por categoria (Cível, Trabalhista,
 *      Penal, Família, Tributário, Consumidor, Previdenciário, Empresarial,
 *      Recursos, Extrajudicial) que adiciona subtópicos jurídicos e ajusta
 *      numeração forense.
 *   3. Cada tópico recebe TRÊS coisas:
 *        - `strategy`: orientação de IA do que aquele tópico deve provar
 *        - `content`: TEXTO FORENSE PRONTO (prévia redigida com os valores
 *          do caso encaixados nos placeholders) — exatamente como o JurídicoAI
 *        - `jurisprudence`: hits anexados pelo advogado
 *   4. A IA é chamada DEPOIS, em modo "enhancement-only": ela pode refinar
 *      a `strategy`, mas NUNCA apaga tópicos nem reescreve `content` (que é
 *      a prévia editável pelo advogado).
 *
 * Resultado: na Etapa 5 o advogado já vê o documento esboçado em parágrafos,
 * com nome do cliente, parte contrária, fatos e tese — tudo encaixado nos
 * lugares certos. Ele edita o que quiser; quando aprovar, esse texto vira a
 * ESPINHA da peça final.
 */

import { NextResponse } from "next/server"
import { generateLegalJson } from "@/lib/ai/openrouter"
import { getPecaById, type Peca } from "@/lib/ai/peca-catalog"

export const maxDuration = 30

/**
 * Origem da jurisprudência. Mantemos como string livre para aceitar tanto
 * códigos canônicos (`datajud`, `jusbrasil`, `tribunal-oficial`) quanto os
 * formatos devolvidos pelo backend (ex.: `serp:tjsp`). A UI normaliza a
 * exibição via `describeJurisSource`.
 */
export type JurisHitSource = string

export interface JurisHit {
  court?: string | null
  title: string
  snippet?: string
  link: string
  date?: string | null
  /** Origem da fonte: DataJud (CNJ), JusBrasil, portal oficial do tribunal, etc. */
  source?: JurisHitSource
  /** Número CNJ do processo (apenas para hits do DataJud). */
  numeroProcesso?: string
}

export interface OutlineSubtopic {
  id: string
  number: string
  title: string
  strategy: string
  /** Texto forense pronto para edição (prévia de conteúdo). */
  content: string
  jurisprudence: JurisHit[]
}

export interface OutlineTopic {
  id: string
  number: string
  title: string
  strategy: string
  /** Texto forense pronto para edição (prévia de conteúdo). */
  content: string
  jurisprudence: JurisHit[]
  subtopics: OutlineSubtopic[]
}

interface Body {
  pecaId?: string
  values?: Record<string, string>
  questionAnswers?: Record<string, string>
  tribunals?: string[]
  sherlockIntel?: string | null
  extension?: "objetivo" | "extensivo"
  style?: string | null
}

/* ============================================================ */
/* Utils                                                          */
/* ============================================================ */

function uid(seed: string) {
  return `t_${seed}_${Math.random().toString(36).slice(2, 7)}`
}

function clean(s: string | undefined | null) {
  return (s ?? "").toString().trim()
}

function normalizeTitle(s: string): string {
  return s
    .replace(/^[IVX]+\s*[—-]\s*/i, "")
    .replace(/^\d+\s*[—-]\s*/i, "")
    .replace(/^[A-Z]\)\s*/i, "")
    .trim()
    .toUpperCase()
    .slice(0, 200)
}

function topicHasKeyword(title: string, keywords: string[]) {
  const upper = title.toUpperCase()
  return keywords.some((k) => upper.includes(k))
}

/**
 * Quando o usuário não preencheu um campo, devolvemos um placeholder
 * forense entre colchetes — exatamente como o JurídicoAI faz.
 */
function valueOrPlaceholder(value: string | undefined, placeholder: string): string {
  const v = clean(value)
  return v ? v : `[${placeholder}]`
}

/* ============================================================ */
/* Categorias auxiliares                                          */
/* ============================================================ */

const PROCEDIMENTOS_RECURSAIS = ["Recursos"]
const PROCEDIMENTOS_TRABALHISTAS = ["Trabalhista"]
const PROCEDIMENTOS_PENAIS = ["Penal"]
const PROCEDIMENTOS_FAMILIA = ["Família"]
const PROCEDIMENTOS_TRIBUTARIOS = ["Tributário"]
const PROCEDIMENTOS_CONSUMIDOR = ["Consumidor"]
const PROCEDIMENTOS_PREVIDENCIARIOS = ["Previdenciário"]
const PROCEDIMENTOS_EXTRAJUDICIAIS = ["Extrajudicial"]

function endHeader(category: string): string {
  if (PROCEDIMENTOS_RECURSAIS.includes(category)) {
    return "AO EGRÉGIO TRIBUNAL DE [TRIBUNAL] – [CÂMARA/TURMA]"
  }
  if (PROCEDIMENTOS_TRABALHISTAS.includes(category)) {
    return "AO JUÍZO DA ___ª VARA DO TRABALHO DE [CIDADE] – TRIBUNAL REGIONAL DO TRABALHO DA [REGIÃO]"
  }
  if (PROCEDIMENTOS_PENAIS.includes(category)) {
    return "AO JUÍZO DA ___ª VARA CRIMINAL DA COMARCA DE [CIDADE] – TRIBUNAL DE JUSTIÇA DO ESTADO DE [ESTADO] – TJ/[UF]"
  }
  if (PROCEDIMENTOS_FAMILIA.includes(category)) {
    return "AO JUÍZO DA ___ª VARA DE FAMÍLIA E SUCESSÕES DA COMARCA DE [CIDADE] – TRIBUNAL DE JUSTIÇA DO ESTADO DE [ESTADO] – TJ/[UF]"
  }
  if (PROCEDIMENTOS_TRIBUTARIOS.includes(category)) {
    return "AO JUÍZO DA ___ª VARA DA FAZENDA PÚBLICA DA COMARCA DE [CIDADE] – TRIBUNAL DE JUSTIÇA DO ESTADO DE [ESTADO] – TJ/[UF]"
  }
  if (PROCEDIMENTOS_PREVIDENCIARIOS.includes(category)) {
    return "AO JUÍZO DA ___ª VARA FEDERAL CÍVEL DA SEÇÃO JUDICIÁRIA DE [CIDADE] – TRIBUNAL REGIONAL FEDERAL DA [REGIÃO]"
  }
  if (PROCEDIMENTOS_EXTRAJUDICIAIS.includes(category)) {
    return "AO ILUSTRÍSSIMO(A) SENHOR(A) [TABELIÃO / OFICIAL DE REGISTRO COMPETENTE] DA COMARCA DE [CIDADE] – [UF]"
  }
  // Cível, Consumidor, Empresarial, Recursos default
  return "AO JUÍZO DA ___ª VARA CÍVEL DA COMARCA DE [CIDADE] – TRIBUNAL DE JUSTIÇA DO ESTADO DE [ESTADO] – TJ/[UF]"
}

function actionTitle(peca: Peca, values: Record<string, string>): string {
  const explicit =
    clean(values["tipoAcao"]) ||
    clean(values["nomeAcao"]) ||
    clean(values["acao"])
  if (explicit) return explicit.toUpperCase()
  // Fallback: usar o próprio rótulo da peça (ex.: "Petição Inicial — Cível")
  return peca.label.toUpperCase()
}

/* ============================================================ */
/* Templates de QUALIFICAÇÃO completos                            */
/* ============================================================ */

function qualificacaoBlock(name: string): string {
  return `${name}, [nacionalidade], [estado civil], [profissão], inscrito(a) no CPF sob o nº [CPF], portador(a) da Carteira de Identidade nº [RG], residente e domiciliado(a) na [endereço completo], CEP [CEP], endereço eletrônico [e-mail]`
}

/* ============================================================ */
/* Subtópicos canônicos do "DO DIREITO" por categoria             */
/* ============================================================ */

interface SubtopicSeed {
  title: string
  strategy: string
  content: string
}

const SUBTOPICS_BY_CATEGORY: Record<string, SubtopicSeed[]> = {
  Cível: [
    {
      title: "DA CONFIGURAÇÃO DO ATO ILÍCITO E DO DEVER DE INDENIZAR",
      strategy:
        "Demonstrar a subsunção da conduta aos arts. 186 e 927 do CC. Pinçar o nexo entre a ação/omissão e o dano, refutando antecipadamente alegação de ausência de ilicitude.",
      content:
        "A responsabilidade civil, no ordenamento pátrio, encontra assento nos arts. 186 e 927 do Código Civil, que impõem ao agente que, por ação ou omissão voluntária, negligência ou imprudência, violar direito e causar dano a outrem, ainda que exclusivamente moral, o dever de repará-lo. No caso em exame, a conduta da parte Ré preenche, de forma cumulativa, os pressupostos da responsabilidade civil subjetiva: (i) a conduta voluntária e ilícita; (ii) o dano efetivo experimentado pela parte Autora; e (iii) o nexo de causalidade direto entre a primeira e o segundo.\n\nA jurisprudência consolidada do Superior Tribunal de Justiça é firme no sentido de que, presentes os elementos da responsabilidade civil, surge para o ofensor o dever indeclinável de indenizar, em sua extensão integral, os danos suportados.",
    },
    {
      title: "DO NEXO DE CAUSALIDADE E DA COMPROVAÇÃO DOS DANOS SUPORTADOS",
      strategy:
        "Estabelecer o liame causal entre a conduta e o resultado lesivo. Discriminar danos materiais (emergentes/lucros cessantes) e morais, com lastro probatório e parâmetros do STJ para o quantum.",
      content:
        "O nexo de causalidade, elemento estruturante da responsabilidade civil, exsurge clarividente da própria sequência fática narrada: a conduta da parte Ré foi causa direta e necessária dos prejuízos suportados pela parte Autora. Não houve qualquer concausa ou fato de terceiro apto a romper esse liame, tampouco culpa exclusiva da vítima.\n\nQuanto aos danos, devem ser indenizados em sua integralidade — abarcando danos emergentes, lucros cessantes e danos extrapatrimoniais (dano moral) —, observados os parâmetros consolidados pela Corte Superior, que privilegia a função reparatória, pedagógica e dissuasória da indenização.",
    },
    {
      title:
        "DA NECESSIDADE DE EXPOSIÇÃO CLARA DOS FATOS E FUNDAMENTOS PARA A PROPOSITURA DA AÇÃO",
      strategy:
        "Reforçar o atendimento ao art. 319, III, do CPC, afastando eventual alegação de inépcia (art. 330, §1º). Estrutura clara, individualização de condutas e pedidos delimitados.",
      content:
        "A presente peça atende, integralmente, aos requisitos formais do art. 319 do Código de Processo Civil, com especial observância ao inciso III — exposição clara e articulada dos fatos e dos fundamentos jurídicos do pedido. Eventual arguição de inépcia da inicial (art. 330, §1º, do CPC) restará prontamente afastada, na medida em que a causa de pedir está individualizada, os pedidos são certos e determinados, e há rigorosa correlação lógica entre a narrativa fática e a tutela jurisdicional postulada.",
    },
  ],
  Trabalhista: [
    {
      title: "DA RELAÇÃO DE EMPREGO E DO RECONHECIMENTO DO VÍNCULO",
      strategy:
        "Demonstrar a presença simultânea dos requisitos do art. 3º da CLT — pessoalidade, não eventualidade, onerosidade e subordinação. Citar súmulas do TST aplicáveis e a primazia da realidade.",
      content:
        "A relação havida entre as partes preenche, de modo cumulativo, todos os requisitos elencados nos arts. 2º e 3º da CLT: pessoalidade na prestação dos serviços, não eventualidade, onerosidade e subordinação jurídica. Pelo princípio da primazia da realidade, basilar do Direito do Trabalho, a fattispecie concreta prevalece sobre eventual rótulo formal atribuído pela empresa Ré.\n\nA jurisprudência consolidada do C. TST, sedimentada em diversas Súmulas e Orientações Jurisprudenciais, reconhece que a tentativa de descaracterização do vínculo por meio de pejotização, terceirização ilícita ou contratos atípicos não tem o condão de elidir a aplicação da legislação trabalhista quando presentes, na essência, os elementos do art. 3º consolidado.",
    },
    {
      title: "DAS VERBAS RESCISÓRIAS E REFLEXOS DEVIDOS",
      strategy:
        "Detalhar cada parcela inadimplida (saldo, aviso-prévio, 13º, férias + 1/3, FGTS + 40%). Calcular reflexos sobre as demais verbas e aplicar correção monetária/juros conforme jurisprudência atual do TST/STF.",
      content:
        "Rescindido o contrato de trabalho na modalidade [especificar — sem justa causa, indireta etc.], faz jus a parte Reclamante ao recebimento integral das parcelas rescisórias, a saber: (i) saldo de salário; (ii) aviso-prévio indenizado e proporcional, com projeção no tempo de serviço; (iii) 13º salário proporcional; (iv) férias proporcionais e vencidas, ambas acrescidas do terço constitucional; (v) liberação do FGTS depositado, acrescido da multa de 40% (art. 18, §1º, da Lei 8.036/90); e (vi) baixa na CTPS e entrega das guias para saque do FGTS e habilitação ao seguro-desemprego, sob pena das cominações legais.\n\nA correção monetária e os juros moratórios devem observar os parâmetros fixados pelo Excelso Supremo Tribunal Federal nos autos das ADCs 58 e 59 e ADIs 5.867 e 6.021.",
    },
    {
      title: "DAS HORAS EXTRAS E DOS INTERVALOS SUPRIMIDOS",
      strategy:
        "Comprovar o labor extraordinário e a supressão dos intervalos intra/interjornada (arts. 71 e 66 da CLT), com reflexos em DSR, 13º, férias, FGTS e aviso. Contestar regime de banco de horas inválido.",
      content:
        "A parte Reclamante laborou em jornada suplementar à legal e contratualmente prevista, sem a respectiva contraprestação. São devidas, portanto, as horas extraordinárias com o adicional de, no mínimo, 50% sobre a hora normal (art. 7º, XVI, da CF/88), com reflexos em RSR, 13º salário, férias acrescidas de 1/3, FGTS e aviso-prévio (Súmula 264 e OJ 394 da SBDI-1 do TST).\n\nIgualmente, a supressão (total ou parcial) do intervalo intrajornada (art. 71 da CLT) impõe o pagamento, como hora extra, do tempo suprimido, com reflexos pertinentes. A jurisprudência iterativa da Corte Trabalhista é firme nesse sentido.",
    },
  ],
  Penal: [
    {
      title: "DA AUSÊNCIA DE JUSTA CAUSA / DA ATIPICIDADE DA CONDUTA",
      strategy:
        "Demonstrar que o fato narrado não preenche o tipo penal imputado, seja por atipicidade formal seja por atipicidade material (princípio da insignificância, quando cabível). Pleitear absolvição sumária / trancamento.",
      content:
        "A imputação descrita na peça acusatória não encontra correspondência típica no preceito primário invocado. Sob o prisma da atipicidade formal, os elementos objetivos do tipo não restaram preenchidos. Sob o prisma da atipicidade material, o caso comporta, ainda, a aplicação do princípio da insignificância, conforme parâmetros consolidados pelo Excelso Supremo Tribunal Federal (ofensividade mínima, ausência de periculosidade social, reduzido grau de reprovabilidade e inexpressividade da lesão jurídica).\n\nA carência de justa causa para a persecução penal autoriza, portanto, o trancamento da ação ou, no mínimo, a absolvição sumária do(a) Acusado(a).",
    },
    {
      title: "DA APLICAÇÃO DO PRINCÍPIO DO IN DUBIO PRO REO",
      strategy:
        "Sustentar a fragilidade do conjunto probatório acusatório, expondo contradições, ausência de corroboração e violação do standard de prova. Citar jurisprudência consolidada do STJ e STF.",
      content:
        "O conjunto probatório amealhado pela acusação revela-se manifestamente frágil, contraditório e incapaz de suportar o standard de prova exigido para um decreto condenatório. Em sede penal, a dúvida razoável milita em favor do(a) Acusado(a), por imperativo do art. 5º, LVII, da Constituição Federal (presunção de inocência) e do princípio do in dubio pro reo, axioma garantista de plena vigência no ordenamento.\n\nA jurisprudência iterativa dos Tribunais Superiores é firme: a condenação criminal exige certeza, e não probabilidade, sob pena de violação ao devido processo legal substantivo.",
    },
    {
      title: "DA DOSIMETRIA E DAS CIRCUNSTÂNCIAS JUDICIAIS DESFAVORÁVEIS",
      strategy:
        "Analisar criticamente cada circunstância do art. 59 do CP e atenuantes/agravantes, demandando a fixação da pena no mínimo legal e regime menos gravoso, com base no entendimento atual dos tribunais superiores.",
      content:
        "Acaso superada a tese principal de absolvição, pleiteia-se subsidiariamente o reexame da dosimetria, com fixação da pena no mínimo legal. As circunstâncias judiciais do art. 59 do Código Penal devem ser sopesadas com observância da fundamentação concreta exigida pela jurisprudência do C. STJ e do E. STF, sendo vedada a valoração negativa baseada em elementos inerentes ao próprio tipo penal ou em fundamentação genérica.\n\nIgualmente, o regime inicial de cumprimento e a substituição da pena privativa de liberdade por restritivas de direitos devem observar o critério da suficiência (art. 44 do CP), em homenagem aos princípios da proporcionalidade e da individualização da pena.",
    },
  ],
  Família: [
    {
      title: "DO BINÔMIO NECESSIDADE-POSSIBILIDADE",
      strategy:
        "Demonstrar a necessidade do alimentando e a possibilidade do alimentante, observando o art. 1.694 do CC. Ponderar custos efetivos e padrões de vida, com lastro em jurisprudência consolidada.",
      content:
        "O direito à percepção de alimentos rege-se pelo binômio necessidade-possibilidade, conforme expressamente consagrado no art. 1.694, §1º, do Código Civil. De um lado, restou cabalmente demonstrada a necessidade da parte Alimentanda — seja em razão de sua condição etária, seja pela ausência de meios próprios de subsistência. De outro, a possibilidade do(a) Alimentante decorre de seu padrão de vida, capacidade laborativa e patrimônio.\n\nA fixação da verba alimentar deve guardar proporcionalidade com tais elementos, repudiando-se tanto o aviltamento da subsistência quanto a oneração desmedida do prestador.",
    },
    {
      title: "DO MELHOR INTERESSE DA CRIANÇA E DO ADOLESCENTE",
      strategy:
        "Aplicar o art. 227 da CF/88 e o ECA como vetor interpretativo. Sustentar que a solução pleiteada otimiza o bem-estar afetivo, social e material do menor.",
      content:
        "O princípio do melhor interesse da criança e do adolescente, erigido à condição de norma de eficácia plena pelo art. 227 da Constituição Federal e densificado pelo Estatuto da Criança e do Adolescente, deve servir de vetor interpretativo único e absoluto na análise da presente lide. Cada decisão deve ser pautada não pela conveniência dos genitores, mas pelo bem-estar afetivo, psicológico, social e material da prole.\n\nA solução ora postulada é aquela que melhor preserva os direitos fundamentais do(a) infante, afastando-se de qualquer perspectiva adultocêntrica.",
    },
    {
      title: "DA PARTILHA E DO REGIME DE BENS APLICÁVEL",
      strategy:
        "Definir o regime patrimonial vigente, listar os bens partilháveis e refutar tentativas de ocultação ou subavaliação. Apoiar-se nos arts. 1.658 a 1.666 do CC.",
      content:
        "O regime patrimonial aplicável à presente relação é o da [comunhão parcial / comunhão universal / separação total / participação final nos aquestos], razão pela qual integram o acervo partilhável todos os bens [adquiridos onerosamente na constância do casamento / nos termos do regime correspondente].\n\nQualquer tentativa de ocultação patrimonial, transferência fictícia a terceiros ou subavaliação de bens deve ser firmemente repudiada por este Juízo, com aplicação dos arts. 1.658 a 1.666 do Código Civil e dos institutos de combate à fraude patrimonial em sede de família.",
    },
  ],
  Tributário: [
    {
      title: "DA INEXIGIBILIDADE DO TRIBUTO",
      strategy:
        "Demonstrar a ilegalidade ou inconstitucionalidade da exação, atacando o aspecto material, espacial, temporal ou quantitativo da hipótese de incidência. Citar precedentes vinculantes do STF e do STJ.",
      content:
        "A exação fiscal cobrada da parte Autora carece de fundamento de validade, seja por afronta direta a comandos constitucionais (princípios da legalidade estrita, anterioridade, capacidade contributiva e não confisco), seja por violação à legalidade infraconstitucional aplicável à matéria. Os aspectos material, espacial, temporal e quantitativo da hipótese de incidência não foram observados pela administração tributária na constituição do crédito.\n\nO Excelso Supremo Tribunal Federal e o Colendo Superior Tribunal de Justiça já firmaram entendimento, em hipóteses análogas, no sentido da inexigibilidade do tributo, em precedentes de observância obrigatória pelo Judiciário (art. 927 do CPC).",
    },
    {
      title: "DA REPETIÇÃO DO INDÉBITO E DA PRESCRIÇÃO QUINQUENAL",
      strategy:
        "Pleitear restituição/compensação dos valores indevidamente recolhidos nos últimos 5 anos (art. 168 do CTN), com correção pela SELIC e juros aplicáveis.",
      content:
        "Configurada a inexigibilidade do tributo, surge para a parte Autora o direito subjetivo à repetição do indébito, nos termos do art. 165 do Código Tributário Nacional, abarcando os pagamentos efetuados nos cinco anos anteriores ao ajuizamento da presente ação (art. 168 do CTN, na linha da decisão paradigma do E. STF nas ADIs 4.357 e 4.425).\n\nA atualização dos valores deve observar a taxa SELIC, aplicável tanto a título de correção monetária quanto de juros moratórios, em respeito ao entendimento sumulado e pacificado pelo C. STJ.",
    },
    {
      title: "DA INAPLICABILIDADE DE MULTAS E ENCARGOS",
      strategy:
        "Refutar a aplicação de multa moratória/punitiva diante da boa-fé e da existência de discussão jurídica relevante. Invocar súmulas vinculantes e jurisprudência consolidada.",
      content:
        "Ainda que se admita, por hipótese, a manutenção de qualquer parcela do crédito tributário, descabe a imposição das multas moratória e punitiva ora cobradas, seja porque a parte Autora agiu com manifesta boa-fé, seja porque a matéria é objeto de relevante controvérsia jurídica, ainda não pacificada quando do recolhimento.\n\nO Excelso STF possui orientação firme no sentido da inaplicabilidade de multas em situações análogas, sob pena de afronta ao princípio do não-confisco (art. 150, IV, da CF/88).",
    },
  ],
  Consumidor: [
    {
      title:
        "DA CARACTERIZAÇÃO DA RELAÇÃO DE CONSUMO E DA INVERSÃO DO ÔNUS DA PROVA",
      strategy:
        "Aplicar os arts. 2º e 3º do CDC. Pleitear inversão do ônus da prova (art. 6º, VIII), sustentando hipossuficiência técnica e verossimilhança das alegações.",
      content:
        "A relação jurídica em exame caracteriza-se, indubitavelmente, como relação de consumo, vez que a parte Autora figura como destinatária final do produto/serviço fornecido (art. 2º do CDC) e a parte Ré como fornecedora habitual e profissional (art. 3º do CDC).\n\nDessa qualificação decorre a aplicação plena da legislação consumerista, com especial relevo para o pleito de inversão do ônus da prova (art. 6º, VIII, do CDC), diante da hipossuficiência técnica e informacional da parte Autora e da verossimilhança de suas alegações, devidamente lastreadas no conjunto documental anexo.",
    },
    {
      title:
        "DO VÍCIO/DEFEITO DO PRODUTO OU SERVIÇO E DA RESPONSABILIDADE OBJETIVA",
      strategy:
        "Configurar o defeito (arts. 12 e 14 do CDC) ou o vício (arts. 18 e 20). Sustentar a responsabilidade objetiva do fornecedor, dispensando prova de culpa.",
      content:
        "O produto/serviço entregue pela parte Ré apresenta vício / defeito que compromete sua adequação aos fins a que se destina e à legítima expectativa do consumidor. A responsabilidade do fornecedor, em casos tais, é objetiva, nos exatos termos dos arts. 12 e 14 (defeito que cause acidente de consumo) ou 18 e 20 (vício de qualidade ou quantidade) do Código de Defesa do Consumidor — dispensando, portanto, qualquer prova de culpa.\n\nApenas a comprovação cabal de uma das excludentes legais (inexistência de defeito, culpa exclusiva do consumidor ou de terceiro) poderia afastar tal responsabilidade — e nada disso resta sequer arguido pela parte adversa.",
    },
    {
      title: "DOS DANOS MORAIS E DA TEORIA DO DESVIO PRODUTIVO DO CONSUMIDOR",
      strategy:
        "Quantificar dano moral conforme parâmetros do STJ. Invocar a tese do desvio produtivo (Marcos Dessaune) para demandar repara��ão pelo tempo perdido em SAC, deslocamentos e tentativas frustradas.",
      content:
        "Os fatos narrados não configuram mero aborrecimento, mas verdadeira lesão à dignidade da parte Autora, com o que se configura o dano moral indenizável, na linha pacífica da jurisprudência do C. STJ.\n\nSoma-se a esse dano moral clássico a aplicação da Teoria do Desvio Produtivo do Consumidor, formulada por Marcos Dessaune e amplamente acolhida pelos Tribunais pátrios: o tempo de vida útil dispendido em SACs intermináveis, deslocamentos a unidades físicas, registros de reclamação e tentativas frustradas de solução constitui dano autônomo, igualmente indenizável.",
    },
  ],
  Previdenciário: [
    {
      title: "DO PREENCHIMENTO DOS REQUISITOS LEGAIS DO BENEFÍCIO",
      strategy:
        "Demonstrar, com lastro documental, a presença simultânea dos requisitos legais (carência, qualidade de segurado, fato gerador). Citar a Lei 8.213/91 e regulamento atual.",
      content:
        "A parte Autora preenche, cumulativamente, todos os requisitos legais para a concessão do benefício previdenciário pleiteado: (i) qualidade de segurado(a) na data do fato gerador, mantida nos termos dos arts. 11 a 15 da Lei 8.213/91; (ii) cumprimento integral da carência exigida pelo art. 25 da mesma Lei; e (iii) ocorrência do fato gerador legalmente previsto.\n\nO acervo probatório anexo é suficiente para demonstrar, de forma robusta e inequívoca, cada um desses requisitos, conforme se passa a expor.",
    },
    {
      title: "DA AVERBAÇÃO DE TEMPO ESPECIAL/RURAL/SERVIÇO PÚBLICO",
      strategy:
        "Pleitear o reconhecimento de períodos não computados pelo INSS, juntando PPP, LTCAT, anotações na CTPS e início de prova material complementado por testemunhal, conforme jurisprudência da TNU/STJ.",
      content:
        "Pleiteia-se, ainda, o reconhecimento e a averbação dos períodos laborados em condições especiais / atividade rural / serviço público, indevidamente desconsiderados pela autarquia previdenciária na via administrativa.\n\nO conjunto probatório (PPP, LTCAT, CTPS, declarações, etc.), aliado ao início de prova material complementado por idônea prova testemunhal, é suficiente para o reconhecimento dos períodos, na linha da jurisprudência consolidada da TNU e do C. STJ.",
    },
    {
      title: "DA REVISÃO DA RENDA MENSAL INICIAL E DOS ATRASADOS",
      strategy:
        "Revisar critérios da RMI, recálculo do salário-de-benefício e tetos posteriores. Pedir pagamento dos atrasados nos últimos 5 anos, com correção monetária e juros legais.",
      content:
        "A renda mensal inicial do benefício deve ser recalculada com observância dos critérios legais de apuração do salário-de-benefício, com aplicação dos tetos constitucionais posteriores quando cabível.\n\nAs diferenças apuradas devem ser pagas em forma de atrasados, respeitada a prescrição quinquenal, com correção monetária e juros legais, conforme parâmetros definidos pelos Tribunais Superiores.",
    },
  ],
  "Empresarial e Imobiliário": [
    {
      title:
        "DA OBSERVÂNCIA DOS REQUISITOS CONTRATUAIS E DA LEGALIDADE DOS TERMOS",
      strategy:
        "Confirmar que o contrato preenche os requisitos do art. 104 do CC e cumpre a função social (art. 421). Refutar nulidades e cláusulas abusivas eventualmente arguidas.",
      content:
        "O contrato firmado entre as partes preenche, integralmente, os requisitos de validade do art. 104 do Código Civil — agente capaz, objeto lícito, possível, determinado ou determinável, e forma prescrita ou não defesa em lei. Cumpre, ademais, a função social do contrato (art. 421) e os deveres anexos da boa-fé objetiva (art. 422).\n\nNão há, no instrumento, qualquer cláusula nula, abusiva ou potestativa que comprometa sua eficácia obrigacional, devendo prevalecer o princípio do pacta sunt servanda, atenuado apenas pela função social.",
    },
    {
      title: "DA OBRIGAÇÃO INADIMPLIDA E DOS EFEITOS DO INADIMPLEMENTO",
      strategy:
        "Configurar o inadimplemento contratual (arts. 389 e 475 do CC), seus efeitos jurídicos (resolução, perdas e danos, cláusula penal) e a mora ex re/ex persona aplicável.",
      content:
        "A parte Ré incorreu em inadimplemento absoluto / relativo da obrigação contratualmente assumida, atraindo a incidência dos arts. 389 e 475 do Código Civil. Os efeitos jurídicos do inadimplemento, na hipótese, abarcam: (i) o cumprimento forçado da obrigação ou a resolução contratual; (ii) o pagamento de perdas e danos; (iii) a incidência da cláusula penal compensatória/moratória; e (iv) a constituição em mora ex re ou ex persona, conforme a natureza da obrigação.",
    },
    {
      title:
        "DA TEORIA DA IMPREVISÃO E DA REVISÃO CONTRATUAL — INAPLICABILIDADE",
      strategy:
        "Refutar tentativas de aplicação dos arts. 317 e 478 do CC quando ausente onerosidade excessiva imprevisível, preservando a força obrigatória dos contratos (pacta sunt servanda).",
      content:
        "Eventual tese defensiva fundada na teoria da imprevisão ou na onerosidade excessiva (arts. 317 e 478 do CC) não merece acolhida na espécie. Não se vislumbra evento extraordinário e imprevisível, tampouco desequilíbrio contratual significativo apto a justificar a revisão judicial das cláusulas.\n\nA força obrigatória dos contratos, pilar do tráfego negocial, deve ser preservada, sob pena de instauração de insegurança jurídica intolerável nas relações empresariais.",
    },
  ],
  Recursos: [
    {
      title: "DOS REQUISITOS DE ADMISSIBILIDADE",
      strategy:
        "Demonstrar tempestividade, preparo, legitimidade, interesse e cabimento. No REsp/RE, expor o prequestionamento e a repercussão geral/relevância da questão federal/constitucional.",
      content:
        "O presente recurso preenche, integralmente, os pressupostos de admissibilidade exigidos pela legislação processual. É tempestivo, pois interposto no prazo legal (art. 1.003 do CPC); regularmente preparado, com guia recolhida nos termos do art. 1.007 do CPC; subscrito por procurador habilitado nos autos. A parte Recorrente é legitimada e tem interesse recursal no provimento jurisdicional buscado.\n\n[Quando aplicável a REsp/RE: a matéria foi devidamente prequestionada, conforme se verifica do acórdão recorrido, e ostenta repercussão geral/relevância da questão federal, na esteira da jurisprudência consolidada das Cortes Superiores.]",
    },
    {
      title: "DAS RAZÕES DE REFORMA / NULIDADE",
      strategy:
        "Atacar pontualmente cada fundamento da decisão recorrida, demonstrando error in judicando e/ou error in procedendo. Indicar dispositivos legais violados e divergência jurisprudencial.",
      content:
        "A decisão recorrida merece reforma por incidir, simultaneamente, em error in judicando (errônea aplicação do direito material aos fatos) e/ou error in procedendo (vício processual com prejuízo às partes). Cada um dos fundamentos do julgado será atacado pontualmente nas linhas que seguem, com indicação precisa dos dispositivos legais violados e da divergência jurisprudencial pertinente, exigida pela jurisprudência iterativa das Cortes Superiores.",
    },
    {
      title: "DOS PRECEDENTES VINCULANTES APLICÁVEIS À HIPÓTESE",
      strategy:
        "Indicar súmulas, teses repetitivas e precedentes vinculantes (art. 927 do CPC) que impõem solução diversa, conduzindo à reforma do julgado.",
      content:
        "A hipótese dos autos amolda-se com perfeição a precedentes vinculantes (art. 927 do CPC), súmulas e teses fixadas em sede de julgamento de recursos repetitivos / repercussão geral, cuja observância é obrigatória pelo Judiciário em todas as suas instâncias. A não aplicação desses precedentes pelo julgado recorrido caracteriza error in judicando que reclama imediata correção pela Instância ad quem.",
    },
  ],
  Extrajudicial: [
    {
      title: "DA EXIGIBILIDADE, LIQUIDEZ E CERTEZA DA OBRIGAÇÃO",
      strategy:
        "Demonstrar que o título preenche os requisitos do art. 783 do CPC. Discriminar valores, juros e correção, anexando demonstrativo de cálculos atualizado.",
      content:
        "O título que instrui a presente medida preenche, cumulativamente, os requisitos da exigibilidade, liquidez e certeza, exigidos pelo art. 783 do Código de Processo Civil. O quantum debeatur encontra-se devidamente apurado, com discriminação dos valores principais, juros legais e correção monetária, conforme demonstrativo de cálculos atualizado anexo, atendendo às exigências da legislação aplicável.",
    },
    {
      title: "DOS REQUISITOS LEGAIS PARA A MEDIDA EXTRAJUDICIAL",
      strategy:
        "Detalhar a base legal específica do procedimento (Lei do Distrato, Lei 9.514/97 etc.), demonstrando o cumprimento integral dos requisitos formais e prazos pela parte requerente.",
      content:
        "A medida ora postulada encontra amparo direto na legislação aplicável à matéria, observando o procedimento próprio, os prazos legais e os requisitos formais correspondentes. A parte Requerente cumpriu, com rigor, todas as etapas e formalidades exigidas, fazendo jus, portanto, à sua deferida instauração.",
    },
  ],
  Contratos: [
    {
      title: "DA NATUREZA E FUNÇÃO ECONÔMICA DO CONTRATO",
      strategy:
        "Definir a natureza jurídica do contrato e sua função econômico-social, ancorando o instrumento na boa-fé objetiva e na função social (arts. 421 e 422 do CC).",
      content:
        "O presente instrumento contratual reveste-se da natureza jurídica de [tipo do contrato — prestação de serviços, compra e venda, locação etc.], regendo-se pela legislação civil aplicável, observados os princípios da autonomia privada, da boa-fé objetiva e da função social do contrato (arts. 421 e 422 do Código Civil).",
    },
    {
      title: "DAS OBRIGAÇÕES DAS PARTES",
      strategy:
        "Detalhar com precisão as obrigações principais, secundárias e anexas de cada parte, evitando genericidades que gerem litígio futuro.",
      content:
        "Constituem obrigações principais da CONTRATADA: [listar deveres principais]. Constituem obrigações principais da CONTRATANTE: [listar deveres principais]. As partes obrigam-se, ainda, ao cumprimento dos deveres anexos de boa-fé, lealdade, cooperação e informação, que permeiam toda a execução contratual.",
    },
  ],
  Procurações: [
    {
      title: "DOS PODERES OUTORGADOS",
      strategy:
        "Detalhar com clareza os poderes da cláusula ad judicia e ad negotia, com cláusulas especiais quando necessárias (art. 105 do CPC e art. 661 do CC).",
      content:
        "Pelo presente instrumento e na melhor forma de direito, OUTORGA-SE poderes ao(s) advogado(s) infranomeado(s), inscrito(s) na OAB sob nº [OAB/UF], para o foro em geral, com a cláusula ad judicia et extra, podendo, em conjunto ou separadamente, representar o(a) outorgante em juízo ou fora dele, em qualquer instância ou tribunal, com poderes especiais para [cláusulas especiais, conforme art. 105 do CPC e 661 do CC].",
    },
  ],
}

/* ============================================================ */
/* Construção do CONTEÚDO REDIGIDO por tópico                     */
/* ============================================================ */

interface CaseSignals {
  hasUrgencia: boolean
  hasValor: boolean
  hasDocs: boolean
  hasTestemunhas: boolean
  fatos: string
  category: string
  values: Record<string, string>
}

function readSignals(
  peca: Peca,
  values: Record<string, string>,
  answers: Record<string, string>,
): CaseSignals {
  const fatos =
    clean(values["fatos"]) ||
    clean(values["impugnacaoFatos"]) ||
    clean(values["narrativa"]) ||
    clean(values["sintese"]) ||
    ""

  const allText = [fatos, ...Object.values(values), ...Object.values(answers)]
    .join(" ")
    .toLowerCase()

  return {
    hasUrgencia:
      /urgent|tutela|liminar|risco|perigo|irrepar/.test(allText),
    hasValor:
      /R\$|valor|indeniz|danos materiais|lucros cessantes/i.test(allText),
    hasDocs:
      /document|comprovant|prova|anexo|juntad/.test(allText),
    hasTestemunhas: /testemunh/.test(allText),
    fatos,
    category: peca.category,
    values,
  }
}

/**
 * Bloco 1 — ENDEREÇAMENTO + QUALIFICAÇÃO DAS PARTES.
 * Esta é a "cara" da prévia (igual ao primeiro card do JurídicoAI).
 */
function contentEnderecamento(signals: CaseSignals, peca: Peca): string {
  const v = signals.values
  const isInicial = peca.category !== "Recursos" && peca.category !== "Procurações"
  const nomeAutor = clean(
    v["nomeCliente"] ||
      v["nomeAutor"] ||
      v["requerente"] ||
      v["autor"] ||
      v["exequente"] ||
      v["recorrente"] ||
      v["impetrante"] ||
      v["reclamante"] ||
      "",
  )
  const nomeReu = clean(
    v["nomeContraparte"] ||
      v["nomeReu"] ||
      v["requerido"] ||
      v["reu"] ||
      v["executado"] ||
      v["recorrido"] ||
      v["impetrado"] ||
      v["reclamada"] ||
      "",
  )

  const autor = nomeAutor || "[NOME COMPLETO DO(A) AUTOR(A)]"
  const reu = nomeReu || "[NOME COMPLETO DO(A) RÉU(É)]"
  const tituloAcao = actionTitle(peca, v)
  const header = endHeader(signals.category)

  if (isInicial) {
    return [
      header,
      "",
      `${qualificacaoBlock(autor)}, por meio de seus advogados, in fine assinados, constituídos na forma da procuração anexa, vem à presença de Vossa Excelência propor`,
      "",
      tituloAcao,
      "",
      `em face de ${qualificacaoBlock(reu)}, pelos fatos e fundamentos a seguir delineados.`,
    ].join("\n")
  }

  // Recursos / Procurações / Extrajudicial — cabeçalhos próprios
  if (signals.category === "Recursos") {
    return [
      header,
      "",
      `Processo nº [Nº do processo] – Origem: [Vara/Comarca]`,
      "",
      `${autor}, devidamente qualificado(a) nos autos da ação em epígrafe, por seus procuradores in fine subscritos, vem, respeitosamente, à presença de Vossa Excelência, com fundamento no art. [art. legal] do CPC, interpor o presente`,
      "",
      tituloAcao,
      "",
      `em face de ${reu}, pelas razões de fato e de direito a seguir aduzidas, requerendo a juntada das presentes razões.`,
    ].join("\n")
  }

  return [
    header,
    "",
    `${qualificacaoBlock(autor)}, por meio de seus advogados, vem requerer ${peca.label}, em face de ${qualificacaoBlock(reu)}.`,
  ].join("\n")
}

/**
 * Bloco 2 — DOS FATOS. Usa a narrativa fornecida pelo advogado e
 * embrulha em moldura forense.
 */
function contentFatos(signals: CaseSignals): string {
  const fatos = signals.fatos.trim()
  if (!fatos) {
    return [
      "Os fatos que ensejaram o ajuizamento da presente ação podem ser sintetizados nos seguintes termos:",
      "",
      "[Inserir narrativa fática em ordem cronológica, individualizando cada conduta da parte adversa e seus respectivos efeitos sobre a esfera jurídica da parte Autora.]",
      "",
      "Cada fato narrado encontra-se devidamente lastreado nos documentos colacionados aos autos, conforme remissões adiante.",
    ].join("\n")
  }

  return [
    "Os fatos que ensejaram o ajuizamento da presente ação podem ser sintetizados nos seguintes termos:",
    "",
    fatos,
    "",
    "A narrativa acima encontra integral respaldo no conjunto documental anexo, sendo cada elemento fático passível de comprovação por via documental, testemunhal e demais meios em direito admitidos, observado o art. 369 do CPC.",
  ].join("\n")
}

/**
 * Bloco 3 — DO DIREITO (cabeçalho). Os subtópicos de fundamentação
 * carregam o detalhamento doutrinário/jurisprudencial.
 */
function contentDireito(signals: CaseSignals, peca: Peca): string {
  return [
    `À luz dos fatos acima delineados, impõe-se a procedência integral dos pedidos, conforme se demonstrará nos subtópicos a seguir, à luz da legislação aplicável, da doutrina autorizada e da jurisprudência consolidada dos Tribunais brasileiros.`,
    "",
    `Versa a presente ação sobre matéria afeta ao Direito ${peca.category}, regendo-se pelos diplomas normativos pertinentes, com especial relevo aos princípios constitucionais e infraconstitucionais que norteiam o tema.`,
  ].join("\n")
}

/**
 * Bloco 4 — DOS PEDIDOS. Lista numerada padrão.
 */
function contentPedidos(signals: CaseSignals, peca: Peca): string {
  const v = signals.values
  const pedidosCustom = clean(v["pedidos"]) || clean(v["pedidosFinais"])
  if (pedidosCustom) {
    return [
      "Diante do exposto, requer-se a Vossa Excelência:",
      "",
      pedidosCustom,
      "",
      "Termos em que pede deferimento.",
    ].join("\n")
  }

  return [
    "Diante de todo o exposto, requer-se a Vossa Excelência:",
    "",
    "(a) a citação da parte Ré, no endereço declinado, para, querendo, contestar a presente ação, sob pena de revelia e confissão quanto à matéria de fato (arts. 344 e seguintes do CPC);",
    "",
    "(b) a procedência integral dos pedidos formulados, com a [condenação / declaração / constituição] correspondente nos exatos termos da causa de pedir;",
    "",
    "(c) a condenação da parte Ré ao pagamento das custas processuais, despesas e honorários advocatícios sucumbenciais, em percentual a ser arbitrado por este Juízo, observados os parâmetros do art. 85, §§ 2º e 8º, do CPC;",
    "",
    "(d) a produção de todas as provas em direito admitidas, especialmente a documental, testemunhal, pericial e o depoimento pessoal da parte adversa, na forma do art. 369 do CPC;",
    "",
    "(e) os benefícios da justiça gratuita, nos termos do art. 98 do CPC, em face da hipossuficiência econômica do(a) Autor(a);",
    "",
    "(f) o regular processamento do feito até final julgamento.",
  ].join("\n")
}

function contentProvas(signals: CaseSignals): string {
  const docs = signals.hasDocs
  const test = signals.hasTestemunhas
  return [
    "Protesta a parte Autora pela produção de todas as provas em direito admitidas, sem exceção, especialmente:",
    "",
    `(i) prova documental, consistente naquela já carreada com a presente inicial${docs ? "" : " e na que vier a ser oportunamente juntada"};`,
    `(ii) prova testemunhal, ${test ? "com rol que será apresentado em momento oportuno" : "se necessária"}, observando-se o disposto no art. 357 do CPC;`,
    `(iii) prova pericial, caso entenda este Juízo necessária à elucidação das alegações;`,
    `(iv) depoimento pessoal da parte Ré, sob pena de confissão (art. 385 do CPC);`,
    `(v) inversão do ônus da prova, quando aplicável, especialmente em hipóteses regidas pela legislação consumerista (art. 6º, VIII, do CDC).`,
  ].join("\n")
}

function contentValorCausa(signals: CaseSignals): string {
  const v = signals.values
  const valor = clean(v["valorCausa"]) || clean(v["valor"]) || ""
  if (valor) {
    return [
      `Atribui-se à causa o valor de ${valor}, observados os critérios objetivos do art. 292 do CPC, para fins fiscais e processuais.`,
    ].join("\n")
  }
  return [
    "Atribui-se à causa o valor de R$ [VALOR], observados os critérios do art. 292 do CPC, para fins fiscais e processuais. A definição do quantum considera [a soma do principal e acessórios pleiteados / o conteúdo econômico imediato da pretensão / o proveito econômico esperado], em conformidade com a jurisprudência consolidada.",
  ].join("\n")
}

function contentTutela(signals: CaseSignals): string {
  if (signals.hasUrgencia) {
    return [
      "Pleiteia-se, com fundamento no art. 300 do CPC, a concessão de TUTELA PROVISÓRIA DE URGÊNCIA em caráter ANTECIPADO/CAUTELAR.",
      "",
      "A probabilidade do direito (fumus boni iuris) emerge clara dos elementos amealhados nos autos, conforme exaustivamente demonstrado nos tópicos precedentes. O perigo de dano ou de risco ao resultado útil do processo (periculum in mora) consubstancia-se na [especificar circunstância concreta de urgência], cujo aguardo do desfecho ordinário do processo causaria prejuízos irreparáveis ou de difícil reparação à parte Autora.",
      "",
      "A medida postulada é, ademais, plenamente reversível em seus efeitos, atendendo, com isso, à exigência do § 3º do art. 300 do CPC.",
    ].join("\n")
  }
  return [
    "Não obstante a viabilidade abstrata da tutela provisória nos termos do art. 300 do CPC, a parte Autora reserva-se o direito de postulá-la em caráter incidental, caso o desenvolvimento processual venha a evidenciar a presença concomitante dos requisitos legais.",
  ].join("\n")
}

function contentPreliminares(): string {
  return [
    "Preliminarmente, suscitam-se as questões abaixo, que devem ser resolvidas antes do exame do mérito da causa, na forma do art. 337 do CPC:",
    "",
    "(i) [especificar preliminar — inépcia, ilegitimidade, prescrição, decadência, conexão, litispendência, coisa julgada, incompetência etc.];",
    "(ii) [outras preliminares cabíveis à hipótese].",
    "",
    "Cada preliminar comporta exame autônomo, devendo ser acolhida com os respectivos efeitos legais antes do enfrentamento meritório.",
  ].join("\n")
}

function contentMeritoImpugnacao(signals: CaseSignals): string {
  return [
    "No mérito, a pretensão da parte adversa não merece prosperar. Cada um dos pontos da narrativa contraposta será especificamente impugnado, na forma do art. 341 do CPC, sob pena de presunção de veracidade dos fatos não impugnados.",
    "",
    signals.fatos
      ? `Os fatos efetivamente ocorridos, na perspectiva desta parte, são os seguintes: ${signals.fatos}`
      : "[Inserir contranarrativa fática, refutando ponto a ponto a inicial e construindo a versão dos fatos sob o prisma desta parte.]",
    "",
    "A correta análise das alegações, à luz dos elementos probatórios dos autos, conduz à improcedência da pretensão deduzida na inicial.",
  ].join("\n")
}

function contentFecho(): string {
  return [
    "Termos em que,",
    "Pede deferimento.",
    "",
    "[Cidade], [data].",
    "",
    "______________________________",
    "[Nome do(a) Advogado(a)]",
    "OAB/[UF] [número]",
  ].join("\n")
}

/**
 * Roteador principal: dado o título normalizado do tópico, devolve o
 * conteúdo redigido apropriado.
 */
function contentFor(
  title: string,
  signals: CaseSignals,
  peca: Peca,
): string {
  const t = title.toUpperCase()

  if (
    topicHasKeyword(t, [
      "ENDEREÇAMENTO",
      "QUALIFICAÇÃO",
      "PARTES",
      "CABEÇALHO",
      "ABERTURA",
    ])
  ) {
    return contentEnderecamento(signals, peca)
  }

  if (topicHasKeyword(t, ["PRELIMIN"])) {
    return contentPreliminares()
  }

  if (topicHasKeyword(t, ["MÉRITO", "MERITO", "IMPUGNAÇÃO", "CONTESTAÇÃO"])) {
    return contentMeritoImpugnacao(signals)
  }

  if (topicHasKeyword(t, ["FATO", "NARRATIV", "SÍNTESE"])) {
    return contentFatos(signals)
  }

  if (topicHasKeyword(t, ["DIREITO", "FUNDAMENT"])) {
    return contentDireito(signals, peca)
  }

  if (topicHasKeyword(t, ["TUTELA", "URGÊNC", "LIMINAR"])) {
    return contentTutela(signals)
  }

  if (topicHasKeyword(t, ["PROVA"])) {
    return contentProvas(signals)
  }

  if (topicHasKeyword(t, ["VALOR DA CAUSA"])) {
    return contentValorCausa(signals)
  }

  if (
    topicHasKeyword(t, [
      "FECHO",
      "DEFERIMENTO",
      "ASSINATURA",
      "ENCERRAMENTO",
    ])
  ) {
    return contentFecho()
  }

  if (topicHasKeyword(t, ["PEDIDO", "REQUERIMENTO"])) {
    return contentPedidos(signals, peca)
  }

  if (topicHasKeyword(t, ["RAZÕ", "RAZÕES"])) {
    return [
      "As razões recursais que ora se deduzem demonstram, de forma cabal, que o decisum recorrido merece reforma, pelos fundamentos a seguir articulados.",
    ].join("\n")
  }

  // Default — cap��tulo intermediário
  return [
    `O presente capítulo trata especificamente de ${title.toLowerCase()}, à luz dos fatos e da legislação aplicável.`,
    "",
    "[Desenvolver argumentação técnica detalhada, com base nos elementos do caso concreto e nos diplomas normativos pertinentes.]",
  ].join("\n")
}

function strategyFor(
  baseTitle: string,
  signals: CaseSignals,
  peca: Peca,
): string {
  const t = baseTitle.toUpperCase()
  const partesNote = ""

  if (topicHasKeyword(t, ["ENDEREÇAMENTO", "QUALIFICAÇÃO", "PARTES"])) {
    return "Endereçar à vara competente conforme regras de competência aplicáveis (CPC arts. 42-66). Qualificar com precisão as partes — nome civil, nacionalidade, estado civil, profissão, RG/CPF, domicílio, e-mail (art. 319, II do CPC)."
  }
  if (topicHasKeyword(t, ["FATO"])) {
    return (
      "Narrar os fatos em ordem cronológica, individualizando cada conduta e seus efeitos. Vincular cada fato a um documento ou prova futura. Antecipar argumentos defensivos previsíveis e refutá-los desde a inicial." +
      (signals.fatos
        ? ` Núcleo fático já mapeado: "${signals.fatos.slice(0, 200)}".`
        : "")
    )
  }
  if (topicHasKeyword(t, ["DIREITO", "FUNDAMENT"])) {
    return "Construir a tese jurídica em camadas: (i) base legal nuclear; (ii) doutrina majoritária; (iii) jurisprudência dos tribunais alvo. Refutar antecipadamente as teses defensivas previsíveis e amarrar cada fundamento aos fatos narrados."
  }
  if (topicHasKeyword(t, ["TUTELA", "URGÊNC", "LIMINAR"])) {
    return signals.hasUrgencia
      ? "Demonstrar a probabilidade do direito (fumus boni iuris) e o perigo de dano ou de risco ao resultado útil do processo (periculum in mora), nos termos do art. 300 do CPC."
      : "Avaliar a real necessidade da tutela. Se mantida, demonstrar fumus + periculum + reversibilidade (art. 300 do CPC) com elementos concretos."
  }
  if (topicHasKeyword(t, ["PEDIDO", "REQUERIMENTO"])) {
    return "Estruturar o rol de pedidos em ordem lógica e numerada. Cada item deve ser autônomo, claro e congruente com a causa de pedir."
  }
  if (topicHasKeyword(t, ["PROVA"])) {
    return "Protestar pela produção de todas as provas em direito admitidas, especificando cada modalidade conforme a pertinência ao caso."
  }
  if (topicHasKeyword(t, ["VALOR DA CAUSA"])) {
    return "Atribuir valor da causa observando os critérios do art. 292 do CPC, com cálculo demonstrado e atualizado."
  }
  if (topicHasKeyword(t, ["FECHO"])) {
    return "Encerrar formalmente com 'Termos em que pede deferimento', local, data e assinatura do procurador."
  }
  return `Estruturar essa seção com lastro nos fundamentos próprios de ${peca.label}.${partesNote}`
}

/* ============================================================ */
/* Construtor determinístico de outline                           */
/* ============================================================ */

function injectLegalSubtopics(
  topics: OutlineTopic[],
  category: string,
): OutlineTopic[] {
  const seeds =
    SUBTOPICS_BY_CATEGORY[category] ?? SUBTOPICS_BY_CATEGORY["Cível"]
  return topics.map((t, i) => {
    const isLegal = topicHasKeyword(t.title, [
      "DIREITO",
      "FUNDAMENT",
      "MÉRITO",
      "MERITO",
    ])
    if (!isLegal) return t
    if (t.subtopics.length > 0) return t
    const subtopics: OutlineSubtopic[] = seeds.map((s, idx) => ({
      id: uid(`${i + 1}_${idx + 1}`),
      number: `${i + 1}.${idx + 1}`,
      title: s.title,
      strategy: s.strategy,
      content: s.content,
      jurisprudence: [],
    }))
    return { ...t, subtopics }
  })
}

function deterministicOutline(
  peca: Peca,
  signals: CaseSignals,
  extension: "objetivo" | "extensivo",
): OutlineTopic[] {
  const base =
    peca.spec.estrutura.length > 0
      ? peca.spec.estrutura
      : [
          "Endereçamento e qualificação das partes",
          "I — Dos Fatos",
          "II — Do Direito",
          "III — Dos Pedidos",
          "IV — Das Provas",
          "Fecho com pedido de deferimento",
        ]

  // ============================================================
  // PROTEÇÃO ESTRUTURAL: o PRIMEIRO card da prévia DEVE ser sempre
  // o cabeçalho da peça (endereçamento + qualificação completa das
  // partes), exatamente como mandam o art. 319 do CPC e a praxe
  // forense brasileira. Mesclamos os dois primeiros itens da
  // `peca.spec.estrutura` quando o catálogo separa Endereçamento e
  // Qualificação — assim NUNCA o usuário vê "QUALIFICAÇÃO" como
  // primeiro card, conforme já reportado.
  // ============================================================
  const normalized = normalizeStructureHeader(base)

  const max = extension === "extensivo" ? 12 : 10
  const sliced = normalized.slice(0, max)

  const topics: OutlineTopic[] = sliced.map((raw, i) => {
    const title = normalizeTitle(raw)
    return {
      id: uid(String(i + 1)),
      number: String(i + 1),
      title,
      strategy: strategyFor(title, signals, peca),
      content: contentFor(title, signals, peca),
      jurisprudence: [],
      subtopics: [],
    }
  })

  return injectLegalSubtopics(topics, signals.category)
}

/**
 * Garante que o PRIMEIRO item da estrutura seja sempre um único bloco de
 * "ENDEREÇAMENTO E QUALIFICAÇÃO DAS PARTES" (cabeçalho completo da peça),
 * resolvendo dois problemas reportados:
 *
 *  - quando o catálogo separa "Endereçamento" de "Qualificação", o card
 *    1 podia exibir só "QUALIFICAÇÃO" se o `topicHasKeyword` casasse
 *    primeiro com a qualificação;
 *  - cards 1 e 2 acabavam ambos chamando `contentEnderecamento`, gerando
 *    conteúdo duplicado.
 *
 * Estratégia: detectamos os dois primeiros itens cujos títulos batem com
 * keywords de cabeçalho (endereçamento, qualificação, partes, cabeçalho,
 * abertura) e os colapsamos num único título canônico.
 */
function normalizeStructureHeader(base: string[]): string[] {
  if (base.length === 0) return base
  const headerKeywords = [
    "ENDEREÇAMENTO",
    "QUALIFICAÇÃO",
    "PARTES",
    "CABEÇALHO",
    "ABERTURA",
    "IDENTIFICAÇÃO",
  ]
  const isHeader = (s: string) => topicHasKeyword(s.toUpperCase(), headerKeywords)

  const first = base[0]
  const second = base[1]

  // Caso comum: dois primeiros itens são header → mescla.
  if (isHeader(first) && second && isHeader(second)) {
    return [
      "Endereçamento e qualificação das partes",
      ...base.slice(2),
    ]
  }

  // Catálogo já tem um único card de header → preserva.
  if (isHeader(first)) return base

  // Catálogo não tem header explícito → prepend obrigatório.
  return ["Endereçamento e qualificação das partes", ...base]
}

/* ============================================================ */
/* Camada de enriquecimento via IA (overlay opcional)             */
/* ============================================================ */

interface AiOverlay {
  topics?: Array<{
    number?: string
    title?: string
    strategy?: string
    subtopics?: Array<{
      number?: string
      title?: string
      strategy?: string
    }>
  }>
}

async function enhanceWithAi(
  outline: OutlineTopic[],
  peca: Peca,
  values: Record<string, string>,
  answers: Record<string, string>,
  tribunals: string[],
  intel: string,
  extension: "objetivo" | "extensivo",
): Promise<OutlineTopic[]> {
  if (outline.length === 0) return outline

  const filledFields = peca.fields
    .map((f) => {
      const v = clean(values[f.id])
      if (!v) return null
      return `- ${f.label}: ${v.slice(0, 320)}`
    })
    .filter(Boolean)
    .join("\n")

  const filledAnswers = Object.entries(answers)
    .filter(([, v]) => clean(v))
    .map(([k, v]) => `- ${k}: ${clean(v).slice(0, 280)}`)
    .join("\n")

  const skeleton = outline
    .map((t) => {
      const subs = t.subtopics
        .map((s) => `  - ${s.number} ${s.title}`)
        .join("\n")
      return `${t.number}. ${t.title}${subs ? `\n${subs}` : ""}`
    })
    .join("\n")

  const system = [
    "Você é ROSS, redator forense brasileiro top-tier.",
    "Sua tarefa: AFIAR as 'strategy' (parágrafos curtos, 2-4 frases) de uma estrutura de peça que JÁ FOI ESCOLHIDA pelo advogado.",
    "REGRAS RÍGIDAS:",
    "- NÃO altere `number` nem `title` de nenhum tópico/subtópico.",
    "- Devolva o MESMO conjunto de tópicos/subtópicos com `strategy` reescrita, mais técnica, casada com os fatos do caso.",
    "- NÃO invente súmulas com número falso, REsp/RE específicos ou nomes de doutrinadores. Pode mencionar 'jurisprudência consolidada do STJ', 'doutrina majoritária' etc.",
    "- Devolva APENAS JSON válido no schema:",
    `{"topics":[{"number":"1","title":"...","strategy":"...","subtopics":[{"number":"5.1","title":"...","strategy":"..."}]}]}`,
  ].join("\n")

  const prompt = [
    `## PEÇA: ${peca.label} (${peca.category})`,
    `Extensão: ${
      extension === "extensivo"
        ? "EXTENSIVA — fundamentação ampla"
        : "OBJETIVA — direta e enxuta"
    }.`,
    "",
    `## ESTRUTURA APROVADA (mantenha intacta — só refine 'strategy')`,
    skeleton,
    "",
    filledFields ? `## DADOS DO CASO\n${filledFields}` : "",
    filledAnswers
      ? `\n## RESPOSTAS COMPLEMENTARES\n${filledAnswers}`
      : "",
    intel ? `\n## BRIEFING SHERLOCK\n${intel.slice(0, 1100)}` : "",
    tribunals.length
      ? `\n## TRIBUNAIS-ALVO\n${tribunals.join(", ")}`
      : "",
    "",
    "Devolva o JSON com a MESMA estrutura, apenas com 'strategy' aprimorada.",
  ]
    .filter(Boolean)
    .join("\n")

  try {
    // TIMEOUT DURO de 8s sobre a chamada do modelo. Se o OpenRouter
    // estiver saturado, descarta o overlay e devolve o outline determinístico.
    // Isso garante que a rota NUNCA passa de ~9s, bem dentro de maxDuration=30s.
    const aiResult = await Promise.race([
      generateLegalJson<AiOverlay>({
        system,
        prompt,
        temperature: 0.3,
        maxOutputTokens: 2800,
      }),
      new Promise<{ data: AiOverlay | null }>((_, rej) =>
        setTimeout(() => rej(new Error("ai-overlay-timeout-8s")), 8000),
      ),
    ])
    const data = aiResult?.data
    if (!data || !Array.isArray(data.topics)) return outline

    const overlayByNum = new Map<
      string,
      { strategy?: string; subs: Map<string, string> }
    >()
    for (const ot of data.topics) {
      const num = clean(ot.number)
      if (!num) continue
      const subs = new Map<string, string>()
      if (Array.isArray(ot.subtopics)) {
        for (const os of ot.subtopics) {
          const sn = clean(os.number)
          const st = clean(os.strategy)
          if (sn && st) subs.set(sn, st)
        }
      }
      overlayByNum.set(num, {
        strategy: clean(ot.strategy) || undefined,
        subs,
      })
    }

    return outline.map((t) => {
      const o = overlayByNum.get(t.number)
      if (!o) return t
      return {
        ...t,
        strategy:
          o.strategy && o.strategy.length > 30
            ? o.strategy.slice(0, 700)
            : t.strategy,
        subtopics: t.subtopics.map((s) => {
          const ns = o.subs.get(s.number)
          return ns && ns.length > 25
            ? { ...s, strategy: ns.slice(0, 600) }
            : s
        }),
      }
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.log(
      "[v0] ross outline ai overlay skipped:",
      msg.slice(0, 140),
    )
    return outline
  }
}

/* ============================================================ */
/* Handler                                                         */
/* ============================================================ */

export async function POST(req: Request) {
  const t0 = Date.now()
  let body: Body = {}
  try {
    body = (await req.json()) as Body
  } catch {
    /* fall through */
  }

  const peca = body.pecaId ? getPecaById(body.pecaId) : undefined
  if (!peca) {
    console.log("[v0] ross.outline POST 400 — peça não reconhecida:", body.pecaId)
    return NextResponse.json(
      { error: "Tipo de peça não reconhecido.", topics: [] },
      { status: 400 },
    )
  }

  console.log("[v0] ross.outline POST start", {
    pecaId: peca.id,
    extension: body.extension,
    tribunals: body.tribunals?.length ?? 0,
  })

  const values = body.values ?? {}
  const answers = body.questionAnswers ?? {}
  const tribunals = Array.isArray(body.tribunals) ? body.tribunals : []
  const intel = clean(body.sherlockIntel)
  const extension = body.extension === "extensivo" ? "extensivo" : "objetivo"

  const signals = readSignals(peca, values, answers)

  // Camada 1 — determinística (SEMPRE produz outline completo + content)
  let outline = deterministicOutline(peca, signals, extension)
  console.log(
    "[v0] ross.outline deterministic ready —",
    outline.length,
    "tópicos em",
    Date.now() - t0,
    "ms",
  )

  // Camada 2 — IA refina apenas as 'strategy' (best-effort, com timeout duro)
  try {
    outline = await enhanceWithAi(
      outline,
      peca,
      values,
      answers,
      tribunals,
      intel,
      extension,
    )
  } catch (err) {
    console.log(
      "[v0] ross.outline ai overlay error:",
      err instanceof Error ? err.message : String(err),
    )
  }

  console.log(
    "[v0] ross.outline POST done —",
    outline.length,
    "tópicos em",
    Date.now() - t0,
    "ms",
  )

  return NextResponse.json({
    topics: outline,
    usedModel: "ross-deterministic+ai-overlay",
  })
}
