/**
 * Ross — PERGUNTAS PERSONALIZADAS para a peça.
 *
 *  Antes da IA escrever a peça, o Ross faz a "consulta inicial" que um
 *  bom advogado faria com o cliente. A rota é DETERMINÍSTICA primeiro
 *  (sempre devolve perguntas baseadas no que falta/categoria/fatos) e
 *  por cima tenta enriquecer via IA com perguntas ainda mais específicas.
 *
 *  Garantia: NUNCA devolve array vazio. NUNCA devolve 500. O fluxo do
 *  Ross não pode travar nesta etapa por indisponibilidade de IA.
 */

import { NextResponse } from "next/server"
import { generateLegalJson } from "@/lib/ai/openrouter"
import {
  getPecaById,
  type Peca,
  type PecaCategory,
} from "@/lib/ai/peca-catalog"

export const maxDuration = 30

interface Body {
  pecaId?: string
  values?: Record<string, string>
  sherlockIntel?: string | null
}

export interface RossQuestion {
  id: string
  label: string
  hint?: string
  placeholder?: string
}

interface RossQuestionsPayload {
  questions: RossQuestion[]
}

export async function POST(req: Request) {
  let body: Body = {}
  try {
    body = (await req.json()) as Body
  } catch {
    /* fall through */
  }

  const peca = body.pecaId ? getPecaById(body.pecaId) : undefined
  if (!peca) {
    // Mesmo sem peça reconhecida, devolve fallback genérico — a UI nunca
    // pode quebrar por causa disso.
    return NextResponse.json({
      questions: GENERIC_FALLBACK,
      usedModel: "fallback-no-peca",
    })
  }

  const values = body.values ?? {}
  const intel = (body.sherlockIntel ?? "").trim()

  // ============================================================
  // 1. CAMADA DETERMINÍSTICA — sempre executa.
  // ============================================================
  const baseQuestions = buildDeterministicQuestions(peca, values)

  // ============================================================
  // 2. CAMADA IA — best effort com TIMEOUT DURO de 8s.
  //    Se a IA não voltar nesse prazo, descartamos e seguimos só com
  //    a camada determinística — garantindo que a rota NUNCA passa de
  //    ~9s no total e nunca estoura o `maxDuration` de 30s.
  // ============================================================
  let aiQuestions: RossQuestion[] = []
  let usedModel = "deterministic"
  try {
    const aiResult = await Promise.race([
      runAIQuestions(peca, values, intel, baseQuestions),
      new Promise<{ questions: RossQuestion[]; usedModel: string }>((_, rej) =>
        setTimeout(() => rej(new Error("ai-timeout-8s")), 8000),
      ),
    ])
    aiQuestions = aiResult.questions
    if (aiResult.usedModel) usedModel = aiResult.usedModel
  } catch (err) {
    console.log(
      "[v0] ross.questions ai-skip (using deterministic only):",
      err instanceof Error ? err.message : err,
    )
  }

  // ============================================================
  // 3. MERGE + dedupe + cap em 6.
  // ============================================================
  const merged = dedupe([...aiQuestions, ...baseQuestions]).slice(0, 6)

  // Garantia final: nunca menos de 4.
  if (merged.length < 4) {
    for (const fb of GENERIC_FALLBACK) {
      if (merged.length >= 4) break
      if (!merged.some((q) => q.id === fb.id || matchLabel(q.label, fb.label))) {
        merged.push(fb)
      }
    }
  }

  console.log(
    `[v0] ross.questions ok — peca=${peca.id} count=${merged.length} model=${usedModel}`,
  )

  return NextResponse.json({ questions: merged, usedModel })
}

/* ============================================================ */
/*  CAMADA DETERMINÍSTICA                                        */
/* ============================================================ */

