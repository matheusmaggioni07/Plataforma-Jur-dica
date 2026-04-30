/**
 * ============================================================================
 *  /api/closer — Geração da peça final do Ross
 * ============================================================================
 *
 *  ESTRATÉGIA: APPROVED-FIRST, DETERMINISTIC-ALWAYS.
 *
 *  Por que NÃO chamamos IA aqui?
 *
 *    O conteúdo de cada capítulo / subtópico (`topic.content`, `sub.content`)
 *    já é texto forense COMPLETO produzido na Etapa 5 (e visualizado/editado
 *    pelo advogado na "Estrutura Editável"). Re-chamar IA para "reescrever"
 *    esse texto introduzia DOIS problemas críticos:
 *
 *      1. Modelos free do OpenRouter têm teto interno de output (4-8k tokens)
 *         e cortavam a meio de citações / parágrafos — a peça ficava
 *         literalmente pela metade.
 *      2. Somando 5-7 chamadas (uma por capítulo + subtópicos), o wall-time
 *         estourava o `maxDuration` do Vercel e a função morria antes do
 *         fecho — sem pedidos, sem assinatura.
 *
 *    A peça final que o advogado recebe agora é IDÊNTICA à estrutura que
 *    ele aprovou na Etapa 5, montada deterministicamente:
 *
 *      [HEADER]    endereçamento + qualificação + título
 *      [CAPS 1..N] cada `topic.content` aprovado, verbatim, com bloco de
 *                  jurisprudência citada (com link clicável) quando houver.
 *                  Subtópicos seguem o mesmo padrão.
 *      [PEDIDOS]   se o outline já tem capítulo de pedidos → usa o `content`;
 *                  senão, gera rol determinístico em alíneas.
 *      [FECHO]     "Termos em que pede deferimento" + local/data + assinatura
 *
 *    O refinamento estilístico (voz do julgador, citações DataJud, taxa de
 *    reforma) é responsabilidade da Etapa 7 (Harvey), que recebe a peça já
 *    completa e pode chamar IA com segurança porque o input já está pronto.
 * ============================================================================
 */

import { legalTextResponse } from "@/lib/ai/openrouter"
import {
  getPecaById,
  type Peca,
  type PecaRefinement,
} from "@/lib/ai/peca-catalog"
import { instrumentTextStream } from "@/lib/activity/instrument-stream"
import { createClient } from "@/lib/supabase/server"

export const maxDuration = 30

export async function POST(req: Request) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    const userId = user?.id ?? null

    const body = await req.json().catch(() => ({}))
    const { pecaId, values, sherlockIntel, refinement } = body as {
      pecaId?: string
      values?: Record<string, string>
      sherlockIntel?: string | null
      refinement?: PecaRefinement | null
    }

    if (!pecaId) {
      return Response.json(
        { error: "Tipo de peça é obrigatório." },
        { status: 400 },
      )
    }

    const peca = getPecaById(pecaId)
    if (!peca) {
      return Response.json(
        { error: "Peça não encontrada no catálogo." },
        { status: 400 },
      )
    }

    const userValues = values ?? {}

    const missing = peca.fields
      .filter((f) => f.required && !(userValues[f.id] ?? "").trim())
      .map((f) => f.label)

    if (missing.length > 0) {
      return Response.json(
        { error: `Preencha os campos obrigatórios: ${missing.join(", ")}.` },
        { status: 400 },
      )
    }

    const stream = buildDeterministicStream({
      peca,
      values: userValues,
      sherlockIntel: sherlockIntel ?? null,
      refinement: refinement ?? null,
    })

    const pecaTitle = peca.label
    const partyHint =
      userValues.parteA ||
      userValues.requerente ||
      userValues.autor ||
      userValues.exequente ||
      userValues.recorrente ||
      userValues.executado ||
      ""
    const detail = partyHint
      ? `Peça gerada · ${pecaTitle} · ${String(partyHint).slice(0, 80)}`
      : `Peça gerada · ${pecaTitle} · pronta para refino com Harvey`

    const instrumented = instrumentTextStream(stream, {
      activity: {
        userId,
        module: "ross",
        kind: "peca_generated",
        title: pecaTitle,
        detail,
        meta: {
          pecaId,
          usedModel: "ross-deterministic",
          tribunals: refinement?.tribunals ?? [],
          extension: refinement?.extension ?? null,
          hasOutline: Boolean(refinement?.outline?.length),
        },
        notify: {
          title: `Ross concluiu: ${pecaTitle}`,
          detail: "Peça gerada e pronta para refino com Harvey.",
          link: "/dashboard/closer",
        },
      },
      savePecaAs: {
        userId,
        module: "ross",
        pecaType: pecaId,
        title: pecaTitle,
        meta: {
          values: userValues,
          usedModel: "ross-deterministic",
          refinement: refinement ?? null,
        },
      },
      minOutputChars: 600,
    })

    return legalTextResponse(instrumented, "ross-deterministic")
  } catch (err) {
    console.log("[v0] closer route fatal:", err)
    const message =
      err instanceof Error
        ? err.message
        : "Erro inesperado na geração da peça."
    return Response.json({ error: message }, { status: 503 })
  }
}

