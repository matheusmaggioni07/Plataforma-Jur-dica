/**
 * Ross — Geração da ESTRUTURA EDITÁVEL da peça.
 *
 * Política: outline DETERMINÍSTICO sempre tem prioridade.
 *
 *   1. A spec.estrutura da peça (em peca-catalog) já dita o esqueleto canônico.
 *   2. Aplicamos uma camada de heurística por categoria (Cível, Trabalhista,
 *      Penal, Família, Tributário, Consumidor, Previdenciário, Empresarial,
 *      Recursos, Extrajudicial) que adiciona subtópicos jurídicos no
 *      capítulo "DO DIREITO" e ajusta numeração forense.
 *   3. Cada tópico tem uma `strategy` específica para o CASO — usando os
 *      campos preenchidos, as respostas das perguntas personalizadas e a
 *      inteligência do Sherlock para personalizar.
 *   4. A IA é chamada DEPOIS, em modo "enhancement-only": ela pode
 *      reescrever as `strategy` para deixá-las mais finas, mas NÃO pode
 *      apagar tópicos nem mudar títulos. Se a IA falhar/timeout, o
 *      determinístico já cobre 100% e o advogado vê outline cheio.
 *
 * O resultado: o usuário NUNCA vê estrutura vazia — mesmo sem chave de IA,
 * o Ross entrega um esqueleto profissional, com numeração 1, 2, 3, 5.1, 5.2…
 * estilo forense brasileiro, pronto para edição.
 */

import { NextResponse } from "next/server"
import { generateLegalJson } from "@/lib/ai/openrouter"
import { getPecaById, type Peca } from "@/lib/ai/peca-catalog"

export const maxDuration = 30

export interface JurisHit {
  court?: string | null
  title: string
  snippet?: string
  link: string
  date?: string | null
}

export interface OutlineSubtopic {
  id: string
  number: string
  title: string
  strategy: string
  jurisprudence: JurisHit[]
}