function buildDeterministicQuestions(
  peca: Peca,
  values: Record<string, string>,
): RossQuestion[] {
  const out: RossQuestion[] = []

  // (a) Para cada campo OPCIONAL da peça que ficou em branco, gera uma
  //     pergunta direta para ele.
  for (const f of peca.fields) {
    const filled = (values[f.id] ?? "").trim()
    if (filled) continue
    if (f.required) continue
    const q = fieldToQuestion(f.id, f.label, f.placeholder, f.hint)
    if (q) out.push(q)
    if (out.length >= 4) break
  }

  // (b) Análise heurística do campo `fatos` para detectar lacunas comuns.
  const fatos = (values.fatos ?? "").toLowerCase()
  if (fatos) {
    if (!/\b(20\d{2}|19\d{2}|\/\d{2,4})\b/.test(fatos)) {
      out.push({
        id: "datas-chave",
        label: "Quais são as datas-chave dos fatos narrados?",
        hint: "Datas precisas amarram a narrativa, ajudam na contagem de prazos prescricionais e no afastamento de defesas de prescrição.",
        placeholder: "Ex.: contrato firmado em 12/03/2024; descumprimento em 02/04/2024…",
      })
    }
    if (!/(r\$|reais?|\bvalor\b|\bquantia\b|\bmontante\b)/.test(fatos)) {
      out.push({
        id: "valores-envolvidos",
        label: "Há valores específicos envolvidos nos fatos?",
        hint: "Valores precisos calibram pedidos, valor da causa e cálculos de juros/correção.",
        placeholder: "Ex.: R$ 18.500,00 pagos em três parcelas; lucros cessantes de R$ 4.200/mês…",
      })
    }
    if (!/(testemunha|presenciou|viu|presenciaram|terceiro)/.test(fatos)) {
      out.push({
        id: "testemunhas",
        label: "Há testemunhas que possam corroborar a tese?",
        hint: "Nome e relação com os fatos — Ross inclui no rol de provas e antecipa oitiva.",
        placeholder: "Ex.: Sr. João Silva, vizinho; Sra. Ana Costa, ex-funcionária da empresa.",
      })
    }
  }

  // (c) Perguntas específicas por categoria — só adiciona até completar 6.
  const byCat = questionsByCategory(peca.category, peca.id)
  for (const q of byCat) {
    if (out.length >= 6) break
    if (!out.some((existing) => existing.id === q.id)) out.push(q)
  }

  // (d) Perguntas universais (documentos, expectativa, ponto frágil) se
  //     ainda houver espaço.
  for (const q of UNIVERSAL_BACKBONE) {
    if (out.length >= 6) break
    if (!out.some((existing) => existing.id === q.id)) out.push(q)
  }

  return out.slice(0, 6)
}

function fieldToQuestion(
  id: string,
  label: string,
  placeholder?: string,
  hint?: string,
): RossQuestion | null {
  // Nunca pergunta sobre campos estruturais que vão como placeholder.
  const banned = new Set(["foro", "partes", "qualificacaoAutor", "qualificacaoReu", "magistrado"])
  if (banned.has(id)) return null

  const map: Record<string, RossQuestion> = {
    valorCausa: {
      id: "valor-causa",
      label: "Qual valor da causa você pretende atribuir?",
      hint: "Valor da causa define custas, competência e teto de honorários — Ross calcula com base no proveito econômico.",
      placeholder: "Ex.: R$ 50.000,00 (proveito econômico do pedido principal).",
    },
    provas: {
      id: "provas-pretendidas",
      label: "Quais provas você pretende produzir além das já juntadas?",
      hint: "Documental, testemunhal, pericial — Ross inclui o pleito no rol de provas e justifica a pertinência.",
      placeholder: "Ex.: oitiva de duas testemunhas; perícia contábil sobre o cálculo da multa.",
    },
    pedidos: {
      id: "pedidos-detalhe",
      label: "Quais são os pedidos exatos do cliente?",
      hint: "Liste claramente: condenação principal, valores, tutela, gratuidade, custas, honorários.",
      placeholder: "Ex.: rescisão contratual + devolução integral + dano moral em R$ 10.000,00 + honorários.",
    },
    fundamentos: {
      id: "tese-central",
      label: "Existe alguma tese central que você gostaria de privilegiar?",
      hint: "Tese principal: doutrina, súmula ou precedente que você quer ver no destaque do 'Direito'.",
      placeholder: "Ex.: tese da boa-fé objetiva; súmula 297 do STJ; tema 1061 do STF.",
    },
  }

  if (map[id]) return map[id]

  // Fallback genérico para campo opcional textual.
  return {
    id: `campo-${id}`,
    label: `Quer adicionar algo sobre "${label}"?`,
    hint: hint ?? "Esse campo ficou em branco — qualquer detalhe ajuda Ross a calibrar a peça.",
    placeholder: placeholder ?? "Sua resposta…",
  }
}