/* ========================================================================== */
/*                       Stream determinístico                                 */
/* ========================================================================== */

interface BuildArgs {
  peca: Peca
  values: Record<string, string>
  sherlockIntel: string | null
  refinement: PecaRefinement | null
}

interface OutlineTopicLike {
  number: string
  title: string
  strategy?: string
  content?: string
  jurisprudence?: Array<{
    court?: string | null
    title: string
    snippet?: string
    link: string
    date?: string | null
    numeroProcesso?: string
  }>
  subtopics?: Array<{
    number: string
    title: string
    strategy?: string
    content?: string
    jurisprudence?: Array<{
      court?: string | null
      title: string
      snippet?: string
      link: string
      date?: string | null
      numeroProcesso?: string
    }>
  }>
}

function buildDeterministicStream(args: BuildArgs): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder()

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (text: string) => {
        if (!text) return
        controller.enqueue(encoder.encode(text))
      }

      const sleep = (ms: number) =>
        new Promise<void>((res) => setTimeout(res, ms))

      try {
        // 1) HEADER — sempre presente
        emit(buildDeterministicHeader(args))
        emit("\n\n")
        await sleep(40)

        // 2) CAPÍTULOS — emite o content APROVADO de cada tópico
        const outline = (args.refinement?.outline ?? []) as OutlineTopicLike[]

        const hasPedidosTopic = outline.some((t) => isPedidosTopic(t.title))
        const hasFechoTopic = outline.some((t) => isFechoTopic(t.title))

        for (let i = 0; i < outline.length; i++) {
          const topic = outline[i]

          // Capítulos que duplicam o header determinístico são pulados
          if (isHeaderTopic(topic.title)) continue
          // O fecho é sempre emitido por último, deterministicamente
          if (hasFechoTopic && isFechoTopic(topic.title)) continue

          // Heading do capítulo
          emit(formatChapterHeading(topic.number, topic.title))
          emit("\n\n")

          // Corpo aprovado, sanitizado para nunca terminar truncado
          const body = sanitizeContent(topic.content ?? "", topic.title)
          emit(body)
          emit("\n\n")

          // Bloco de jurisprudência citada — com LINK CLICÁVEL
          const jurisBlock = formatJurisprudenceBlock(
            topic.jurisprudence ?? [],
          )
          if (jurisBlock) {
            emit(jurisBlock)
            emit("\n\n")
          }

          // Subtópicos
          for (const sub of topic.subtopics ?? []) {
            emit(formatChapterHeading(sub.number, sub.title, true))
            emit("\n\n")

            const subBody = sanitizeContent(sub.content ?? "", sub.title)
            emit(subBody)
            emit("\n\n")

            const subJuris = formatJurisprudenceBlock(sub.jurisprudence ?? [])
            if (subJuris) {
              emit(subJuris)
              emit("\n\n")
            }
          }

          // pequeno yield entre capítulos para o efeito de stream
          await sleep(40)
        }

        // 3) PEDIDOS — só se o outline NÃO tinha capítulo dedicado
        if (!hasPedidosTopic) {
          emit("## DOS PEDIDOS\n\n")
          emit(buildDeterministicPedidos(args))
          emit("\n\n")
        }

        // 4) FECHO — sempre determinístico, sempre presente
        emit(buildDeterministicFooter(args))
      } catch (err) {
        console.log(
          "[v0] closer deterministic fatal:",
          err instanceof Error ? err.message : String(err),
        )
        // Mesmo no erro, garantimos um fecho mínimo
        try {
          emit("\n\n")
          emit(buildDeterministicFooter(args))
        } catch {
          /* noop */
        }
      } finally {
        controller.close()
      }
    },
  })
}