export interface OutlineTopic {
  id: string
  number: string
  title: string
  strategy: string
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

/**
 * Limpa um título como o que vem da spec.estrutura
 * (ex.: "I — Dos Fatos") e converte em CAIXA-ALTA forense.
 */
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

/* ============================================================ */
/* Subtópicos canônicos do "DO DIREITO" por categoria             */
/* ============================================================ */

interface SubtopicSeed {
  title: string
  strategy: string
}

const SUBTOPICS_BY_CATEGORY: Record<string, SubtopicSeed[]> = {
  Cível: [
    {
      title: "DA CONFIGURAÇÃO DO ATO ILÍCITO E DO DEVER DE INDENIZAR",
      strategy:
        "Demonstrar a subsunção da conduta aos arts. 186 e 927 do CC. Pinçar o nexo entre a ação/omissão e o dano, refutando antecipadamente alegação de ausência de ilicitude.",
    },
    {
      title: "DO NEXO DE CAUSALIDADE E DA COMPROVAÇÃO DOS DANOS SUPORTADOS",
      strategy:
        "Estabelecer o liame causal entre a conduta e o resultado lesivo. Discriminar danos materiais (emergentes/lucros cessantes) e morais, com lastro probatório e parâmetros do STJ para o quantum.",
    },
    {
      title:
        "DA NECESSIDADE DE EXPOSIÇÃO CLARA DOS FATOS E FUNDAMENTOS PARA A PROPOSITURA DA AÇÃO",
      strategy:
        "Reforçar o atendimento ao art. 319, III, do CPC, afastando eventual alegação de inépcia (art. 330, §1º). Estrutura clara, individualização de condutas e pedidos delimitados.",
    },
  ],
  Trabalhista: [
    {
      title: "DA RELAÇÃO DE EMPREGO E DO RECONHECIMENTO DO VÍNCULO",
      strategy:
        "Demonstrar a presença simultânea dos requisitos do art. 3º da CLT — pessoalidade, não eventualidade, onerosidade e subordinação. Citar súmulas do TST aplicáveis e a primazia da realidade.",
    },
    {
      title: "DAS VERBAS RESCISÓRIAS E REFLEXOS DEVIDOS",
      strategy:
        "Detalhar cada parcela inadimplida (saldo, aviso-prévio, 13º, férias + 1/3, FGTS + 40%). Calcular reflexos sobre as demais verbas e aplicar correção monetária/juros conforme jurisprudência atual do TST/STF.",
    },
    {
      title: "DAS HORAS EXTRAS E DOS INTERVALOS SUPRIMIDOS",
      strategy:
        "Comprovar o labor extraordinário e a supressão dos intervalos intra/interjornada (arts. 71 e 66 da CLT), com reflexos em DSR, 13º, férias, FGTS e aviso. Contestar regime de banco de horas inválido.",
    },
  ],
  Penal: [
    {
      title: "DA AUSÊNCIA DE JUSTA CAUSA / DA ATIPICIDADE DA CONDUTA",
      strategy:
        "Demonstrar que o fato narrado não preenche o tipo penal imputado, seja por atipicidade formal seja por atipicidade material (princípio da insignificância, quando cabível). Pleitear absolvição sumária / trancamento.",
    },
    {
      title: "DA APLICAÇÃO DO PRINCÍPIO DO IN DUBIO PRO REO",
      strategy:
        "Sustentar a fragilidade do conjunto probatório acusatório, expondo contradições, ausência de corroboração e violação do standard de prova. Citar jurisprudência consolidada do STJ e STF.",
    },
    {
      title: "DA DOSIMETRIA E DAS CIRCUNSTÂNCIAS JUDICIAIS DESFAVORÁVEIS",
      strategy:
        "Analisar criticamente cada circunstância do art. 59 do CP e atenuantes/agravantes, demandando a fixação da pena no mínimo legal e regime menos gravoso, com base no entendimento atual dos tribunais superiores.",
    },
  ],
  Família: [
    {
      title: "DO BINÔMIO NECESSIDADE-POSSIBILIDADE",
      strategy:
        "Demonstrar a necessidade do alimentando e a possibilidade do alimentante, observando o art. 1.694 do CC. Ponderar custos efetivos e padrões de vida, com lastro em jurisprudência consolidada.",
    },
    {
      title: "DO MELHOR INTERESSE DA CRIANÇA E DO ADOLESCENTE",
      strategy:
        "Aplicar o art. 227 da CF/88 e o ECA como vetor interpretativo. Sustentar que a solução pleiteada otimiza o bem-estar afetivo, social e material do menor.",
    },
    {
      title: "DA PARTILHA E DO REGIME DE BENS APLICÁVEL",
      strategy:
        "Definir o regime patrimonial vigente, listar os bens partilháveis e refutar tentativas de ocultação ou subavaliação. Apoiar-se nos arts. 1.658 a 1.666 do CC.",
    },
  ],
  Tributário: [
    {
      title: "DA INEXIGIBILIDADE DO TRIBUTO",
      strategy:
        "Demonstrar a ilegalidade ou inconstitucionalidade da exação, atacando o aspecto material, espacial, temporal ou quantitativo da hipótese de incidência. Citar precedentes vinculantes do STF e do STJ.",
    },
    {
      title: "DA REPETIÇÃO DO INDÉBITO E DA PRESCRIÇÃO QUINQUENAL",
      strategy:
        "Pleitear restituição/compensação dos valores indevidamente recolhidos nos últimos 5 anos (art. 168 do CTN), com correção pela SELIC e juros aplicáveis.",
    },
    {
      title: "DA INAPLICABILIDADE DE MULTAS E ENCARGOS",
      strategy:
        "Refutar a aplicação de multa moratória/punitiva diante da boa-fé e da existência de discussão jurídica relevante. Invocar súmulas vinculantes e jurisprudência consolidada.",
    },
  ],
  Consumidor: [
    {
      title: "DA CARACTERIZAÇÃO DA RELAÇÃO DE CONSUMO E DA INVERSÃO DO ÔNUS DA PROVA",
      strategy:
        "Aplicar os arts. 2º e 3º do CDC. Pleitear inversão do ônus da prova (art. 6º, VIII), sustentando hipossuficiência técnica e verossimilhança das alegações.",
    },
    {
      title: "DO VÍCIO/DEFEITO DO PRODUTO OU SERVIÇO E DA RESPONSABILIDADE OBJETIVA",
      strategy:
        "Configurar o defeito (arts. 12 e 14 do CDC) ou o vício (arts. 18 e 20). Sustentar a responsabilidade objetiva do fornecedor, dispensando prova de culpa.",
    },
    {
      title: "DOS DANOS MORAIS E DA TEORIA DO DESVIO PRODUTIVO DO CONSUMIDOR",
      strategy:
        "Quantificar dano moral conforme parâmetros do STJ. Invocar a tese do desvio produtivo (Marcos Dessaune) para demandar reparação pelo tempo perdido em SAC, deslocamentos e tentativas frustradas.",
    },
  ],
  Previdenciário: [
    {
      title: "DO PREENCHIMENTO DOS REQUISITOS LEGAIS DO BENEFÍCIO",
      strategy:
        "Demonstrar, com lastro documental, a presença simultânea dos requisitos legais (carência, qualidade de segurado, fato gerador). Citar a Lei 8.213/91 e regulamento atual.",
    },
    {
      title: "DA AVERBAÇÃO DE TEMPO ESPECIAL/RURAL/SERVIÇO PÚBLICO",
      strategy:
        "Pleitear o reconhecimento de períodos não computados pelo INSS, juntando PPP, LTCAT, anotações na CTPS e início de prova material complementado por testemunhal, conforme jurisprudência da TNU/STJ.",
    },
    {
      title: "DA REVISÃO DA RENDA MENSAL INICIAL E DOS ATRASADOS",
      strategy:
        "Revisar critérios da RMI, recálculo do salário-de-benefício e tetos posteriores. Pedir pagamento dos atrasados nos últimos 5 anos, com correção monetária e juros legais.",
    },
  ],
  "Empresarial e Imobiliário": [
    {
      title: "DA OBSERVÂNCIA DOS REQUISITOS CONTRATUAIS E DA LEGALIDADE DOS TERMOS",
      strategy:
        "Confirmar que o contrato preenche os requisitos do art. 104 do CC e cumpre a função social (art. 421). Refutar nulidades e cláusulas abusivas eventualmente arguidas.",
    },
    {
      title: "DA OBRIGAÇÃO INADIMPLIDA E DOS EFEITOS DO INADIMPLEMENTO",
      strategy:
        "Configurar o inadimplemento contratual (arts. 389 e 475 do CC), seus efeitos jurídicos (resolução, perdas e danos, cláusula penal) e a mora ex re/ex persona aplicável.",
    },
    {
      title: "DA TEORIA DA IMPREVISÃO E DA REVISÃO CONTRATUAL — INAPLICABILIDADE",
      strategy:
        "Refutar tentativas de aplicação dos arts. 317 e 478 do CC quando ausente onerosidade excessiva imprevisível, preservando a força obrigatória dos contratos (pacta sunt servanda).",
    },
  ],
  Recursos: [
    {
      title: "DOS REQUISITOS DE ADMISSIBILIDADE",
      strategy:
        "Demonstrar tempestividade, preparo, legitimidade, interesse e cabimento. No REsp/RE, expor o prequestionamento e a repercussão geral/relevância da questão federal/constitucional.",
    },
    {
      title: "DAS RAZÕES DE REFORMA / NULIDADE",
      strategy:
        "Atacar pontualmente cada fundamento da decisão recorrida, demonstrando error in judicando e/ou error in procedendo. Indicar dispositivos legais violados e divergência jurisprudencial.",
    },
    {
      title: "DOS PRECEDENTES VINCULANTES APLICÁVEIS À HIPÓTESE",
      strategy:
        "Indicar súmulas, teses repetitivas e precedentes vinculantes (art. 927 do CPC) que impõem solução diversa, conduzindo à reforma do julgado.",
    },
  ],
  Extrajudicial: [
    {
      title: "DA EXIGIBILIDADE, LIQUIDEZ E CERTEZA DA OBRIGAÇÃO",
      strategy:
        "Demonstrar que o título preenche os requisitos do art. 783 do CPC. Discriminar valores, juros e correção, anexando demonstrativo de cálculos atualizado.",
    },
    {
      title: "DOS REQUISITOS LEGAIS PARA A MEDIDA EXTRAJUDICIAL",
      strategy:
        "Detalhar a base legal específica do procedimento (Lei do Distrato, Lei 9.514/97 etc.), demonstrando o cumprimento integral dos requisitos formais e prazos pela parte requerente.",
    },
  ],
}

/* ============================================================ */
/* Construtor determinístico de outline                           */
/* ============================================================ */

interface CaseSignals {
  hasUrgencia: boolean
  hasValor: boolean
  hasDocs: boolean
  hasTestemunhas: boolean
  fatosShort: string
  partesShort: string
  category: string
}

function readSignals(
  peca: Peca,
  values: Record<string, string>,
  answers: Record<string, string>,
): CaseSignals {
  const fatos = clean(values["fatos"]) || clean(values["impugnacaoFatos"])
  const partesShort =
    clean(values["partes"]) ||
    [clean(values["qualificacaoAutor"]), clean(values["qualificacaoReu"])]
      .filter(Boolean)
      .join(" × ")
  const fatosShort = fatos.slice(0, 220)

  const allText = [
    fatos,
    ...Object.values(values),
    ...Object.values(answers),
  ]
    .join(" ")
    .toLowerCase()

  return {
    hasUrgencia: /urgent|tutela|liminar|risco|perigo|irrepar/.test(allText),
    hasValor: /R\$|valor|indeniz|danos materiais|lucros cessantes/i.test(allText),
    hasDocs: /document|comprovant|prova|anexo|juntad/.test(allText),
    hasTestemunhas: /testemunh/.test(allText),
    fatosShort,
    partesShort,
    category: peca.category,
  }
}

/**
 * Gera estratégia personalizada para um tópico, citando partes/fatos
 * quando presentes — para deixar a outline com cara de "minha peça",
 * não de template.
 */
function strategyFor(
  baseTitle: string,
  signals: CaseSignals,
  peca: Peca,
): string {
  const t = baseTitle.toUpperCase()
  const partesNote = signals.partesShort
    ? ` Aplicar à dinâmica entre ${signals.partesShort.slice(0, 80)}.`
    : ""

  if (topicHasKeyword(t, ["ENDEREÇAMENTO", "QUALIFICAÇÃO", "PARTES"])) {
    return (
      "Endereçar à vara competente conforme regras de competência aplicáveis (CPC arts. 42-66). Qualificar com precisão as partes — nome civil, nacionalidade, estado civil, profissão, RG/CPF, domicílio, e-mail (art. 319, II do CPC)." +
      partesNote
    )
  }

  if (topicHasKeyword(t, ["FATO"])) {
    return (
      "Narrar os fatos em ordem cronológica, individualizando cada conduta e seus efeitos. Vincular cada fato a um documento ou prova futura. Antecipar argumentos defensivos previsíveis e refutá-los desde a inicial." +
      (signals.fatosShort
        ? ` Núcleo fático já mapeado: "${signals.fatosShort}".`
        : "")
    )
  }

  if (topicHasKeyword(t, ["DIREITO", "FUNDAMENT"])) {
    return (
      "Construir a tese jurídica em camadas: (i) base legal nuclear; (ii) doutrina majoritária; (iii) jurisprudência dos tribunais alvo. Refutar antecipadamente as teses defensivas previsíveis e amarrar cada fundamento aos fatos narrados." +
      partesNote
    )
  }

  if (topicHasKeyword(t, ["TUTELA", "URGÊNC", "LIMINAR"])) {
    return signals.hasUrgencia
      ? "Demonstrar a probabilidade do direito (fumus boni iuris) e o perigo de dano ou de risco ao resultado útil do processo (periculum in mora), nos termos do art. 300 do CPC. Indicar elementos concretos do caso que evidenciam a urgência."
      : "Avaliar a real necessidade da tutela. Se mantida, demonstrar fumus + periculum + reversibilidade (art. 300 do CPC) com elementos concretos. Caso contrário, considerar removê-la para evitar enfraquecimento da peça."
  }

  if (topicHasKeyword(t, ["PEDIDO", "REQUERIMENTO"])) {
    return (
      "Estruturar o rol de pedidos em ordem lógica e numerada. Cada item deve ser autônomo, claro e congruente com a causa de pedir. Incluir pedidos cumulados, alternativos e sucessivos quando cabíveis (CPC arts. 322-329)."
    )
  }

  if (topicHasKeyword(t, ["PROVA"])) {
    return signals.hasDocs || signals.hasTestemunhas
      ? "Protestar provadamente pela produção de todas as provas em direito admitidas, especificando: documental (já juntada e a juntar), testemunhal (rol a oportunizar), pericial e demais cabíveis. Pleitear inversão do ônus quando aplicável."
      : "Indicar com objetividade as provas que se pretende produzir, justificando a pertinência de cada uma. Ressalvar a possibilidade de protestar por outras em momento oportuno (art. 369 do CPC)."
  }

  if (topicHasKeyword(t, ["VALOR DA CAUSA"])) {
    return (
      "Atribuir valor da causa observando os critérios do art. 292 do CPC, com cálculo demonstrado e atualizado. Pleitear gratuidade processual quando cabível (art. 98 do CPC)."
    )
  }

  if (topicHasKeyword(t, ["FECHO", "DEFERIMENTO", "ASSINATURA"])) {
    return (
      "Encerrar formalmente com 'Termos em que pede deferimento', local, data e assinatura do procurador. Incluir nota de gratuidade ou outros adendos relevantes."
    )
  }

  if (topicHasKeyword(t, ["PRELIMIN"])) {
    return (
      "Levantar todas as preliminares cabíveis (inépcia, ilegitimidade, prescrição, decadência, conexão, litispendência, coisa julgada). Tratá-las de forma autônoma para que cada uma esgote o exame antes do mérito."
    )
  }

  if (topicHasKeyword(t, ["MÉRITO", "MERITO", "IMPUGNAÇÃO"])) {
    return (
      "Refutar especificamente cada fato narrado pela contraparte (art. 341 do CPC). Construir contranarrativa com lastro probatório e antecipação de teses jurídicas adversárias."
    )
  }

  if (topicHasKeyword(t, ["RAZÕ", "RAZÕES", "FUNDAMENTO"])) {
    return (
      "Atacar ponto a ponto os fundamentos da decisão recorrida. Demonstrar error in judicando e/ou error in procedendo, com indicação precisa dos dispositivos violados e da divergência jurisprudencial pertinente."
    )
  }

  // Default — peça genérica de qualidade
  return `Estruturar essa seção com lastro nos fundamentos próprios de ${peca.label}. Conectar argumentos aos fatos do caso e à jurisprudência consolidada dos tribunais alvo.${partesNote}`
}

/**
 * Identifica o tópico "DO DIREITO" e injeta os subtópicos canônicos
 * da categoria — o que faz a outline ficar parecida com a do JuridicoAI
 * (1, 2, 3 DO DIREITO com 5.1, 5.2, 5.3 abaixo).
 */
function injectLegalSubtopics(
  topics: OutlineTopic[],
  category: string,
): OutlineTopic[] {
  const seeds = SUBTOPICS_BY_CATEGORY[category] ?? SUBTOPICS_BY_CATEGORY["Cível"]
  return topics.map((t, i) => {
    const isLegal = topicHasKeyword(t.title, ["DIREITO", "FUNDAMENT", "MÉRITO", "MERITO"])
    if (!isLegal) return t
    if (t.subtopics.length > 0) return t
    const subtopics: OutlineSubtopic[] = seeds.map((s, idx) => ({
      id: uid(`${i + 1}_${idx + 1}`),
      number: `${i + 1}.${idx + 1}`,
      title: s.title,
      strategy: s.strategy,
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
  const base = peca.spec.estrutura.length > 0
    ? peca.spec.estrutura
    : [
        "Endereçamento e qualificação das partes",
        "I — Dos Fatos",
        "II — Do Direito",
        "III — Dos Pedidos",
        "IV — Das Provas",
        "Fecho com pedido de deferimento",
      ]

  const max = extension === "extensivo" ? 12 : 10
  const sliced = base.slice(0, max)

  const topics: OutlineTopic[] = sliced.map((raw, i) => {
    const title = normalizeTitle(raw)
    return {
      id: uid(String(i + 1)),
      number: String(i + 1),
      title,
      strategy: strategyFor(title, signals, peca),
      jurisprudence: [],
      subtopics: [],
    }
  })

  return injectLegalSubtopics(topics, signals.category)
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

/**
 * Tenta refinar as estratégias de cada tópico usando IA. Não substitui
 * tópicos nem títulos — só aprimora a `strategy` para ficar mais fina e
 * casada com o caso. Se a IA falhar, retorna a outline original.
 */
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
    `Extensão: ${extension === "extensivo" ? "EXTENSIVA — fundamentação ampla" : "OBJETIVA — direta e enxuta"}.`,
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
    const { data } = await generateLegalJson<AiOverlay>({
      system,
      prompt,
      temperature: 0.3,
      maxOutputTokens: 2800,
    })
    if (!data || !Array.isArray(data.topics)) return outline

    const overlayByNum = new Map<string, { strategy?: string; subs: Map<string, string> }>()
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
      overlayByNum.set(num, { strategy: clean(ot.strategy) || undefined, subs })
    }

    return outline.map((t) => {
      const o = overlayByNum.get(t.number)
      if (!o) return t
      return {
        ...t,
        strategy: o.strategy && o.strategy.length > 30 ? o.strategy.slice(0, 700) : t.strategy,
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
    console.log("[v0] ross outline ai overlay skipped:", msg.slice(0, 140))
    return outline
  }
}

/* ============================================================ */
/* Handler                                                         */
/* ============================================================ */

export async function POST(req: Request) {
  let body: Body = {}
  try {
    body = (await req.json()) as Body
  } catch {
    /* fall through */
  }

  const peca = body.pecaId ? getPecaById(body.pecaId) : undefined
  if (!peca) {
    return NextResponse.json(
      { error: "Tipo de peça não reconhecido.", topics: [] },
      { status: 400 },
    )
  }

  const values = body.values ?? {}
  const answers = body.questionAnswers ?? {}
  const tribunals = Array.isArray(body.tribunals) ? body.tribunals : []
  const intel = clean(body.sherlockIntel)
  const extension = body.extension === "extensivo" ? "extensivo" : "objetivo"

  const signals = readSignals(peca, values, answers)

  // Camada 1 — determinística (SEMPRE produz outline completo)
  let outline = deterministicOutline(peca, signals, extension)

  // Camada 2 — IA refina estratégias (best-effort, com timeout próprio)
  outline = await enhanceWithAi(
    outline,
    peca,
    values,
    answers,
    tribunals,
    intel,
    extension,
  )

  return NextResponse.json({
    topics: outline,
    usedModel: "ross-deterministic+ai-overlay",
  })
}