function questionsByCategory(
  cat: PecaCategory,
  pecaId: string,
): RossQuestion[] {
  const inicial = pecaId.includes("inicial") || pecaId === "peticao-inicial"
  const recurso = cat === "Recursos"
  const defesa = pecaId.includes("contestac") || pecaId.includes("contestacao") || pecaId.includes("defesa")

  switch (cat) {
    case "Cível":
      return [
        inicial
          ? {
              id: "tutela-urgencia",
              label: "Há urgência que justifique tutela provisória?",
              hint: "Se sim, Ross redige capítulo dedicado com perigo de dano + probabilidade do direito.",
              placeholder: "Ex.: o réu está dilapidando patrimônio; risco iminente de dano à saúde…",
            }
          : null,
        defesa
          ? {
              id: "preliminares",
              label: "Há preliminares a arguir (incompetência, ilegitimidade, prescrição)?",
              hint: "Preliminares vão antes do mérito e podem extinguir o processo sem julgamento.",
              placeholder: "Ex.: prescrição quinquenal; ilegitimidade passiva da matriz.",
            }
          : null,
        {
          id: "danos-quantificacao",
          label: "Como você quantifica os danos materiais e morais?",
          hint: "Ross ancora o quantum em parâmetros do STJ e em precedentes do tribunal alvo.",
          placeholder: "Ex.: dano material R$ 12.300,00 (notas em anexo); dano moral patamar médio.",
        },
      ].filter(Boolean) as RossQuestion[]

    case "Trabalhista":
      return [
        {
          id: "ctps-fgts",
          label: "Há registro em CTPS, FGTS depositado e verbas rescisórias pagas?",
          hint: "Crucial para definir quais verbas pleitear e quais pedidos são incontroversos.",
          placeholder: "Ex.: CTPS sem registro; FGTS não depositado de jan/2023 a dez/2024.",
        },
        {
          id: "horas-extras",
          label: "Há jornada extraordinária habitual? Como controlavam o ponto?",
          hint: "Controle de jornada inverte ônus da prova quando ausente em empresas com 20+ empregados (CLT, art. 74, §2º).",
          placeholder: "Ex.: jornada das 8h às 20h, sem cartão de ponto; sábados trabalhados.",
        },
        {
          id: "danos-morais-trabalhistas",
          label: "Houve assédio, discriminação, acidente ou exposição a risco?",
          hint: "Hipóteses comuns de dano moral trabalhista — Ross calibra o pedido com base na tabela do art. 223-G da CLT.",
          placeholder: "Ex.: humilhação reiterada por superior em reuniões; ausência de EPI.",
        },
      ]

    case "Penal":
      return [
        {
          id: "alibi-testemunhas",
          label: "Há álibi ou testemunhas de defesa?",
          hint: "Núcleo de muitas defesas — Ross inclui no rol e prepara argumentação sobre dúvida razoável.",
          placeholder: "Ex.: o acusado estava em outra cidade no horário do fato; duas testemunhas confirmam.",
        },
        {
          id: "primariedade",
          label: "O acusado é primário, com bons antecedentes e residência fixa?",
          hint: "Determina pleitos de liberdade provisória, regime, substituição da pena privativa por restritiva.",
          placeholder: "Ex.: primário, sem antecedentes, residência fixa em endereço comprovado.",
        },
        {
          id: "vicios-investigacao",
          label: "Há vícios na investigação ou na produção da prova (cadeia de custódia, busca, interceptação)?",
          hint: "Nulidades estruturais — Ross ataca preliminarmente e suscita ilicitude probatória.",
          placeholder: "Ex.: busca sem mandado; interceptação sem autorização judicial específica.",
        },
      ]

    case "Família":
      return [
        {
          id: "filhos-guarda",
          label: "Há filhos menores? Qual a guarda atual e regime de convivência pretendido?",
          hint: "Determina pedidos de guarda, alimentos, visitas e prevalência do melhor interesse da criança.",
          placeholder: "Ex.: dois filhos (5 e 9 anos); guarda compartilhada com lar de referência materno.",
        },
        {
          id: "patrimonio",
          label: "Há patrimônio comum a partilhar (imóveis, veículos, empresas, investimentos)?",
          hint: "Ross calibra pedidos de partilha e eventuais medidas cautelares de bloqueio.",
          placeholder: "Ex.: apartamento em SP financiado; veículo quitado; quotas em empresa familiar.",
        },
        {
          id: "alimentos-padrao",
          label: "Qual o padrão de vida dos envolvidos e a renda do alimentante?",
          hint: "Binômio necessidade-possibilidade — base para fixação de alimentos.",
          placeholder: "Ex.: alimentante com renda mensal de R$ 18.000; mensalidades escolares de R$ 2.500.",
        },
      ]

    case "Tributário":
      return [
        {
          id: "fato-gerador",
          label: "Quando ocorreu o fato gerador e qual o valor envolvido?",
          hint: "Define decadência (5 anos), prescrição e atualização monetária.",
          placeholder: "Ex.: ICMS-ST recolhido a maior em 2021/2022; valor R$ 320.000,00.",
        },
        {
          id: "via-administrativa",
          label: "Houve discussão administrativa prévia? Qual o resultado?",
          hint: "Repercute em prescrição e na necessidade de ação ordinária × mandado de segurança.",
          placeholder: "Ex.: pedido administrativo indeferido em 03/2024; recurso pendente.",
        },
        {
          id: "deposito-suspensao",
          label: "Pretende depósito do montante integral ou outra forma de suspensão da exigibilidade?",
          hint: "Art. 151 do CTN — Ross redige pleito de suspensão com a hipótese cabível.",
          placeholder: "Ex.: depósito integral; tutela de urgência para não inscrição em dívida ativa.",
        },
      ]

    case "Consumidor":
      return [
        {
          id: "vicio-defeito",
          label: "É vício do produto/serviço (sanável) ou defeito (acidente de consumo)?",
          hint: "Distinção define prazos (30/90 dias × 5 anos) e responsabilidade objetiva.",
          placeholder: "Ex.: produto com defeito de fabricação; acidente de consumo com lesão.",
        },
        {
          id: "negativacao",
          label: "Houve inscrição indevida em cadastros restritivos (Serasa, SPC)?",
          hint: "Súmula 385 do STJ + dano moral in re ipsa quando a primeira negativação é indevida.",
          placeholder: "Ex.: inscrição no Serasa em 02/2025 por dívida já paga; sem outras restrições prévias.",
        },
        {
          id: "tentativa-resolucao",
          label: "Houve tentativa de resolução administrativa (SAC, Procon, reclamacao)?",
          hint: "Ross usa para demonstrar boa-fé do consumidor e reforçar inversão do ônus da prova.",
          placeholder: "Ex.: três protocolos de SAC sem retorno; reclamação no consumidor.gov.br arquivada.",
        },
      ]

    case "Previdenciário":
      return [
        {
          id: "vinculos-tempo",
          label: "Quais os vínculos de contribuição e tempo total de contribuição?",
          hint: "Base de qualquer pleito previdenciário — CNIS, vínculos rurais, especiais.",
          placeholder: "Ex.: 28 anos urbanos + 4 anos rurais (declaração sindical) = 32 anos.",
        },
        {
          id: "via-administrativa-prev",
          label: "Houve requerimento administrativo indeferido?",
          hint: "Prévio requerimento administrativo é exigência da jurisprudência (RE 631.240/STF).",
          placeholder: "Ex.: NB 123.456.789-0 indeferido em 04/2024 por falta de carência.",
        },
        {
          id: "documentos-prev",
          label: "Há documentos comprobatórios (CTPS, PPP, laudos, declarações)?",
          hint: "Ross indica especificamente quais já temos e quais ainda faltam para fortalecer a inicial.",
          placeholder: "Ex.: PPP do período 2010-2018; laudo individual; CTPS com anotações ilegíveis.",
        },
      ]

    case "Empresarial e Imobiliário":
      return [
        {
          id: "contrato-clausulas",
          label: "Há cláusulas contratuais centrais (multa, foro, arbitragem, vencimento antecipado)?",
          hint: "Define rito, competência e grandeza da disputa — Ross extrai e cita nominalmente.",
          placeholder: "Ex.: cláusula 14ª prevê multa de 20%; cláusula 22ª eleg foro de SP.",
        },
        {
          id: "garantias",
          label: "Existem garantias (avalistas, hipoteca, alienação fiduciária, seguro)?",
          hint: "Determina viabilidade de execução e necessidade de denunciação à lide.",
          placeholder: "Ex.: aval pessoal de dois sócios; hipoteca em primeiro grau de imóvel comercial.",
        },
      ]

    case "Recursos":
      return [
        {
          id: "tempestividade",
          label: "Qual a data da intimação da decisão recorrida e do recurso?",
          hint: "Ross redige a tempestividade no preâmbulo — fundamental para admissibilidade.",
          placeholder: "Ex.: intimação eletrônica em 12/03/2026; recurso protocolado em 25/03/2026 (10º dia útil).",
        },
        {
          id: "preparo",
          label: "Há recolhimento de preparo ou pedido de gratuidade?",
          hint: "Sem preparo (ou gratuidade), o recurso é inadmitido.",
          placeholder: "Ex.: preparo recolhido nas guias 1234/5678; ou pedido de justiça gratuita.",
        },
        recurso
          ? {
              id: "vicio-decisao",
              label: "Quais vícios específicos da decisão recorrida você quer atacar?",
              hint: "Errores in procedendo × in iudicando — Ross organiza por subitem.",
              placeholder: "Ex.: omissão sobre tese de decadência; contradição entre fundamento e dispositivo.",
            }
          : null,
      ].filter(Boolean) as RossQuestion[]

    case "Extrajudicial":
    case "Contratos":
    case "Procurações":
      return [
        {
          id: "objeto-especifico",
          label: "Qual é o objeto específico e os limites pretendidos?",
          hint: "Quanto mais preciso, menos margem para interpretação contrária — Ross redige cláusula travada.",
          placeholder: "Ex.: outorga apenas para representação em processo administrativo nº X, sem poderes para transação.",
        },
        {
          id: "vigencia-condicoes",
          label: "Qual a vigência, condições resolutivas e penalidades?",
          hint: "Ross detalha hipóteses de extinção e multas para reforçar a posição do cliente.",
          placeholder: "Ex.: vigência de 12 meses, renovação tácita; multa de 30% por descumprimento.",
        },
      ]

    default:
      return []
  }
}