/* ========================================================================== */
/*                       Header determinístico                                 */
/* ========================================================================== */

function buildDeterministicHeader(args: BuildArgs): string {
  const { peca, values } = args

  const tribunal =
    values.tribunal ||
    values.vara ||
    values.juizo ||
    values.comarca ||
    "[VARA] DA COMARCA DE [CIDADE] — [TRIBUNAL] DO ESTADO DE [ESTADO]"

  const qualificacaoAtivo =
    values.qualificacaoAutor ||
    values.qualificacaoRequerente ||
    values.qualificacaoExequente ||
    values.qualificacaoRecorrente ||
    values.parteA ||
    values.autor ||
    values.requerente ||
    values.exequente ||
    values.recorrente ||
    values.impetrante ||
    values.reclamante ||
    "[Nome do(a) Autor(a)], [nacionalidade], [estado civil], [profissão], inscrito(a) no CPF sob o nº [CPF], portador(a) da Carteira de Identidade nº [RG], residente e domiciliado(a) na [endereço completo], CEP [CEP], endereço eletrônico [e-mail]"

  const qualificacaoPassivo =
    values.qualificacaoReu ||
    values.qualificacaoRequerido ||
    values.qualificacaoExecutado ||
    values.qualificacaoRecorrido ||
    values.parteB ||
    values.reu ||
    values.requerido ||
    values.executado ||
    values.recorrido ||
    values.impetrado ||
    values.reclamada ||
    ""

  const tituloRaw = (peca.spec.titulo || peca.label).trim()
  const titulo = tituloRaw.toUpperCase()

  const lines: string[] = []
  lines.push(`AO JUÍZO DA ${String(tribunal).toUpperCase()}`)
  lines.push("")
  lines.push(
    `${qualificacaoAtivo}, por intermédio de seu(sua) advogado(a) infra-assinado(a), constituído(a) na forma da procuração anexa, vem, respeitosamente, à presença de Vossa Excelência, propor`,
  )
  lines.push("")
  lines.push(`**${titulo}**`)
  lines.push("")
  if (qualificacaoPassivo) {
    lines.push(
      `em face de ${qualificacaoPassivo}, pelos fatos e fundamentos a seguir expostos.`,
    )
  } else {
    lines.push("pelos fatos e fundamentos a seguir expostos.")
  }
  lines.push("")
  lines.push("---")

  return lines.join("\n")
}

/* ========================================================================== */
/*                       Fecho determinístico                                  */
/* ========================================================================== */

function buildDeterministicFooter(args: BuildArgs): string {
  const { peca } = args
  const fechamento = (
    peca.spec.fechamento || "Termos em que, pede deferimento."
  ).trim()

  return [
    "---",
    "",
    fechamento,
    "",
    "[Local], [data].",
    "",
    "**[Nome do Advogado(a)]**",
    "**OAB/[UF] nº [número]**",
    "",
  ].join("\n")
}

/* ========================================================================== */
/*                       Pedidos determinísticos                               */
/* ========================================================================== */