const UNIVERSAL_BACKBONE: RossQuestion[] = [
  {
    id: "documentos-comprobatorios",
    label: "Quais documentos comprovam os fatos narrados?",
    hint: "Ross cita nominalmente como provas pré-constituídas e antecipa juntada na inicial.",
    placeholder: "Ex.: contrato assinado em 12/03/2024 (doc 03); e-mail de cobrança de 02/04/2024 (doc 05).",
  },
  {
    id: "expectativa-cliente",
    label: "Qual a expectativa concreta do cliente quanto ao resultado?",
    hint: "Resultado em valores, prazos ou conduta — Ross calibra os pedidos.",
    placeholder: "Ex.: rescisão + devolução integral + dano moral em valor médio + honorários.",
  },
  {
    id: "ponto-fragil",
    label: "Há algum ponto frágil que a parte contrária pode atacar?",
    hint: "Ross prepara contra-argumentação preventiva no Direito.",
    placeholder: "Ex.: ausência de notificação prévia formalizada por escrito.",
  },
]

const GENERIC_FALLBACK: RossQuestion[] = [
  ...UNIVERSAL_BACKBONE,
  {
    id: "testemunhas",
    label: "Há testemunhas que possam corroborar a tese?",
    hint: "Nome e relação com os fatos — Ross pede oitiva no rol de provas.",
    placeholder: "Ex.: Sr. João, vizinho que presenciou o fato em 15/02/2024.",
  },
]

/* ============================================================ */
/*  CAMADA IA (best effort)                                      */
/* ============================================================ */

async function runAIQuestions(
  peca: Peca,
  values: Record<string, string>,
  intel: string,
  base: RossQuestion[],
): Promise<{ questions: RossQuestion[]; usedModel: string }> {
  const filledFields = peca.fields
    .map((f) => {
      const v = (values[f.id] ?? "").trim()
      if (!v) return null
      return `- ${f.label}: ${v.slice(0, 320)}`
    })
    .filter(Boolean)
    .join("\n")

  const baseLabels = base.map((q) => q.label).join(" · ")

  const system = [
    "Você é ROSS — redator forense da Specter, peça brasileira top-tier.",
    "Sua tarefa AGORA não é escrever a peça. É enriquecer a CONSULTA INICIAL ao advogado",
    "com 2 a 3 perguntas ESPECÍFICAS DO CASO que ainda não foram cobertas pela base abaixo.",
    "",
    "Devolva APENAS JSON válido no schema:",
    `{"questions":[{"id":"slug-curto","label":"Pergunta","hint":"Por que importa","placeholder":"Exemplo de resposta"}]}`,
    "",
    "REGRAS:",
    "- 2 a 3 perguntas, NUNCA mais.",
    "- NÃO repita as perguntas que já estão na base — proponha ângulos NOVOS.",
    "- Cada pergunta DEVE ser específica deste caso (cite detalhes dos fatos).",
    "- Linguagem em português, formal mas acessível, terminando em `?`.",
    "- `id` em kebab-case curto.",
    "- `hint` curto explicando POR QUE a resposta enriquece a peça.",
    "- `placeholder` com exemplo de resposta sucinta.",
    "- Apenas JSON, sem comentários, sem prefixo, sem fences.",
  ].join("\n")

  const prompt = [
    `## PEÇA ALVO`,
    `${peca.label} (categoria: ${peca.category}).`,
    "",
    `## DADOS JÁ FORNECIDOS PELO ADVOGADO`,
    filledFields || "(nenhum dado preenchido até agora)",
    "",
    intel
      ? `## BRIEFING SHERLOCK (inteligência externa)\n${intel.slice(0, 1200)}\n`
      : "",
    `## PERGUNTAS QUE JÁ ESTÃO NA BASE (não repita)`,
    baseLabels || "(nenhuma)",
    "",
    `## TAREFA`,
    `Proponha 2–3 perguntas NOVAS, específicas para este caso. Apenas JSON.`,
  ]
    .filter(Boolean)
    .join("\n")

  const { data, usedModel } = await generateLegalJson<RossQuestionsPayload>({
    system,
    prompt,
    temperature: 0.5,
    maxOutputTokens: 900,
  })

  return {
    questions: sanitizeQuestions(data),
    usedModel,
  }
}