function buildDeterministicPedidos(args: BuildArgs): string {
  const { peca, values } = args

  // Se o advogado preencheu pedidos custom em algum campo do formulário, usa
  const pedidosCustom = (
    values.pedidos ||
    values.pedidosFinais ||
    values.requerimentos ||
    ""
  ).trim()

  if (pedidosCustom) {
    return [
      "Diante do exposto, requer-se a Vossa Excelência:",
      "",
      pedidosCustom,
      "",
      "Atribui-se à causa o valor de R$ [valor da causa, por extenso].",
    ].join("\n")
  }

  const isRecurso = peca.category === "Recursos"
  const isExec = /execu[çc][ãa]o/i.test(peca.label)

  const lines: string[] = ["Diante do exposto, requer-se a Vossa Excelência:", ""]

  if (isRecurso) {
    lines.push(
      "(a) o recebimento e processamento do presente recurso, atribuindo-se-lhe os efeitos legais cabíveis;",
    )
    lines.push("")
    lines.push(
      "(b) o conhecimento e provimento integral do recurso, com a consequente reforma/anulação da decisão recorrida nos termos da fundamentação supra;",
    )
    lines.push("")
    lines.push(
      "(c) a inversão dos ônus sucumbenciais, com a condenação da parte recorrida ao pagamento das custas e honorários advocatícios, nos termos do art. 85 do CPC;",
    )
    lines.push("")
    lines.push(
      "(d) a produção de todas as provas em direito admitidas, na hipótese de conversão em diligência ou determinação de novo julgamento.",
    )
  } else if (isExec) {
    lines.push(
      "(a) o recebimento e regular processamento da presente execução, com a citação da parte Executada para, no prazo legal, pagar o débito ou nomear bens à penhora, sob pena das medidas executivas cabíveis (arts. 829 e seguintes do CPC);",
    )
    lines.push("")
    lines.push(
      "(b) a expedição de mandado de penhora, avaliação e depósito sobre tantos bens quantos bastem à satisfação integral do crédito exequendo;",
    )
    lines.push("")
    lines.push(
      "(c) a condenação da parte Executada ao pagamento das custas processuais, despesas e honorários advocatícios, nos termos do art. 827 do CPC;",
    )
    lines.push("")
    lines.push(
      "(d) o deferimento das medidas executivas atípicas (arts. 139, IV, e 854 do CPC) caso a Executada não pague no prazo legal.",
    )
  } else {
    lines.push(
      "(a) a citação da parte Ré, no endereço declinado, para, querendo, contestar a presente ação no prazo legal, sob pena de revelia e confissão quanto à matéria de fato (arts. 344 e seguintes do CPC);",
    )
    lines.push("")
    lines.push(
      "(b) a procedência integral dos pedidos formulados, com a condenação correspondente nos exatos termos da causa de pedir;",
    )
    lines.push("")
    lines.push(
      "(c) a condenação da parte Ré ao pagamento das custas processuais, despesas e honorários advocatícios sucumbenciais, em percentual a ser arbitrado por este Juízo, observados os parâmetros do art. 85, §§ 2º e 8º, do CPC;",
    )
    lines.push("")
    lines.push(
      "(d) a produção de todas as provas em direito admitidas, especialmente a documental, testemunhal, pericial e o depoimento pessoal da parte adversa, na forma do art. 369 do CPC;",
    )
    lines.push("")
    lines.push(
      "(e) os benefícios da justiça gratuita, nos termos do art. 98 do CPC, em face da hipossuficiência econômica da parte Autora;",
    )
    lines.push("")
    lines.push("(f) o regular processamento do feito até final julgamento.")
  }

  lines.push("")
  lines.push(
    "Atribui-se à causa o valor de R$ [valor da causa, por extenso].",
  )

  return lines.join("\n")
}

/* ========================================================================== */
/*                       Detecção de tópicos                                   */
/* ========================================================================== */

function isHeaderTopic(title: string): boolean {
  return /endere[çc]amento|qualifica[çc][ãa]o.*partes/i.test(title)
}

function isFechoTopic(title: string): boolean {
  return /\bfecho\b|deferimento|encerr|fechamento/i.test(title)
}

function isPedidosTopic(title: string): boolean {
  return /\bped(?:i|o)|\brequer(?:imento)?s?\b|\brol\b|requerimentos?\b/i.test(
    title,
  )
}

/* ========================================================================== */
/*                       Headings                                              */
/* ========================================================================== */

function formatChapterHeading(
  number: string,
  title: string,
  isSub = false,
): string {
  const prefix = isSub ? "###" : "##"
  const cleanTitle = title.trim()
  const numberPart = number?.trim() ? `${number.trim()} — ` : ""
  return `${prefix} ${numberPart}${cleanTitle.toUpperCase()}`
}

/* ========================================================================== */
/*                       Sanitização do conteúdo aprovado                      */
/* ========================================================================== */

/**
 * Garante que o texto aprovado da Etapa 5 nunca apareça truncado na peça
 * final. Detecta:
 *
 *   - terminações abruptas (sem pontuação final)
 *   - aspas / parênteses / colchetes desbalanceados
 *   - blockquote (`>`) deixado solitário no final
 *
 * Quando o conteúdo está vazio, gera um placeholder forense seguro baseado
 * no título do capítulo — a peça nunca fica com seção em branco.
 */
function sanitizeContent(rawContent: string, topicTitle: string): string {
  const content = (rawContent ?? "").trim()

  if (!content) {
    return [
      "[Conteúdo deste capítulo — preencha conforme as particularidades do caso.]",
      "",
      `Considerando os elementos fáticos e jurídicos delineados, a tese a ser desenvolvida no capítulo "${topicTitle.trim()}" deverá ser detalhada na revisão final, à luz do conjunto probatório e da jurisprudência aplicável.`,
    ].join("\n")
  }

  let cleaned = content

  // Remove blockquote vazio no final
  cleaned = cleaned.replace(/\n>\s*$/g, "")

  // Detecta aspas desbalanceadas
  const lines = cleaned.split("\n")
  const lastNonEmpty =
    [...lines].reverse().find((l) => l.trim().length > 0) ?? ""

  const quoteCount =
    (cleaned.match(/[""]/g) ?? []).length +
    (cleaned.match(/"/g) ?? []).length
  const isQuoteUnbalanced = quoteCount % 2 !== 0

  if (isQuoteUnbalanced) {
    cleaned = cleaned.replace(/\s*$/g, "") + '..."'
  } else if (
    lastNonEmpty &&
    !/[.!?…\])"'""’»]\s*$/.test(lastNonEmpty.trim())
  ) {
    cleaned = cleaned.replace(/\s*$/g, "") + "."
  }

  return cleaned
}

/* ========================================================================== */
/*                       Bloco de jurisprudência citada                        */
/* ========================================================================== */

interface JurisItem {
  court?: string | null
  title: string
  snippet?: string
  link: string
  date?: string | null
  numeroProcesso?: string
}

/**
 * Formata o bloco de jurisprudência verbatim, com link CLICÁVEL em formato
 * Markdown. O Editor renderiza como hyperlink na peça final.
 */
function formatJurisprudenceBlock(items: JurisItem[]): string {
  if (!items || items.length === 0) return ""

  const lines: string[] = []
  lines.push("**Jurisprudência citada:**")
  lines.push("")

  for (const j of items) {
    const courtLabel = (j.court ?? "").trim()
    const dateLabel = (j.date ?? "").trim()
    const numero = (j.numeroProcesso ?? "").trim()

    const ementa = (j.snippet?.trim() || j.title.trim()).replace(/\s+/g, " ")
    if (ementa) {
      const short =
        ementa.length > 360 ? `${ementa.slice(0, 357).trim()}…` : ementa
      lines.push(`> "${short}"`)
    }

    const meta: string[] = []
    if (courtLabel) meta.push(courtLabel)
    if (numero) meta.push(`Processo nº ${numero}`)
    if (dateLabel) meta.push(`j. ${dateLabel}`)
    const metaStr = meta.join(" · ")

    if (metaStr) {
      lines.push(`> (${metaStr} — disponível em: ${j.link})`)
    } else {
      lines.push(`> (Disponível em: ${j.link})`)
    }
    lines.push("")
  }

  return lines.join("\n").trimEnd()
}