function sanitizeQuestions(payload: RossQuestionsPayload | null): RossQuestion[] {
  if (!payload || !Array.isArray(payload.questions)) return []
  const seen = new Set<string>()
  const cleaned: RossQuestion[] = []
  for (const q of payload.questions) {
    if (!q || typeof q !== "object") continue
    const label = String(q.label ?? "").trim()
    if (!label) continue
    let id = String(q.id ?? "").trim() || slugify(label)
    if (!id) continue
    if (seen.has(id)) id = `${id}-${seen.size + 1}`
    seen.add(id)
    cleaned.push({
      id,
      label: label.slice(0, 240),
      hint: q.hint ? String(q.hint).slice(0, 220) : undefined,
      placeholder: q.placeholder ? String(q.placeholder).slice(0, 220) : undefined,
    })
    if (cleaned.length >= 3) break
  }
  return cleaned
}

/* ============================================================ */
/*  Utils                                                        */
/* ============================================================ */

function dedupe(qs: RossQuestion[]): RossQuestion[] {
  const seen = new Set<string>()
  const out: RossQuestion[] = []
  for (const q of qs) {
    const key = (q.id || slugify(q.label)).toLowerCase()
    if (seen.has(key)) continue
    // Também dedupe por label muito similar.
    if (out.some((existing) => matchLabel(existing.label, q.label))) continue
    seen.add(key)
    out.push(q)
  }
  return out
}

function matchLabel(a: string, b: string): boolean {
  return normalize(a) === normalize(b)
}

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
}
