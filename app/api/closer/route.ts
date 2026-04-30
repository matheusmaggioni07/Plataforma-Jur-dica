/**
 * ============================================================================
 *  /api/closer — Geração da peça final do Ross
 * ============================================================================
 *
 *  ESTRATÉGIA: chunked-by-chapter
 *
 *  Por que NÃO geramos a peça inteira em uma única chamada de IA?
 *
 *    1. Modelos free do OpenRouter têm um teto INTERNO de output entre 4k e
 *       8k tokens, INDEPENDENTE do `maxOutputTokens` que pedimos. Quando
 *       atinge esse teto, o stream encerra silenciosamente sem fecho válido.
 *    2. Vercel `maxDuration` é finito (90s aqui). Uma chamada gigante toma
 *       40-60s e não sobra tempo para uma segunda passada de continuação.
 *    3. Streaming gigante é frágil: qualquer hiccup de rede ao longo dos 60s
 *       quebra a peça pela metade.
 *
 *  COMO RESOLVEMOS AGORA:
 *
 *    A peça final é montada via concatenação determinística + chamadas de IA
 *    pequenas (≤2.5k tokens output cada), uma por capítulo da estrutura
 *    aprovada na Etapa 5:
 *
 *      [HEADER]    determinístico       — endereçamento + qualificações + título
 *      [CAP. 1..N] IA por tópico        — usa o `content` aprovado como espinha
 *      [PEDIDOS]   IA ou determinístico — rol numerado em alíneas
 *      [FECHO]     determinístico       — fechamento processual + assinatura
 *
 *    Cada chamada de IA é INDEPENDENTE e curta o suficiente para NUNCA
 *    truncar. Se uma chamada falhar, o `content` aprovado da Etapa 5 entra
 *    como fallback (já é texto forense pronto, escrito/revisado pelo
 *    advogado). Resultado: a peça final é SEMPRE entregue completa, sempre
 *    fiel à estrutura aprovada na Etapa 5, e sempre coerente com as etapas
 *    anteriores (campos do caso, perguntas personalizadas, tribunais).
 *
 *    O streaming visual ao usuário continua intacto: empacotamos os chunks
 *    num único ReadableStream que vai emitindo à medida que cada capítulo
 *    termina. O advogado vê a peça crescendo ao vivo.
 * ============================================================================
 */

import {
  generateLegalText,
  legalTextResponse,
} from "@/lib/ai/openrouter"
import {
  buildPecaSystemPrompt,
  getPecaById,
  type Peca,
  type PecaRefinement,
} from "@/lib/ai/peca-catalog"
import { instrumentTextStream } from "@/lib/activity/instrument-stream"
import { createClient } from "@/lib/supabase/server"

export const maxDuration = 120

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

    // Stream chunked: monta a peça progressivamente, sempre completa.
    const stream = buildChunkedStream({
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
          usedModel: "ross-chunked-by-chapter",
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
          usedModel: "ross-chunked-by-chapter",
          refinement: refinement ?? null,
        },
      },
      minOutputChars: 600,
    })

    return legalTextResponse(instrumented, "ross-chunked-by-chapter")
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
/*                       Construção do stream chunked                          */
/* ========================================================================== */

interface BuildArgs {
  peca: Peca
  values: Record<string, string>
  sherlockIntel: string | null
  refinement: PecaRefinement | null
}

function buildChunkedStream(args: BuildArgs): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder()

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (text: string) => {
        if (!text) return
        controller.enqueue(encoder.encode(text))
      }

      try {
        // ============================================================
        // 1) HEADER determinístico — endereçamento + qualificações + título
        // ============================================================
        const header = buildDeterministicHeader(args)
        emit(header)
        emit("\n\n")

        // ============================================================
        // 2) CAPÍTULOS — IA por tópico, com o `content` aprovado como espinha
        // ============================================================
        const outline = args.refinement?.outline ?? []

        // Detecta se o outline já tem capítulo de Pedidos (para evitar duplicar)
        const hasPedidosTopic = outline.some((t) =>
          /(\bped(?:i|o)|requer)/i.test(t.title),
        )
        const hasFechoTopic = outline.some((t) =>
          /(fecho|deferimento|encerr|fechamento)/i.test(t.title),
        )

        for (let i = 0; i < outline.length; i++) {
          const topic = outline[i]

          // Pula tópicos que já correspondem ao header (endereçamento,
          // qualificação) — o header determinístico já entregou isso
          // e evitamos repetição.
          if (isHeaderTopic(topic.title)) continue
          if (hasFechoTopic && isFechoTopic(topic.title) && i === outline.length - 1) {
            continue // tratamos o fecho ao final, sempre determinístico
          }

          // Heading do capítulo
          emit(formatChapterHeading(topic.number, topic.title))
          emit("\n\n")

          const chapterText = await generateChapterChunk({
            peca: args.peca,
            values: args.values,
            sherlockIntel: args.sherlockIntel,
            refinement: args.refinement,
            topic,
            chapterIndex: i + 1,
            totalChapters: outline.length,
          })

          emit(chapterText.trim())
          emit("\n\n")

          // Subtópicos (subseções dentro do capítulo)
          for (const sub of topic.subtopics ?? []) {
            emit(formatChapterHeading(sub.number, sub.title, true))
            emit("\n\n")

            const subText = await generateSubChunk({
              peca: args.peca,
              values: args.values,
              sherlockIntel: args.sherlockIntel,
              refinement: args.refinement,
              parent: topic,
              sub,
            })

            emit(subText.trim())
            emit("\n\n")
          }
        }

        // ============================================================
        // 3) PEDIDOS — só se o outline NÃO tinha capítulo de Pedidos
        // ============================================================
        if (!hasPedidosTopic) {
          emit("DOS PEDIDOS\n\n")
          emit("DIANTE DO EXPOSTO, requer-se a Vossa Excelência:\n\n")
          const pedidos = await generatePedidosChunk(args)
          emit(pedidos.trim())
          emit("\n\n")
        }

        // ============================================================
        // 4) FECHO determinístico — sempre presente, peça nunca fica aberta
        // ============================================================
        emit(buildDeterministicFooter(args))
      } catch (err) {
        console.log(
          "[v0] closer chunked fatal mid-stream:",
          err instanceof Error ? err.message : String(err),
        )
        emit(
          "\n\n[Erro ao gerar parte da peça. O conteúdo acima foi entregue parcial. Tente novamente em alguns segundos.]\n",
        )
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
  const { peca, values, refinement } = args

  // Detecta tribunal/vara para o endereçamento
  const tribunal =
    values.tribunal ||
    values.vara ||
    values.juizo ||
    values.comarca ||
    "[VARA] DA COMARCA DE [CIDADE] – [TRIBUNAL] DO ESTADO DE [ESTADO]"

  // Qualificação do autor/parte ativa (campos comuns no catálogo)
  const qualificacaoAtivo =
    values.qualificacaoAutor ||
    values.qualificacaoRequerente ||
    values.qualificacaoExequente ||
    values.qualificacaoRecorrente ||
    values.parteA ||
    values.autor ||
    values.requerente ||
    "[Nome do(a) Autor(a)], [nacionalidade], [estado civil], [profissão], inscrito(a) no CPF sob o nº [CPF], portador(a) da Carteira de Identidade nº [RG], residente e domiciliado(a) na [endereço completo], CEP [CEP], endereço eletrônico [e-mail]"

  // Qualificação do réu/parte passiva
  const qualificacaoPassivo =
    values.qualificacaoReu ||
    values.qualificacaoRequerido ||
    values.qualificacaoExecutado ||
    values.qualificacaoRecorrido ||
    values.parteB ||
    values.reu ||
    values.requerido ||
    ""

  // Título da ação (vem do tipo de peça)
  const titulo = (peca.spec.titulo || peca.label).toUpperCase()

  const lines: string[] = []

  // Endereçamento jurisdicional
  lines.push(`AO JUÍZO DA ${tribunal.toUpperCase()}`)
  lines.push("")

  // Qualificação do polo ativo
  lines.push(
    `${qualificacaoAtivo}, por intermédio de seu(sua) advogado(a) infra-assinado(a), constituído(a) na forma da procuração anexa, vem, respeitosamente, à presença de Vossa Excelência, propor`,
  )
  lines.push("")

  // Título da ação em destaque
  lines.push(`**${titulo}**`)
  lines.push("")

  // Qualificação do polo passivo
  if (qualificacaoPassivo) {
    lines.push(
      `em face de ${qualificacaoPassivo}, pelos fatos e fundamentos a seguir expostos.`,
    )
  } else {
    lines.push("pelos fatos e fundamentos a seguir expostos.")
  }
  lines.push("")
  lines.push("---")

  // Estilo do advogado (se houver perfil mimetizado, anota uma linha invisível
  // para depuração — não afeta o output forense).
  void refinement?.styleProfile

  return lines.join("\n")
}

/* ========================================================================== */
/*                       Fecho determinístico                                  */
/* ========================================================================== */

function buildDeterministicFooter(args: BuildArgs): string {
  const { peca } = args

  const fechamento =
    (peca.spec.fechamento || "Termos em que, pede deferimento.").trim()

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
/*                       Helpers de heading e detecção                         */
/* ========================================================================== */

function formatChapterHeading(number: string, title: string, isSub = false): string {
  const prefix = isSub ? "###" : "##"
  // Garante numeração no início se não tiver
  const cleanTitle = title.trim()
  const numberPart = number?.trim() ? `${number.trim()} — ` : ""
  return `${prefix} ${numberPart}${cleanTitle.toUpperCase()}`
}

function isHeaderTopic(title: string): boolean {
  return /endere[çc]amento|qualifica[çc][ãa]o.*partes/i.test(title)
}

function isFechoTopic(title: string): boolean {
  return /fecho|deferimento|encerr|assinatura/i.test(title)
}

/* ========================================================================== */
/*                       Geração por capítulo (IA)                             */
/* ========================================================================== */

interface ChapterArgs extends BuildArgs {
  topic: NonNullable<PecaRefinement["outline"]>[number]
  chapterIndex: number
  totalChapters: number
}

/**
 * Gera o texto forense de UM capítulo. Chamada curta (~2k tokens output)
 * com timeout duro de 25s. Se a IA falhar, devolve o `content` aprovado
 * da Etapa 5 (já é texto pronto).
 */
async function generateChapterChunk(args: ChapterArgs): Promise<string> {
  const { peca, values, refinement, topic } = args

  const approvedContent = (topic.content ?? "").trim()
  const fallback =
    approvedContent ||
    `[Conteúdo do capítulo "${topic.title}" — preencha manualmente após a geração.]`

  const system = buildPecaSystemPrompt(peca)
  const prompt = buildChapterPrompt(args)

  try {
    const text = await withTimeout(
      generateLegalText({
        system,
        prompt,
        mode: "writer",
        temperature: 0.55,
        maxOutputTokens: 2400,
      }),
      25_000,
      `chapter-${topic.number}`,
    )

    const cleaned = (text?.text ?? "").trim()
    if (cleaned.length < 60) {
      console.log(
        `[v0] closer chapter ${topic.number} too short (${cleaned.length} chars) — falling back to approved content`,
      )
      return fallback
    }
    return cleaned
  } catch (err) {
    console.log(
      `[v0] closer chapter ${topic.number} ai-fail:`,
      err instanceof Error ? err.message : String(err),
    )
    return fallback
  }

  void values
  void refinement
}

interface SubChunkArgs extends BuildArgs {
  parent: NonNullable<PecaRefinement["outline"]>[number]
  sub: NonNullable<NonNullable<PecaRefinement["outline"]>[number]["subtopics"]>[number]
}

async function generateSubChunk(args: SubChunkArgs): Promise<string> {
  const { peca, sub, parent } = args

  const approvedContent = (sub.content ?? "").trim()
  const fallback =
    approvedContent ||
    `[Conteúdo do subtópico "${sub.title}" — preencha manualmente.]`

  const system = buildPecaSystemPrompt(peca)
  const prompt = buildSubChunkPrompt(args)

  try {
    const text = await withTimeout(
      generateLegalText({
        system,
        prompt,
        mode: "writer",
        temperature: 0.55,
        maxOutputTokens: 1800,
      }),
      20_000,
      `sub-${sub.number}`,
    )

    const cleaned = (text?.text ?? "").trim()
    if (cleaned.length < 50) return fallback
    return cleaned
  } catch (err) {
    console.log(
      `[v0] closer sub ${sub.number} ai-fail:`,
      err instanceof Error ? err.message : String(err),
    )
    return fallback
  }

  void parent
}

async function generatePedidosChunk(args: BuildArgs): Promise<string> {
  const { peca } = args
  const fallback = [
    "a) o recebimento e regular processamento da presente ação;",
    "b) a citação da parte adversa para, querendo, oferecer resposta no prazo legal, sob pena de revelia e confissão;",
    "c) a procedência integral dos pedidos formulados, com a condenação ao pagamento dos valores devidos, custas processuais e honorários advocatícios;",
    "d) a produção de todas as provas em direito admitidas, especialmente documental, testemunhal, pericial e o depoimento pessoal da parte adversa;",
    "e) [pedido específico do caso — ajustar conforme a tese].",
    "",
    "Atribui-se à causa o valor de R$ [valor da causa por extenso].",
  ].join("\n")

  const system = buildPecaSystemPrompt(peca)
  const prompt = buildPedidosPrompt(args)

  try {
    const text = await withTimeout(
      generateLegalText({
        system,
        prompt,
        mode: "writer",
        temperature: 0.4,
        maxOutputTokens: 1500,
      }),
      20_000,
      "pedidos",
    )
    const cleaned = (text?.text ?? "").trim()
    if (cleaned.length < 60) return fallback
    return cleaned
  } catch (err) {
    console.log(
      "[v0] closer pedidos ai-fail:",
      err instanceof Error ? err.message : String(err),
    )
    return fallback
  }
}

/* ========================================================================== */
/*                       Prompts focados (curtos)                              */
/* ========================================================================== */

function buildChapterPrompt(args: ChapterArgs): string {
  const { peca, values, sherlockIntel, refinement, topic, chapterIndex, totalChapters } = args

  const lines: string[] = []
  lines.push(`# CAPÍTULO ${chapterIndex} de ${totalChapters}: ${topic.number} — ${topic.title}`)
  lines.push("")
  lines.push(`Tipo de peça: ${peca.label}`)
  lines.push(`Área: ${peca.area}`)
  lines.push("")

  // Dados do caso (apenas relevantes para este capítulo)
  lines.push("## DADOS DO CASO")
  for (const f of peca.fields) {
    const v = (values[f.id] ?? "").trim()
    if (!v) continue
    if (v.length > 800) {
      lines.push(`- **${f.label}**: ${v.slice(0, 800)}…`)
    } else {
      lines.push(`- **${f.label}**: ${v}`)
    }
  }
  lines.push("")

  // Inteligência do Sherlock (perfil do juiz, etc)
  if (sherlockIntel && sherlockIntel.trim()) {
    lines.push("## INTELIGÊNCIA SOBRE O JULGADOR (Sherlock)")
    lines.push(sherlockIntel.trim().slice(0, 1500))
    lines.push("")
  }

  // Respostas das perguntas personalizadas (Etapa 4)
  const answers = refinement?.questionAnswers ?? {}
  const filledAnswers = Object.entries(answers).filter(
    ([, v]) => (v ?? "").trim().length > 0,
  )
  if (filledAnswers.length > 0) {
    lines.push("## RESPOSTAS DO ADVOGADO (Etapa 4)")
    for (const [k, v] of filledAnswers) {
      lines.push(`- ${k}: ${v}`)
    }
    lines.push("")
  }

  // Conteúdo aprovado da Etapa 5 (espinha)
  const approvedContent = (topic.content ?? "").trim()
  if (approvedContent) {
    lines.push("## CONTEÚDO APROVADO PELO ADVOGADO (Etapa 5) — USE COMO ESPINHA")
    lines.push("```")
    lines.push(approvedContent)
    lines.push("```")
    lines.push("")
  }

  // Estratégia
  if (topic.strategy) {
    lines.push("## ESTRATÉGIA DESTE CAPÍTULO")
    lines.push(topic.strategy)
    lines.push("")
  }

  // Jurisprudência aprovada (com link)
  const juris = topic.jurisprudence ?? []
  if (juris.length > 0) {
    lines.push("## JURISPRUDÊNCIA APROVADA — CITE VERBATIM COM LINK CLICÁVEL")
    for (const j of juris) {
      const courtLabel = j.court ? `${j.court}` : ""
      const dateLabel = j.date ? ` · ${j.date}` : ""
      const numLabel = j.numeroProcesso ? ` (Processo nº ${j.numeroProcesso})` : ""
      lines.push(
        `- ${courtLabel ? courtLabel + " · " : ""}${j.title}${numLabel}${dateLabel} — ${j.snippet ?? ""} (disponível em: ${j.link})`,
      )
    }
    lines.push("")
  }

  // Estilo do advogado
  if (refinement?.styleProfile && refinement.styleProfile.trim()) {
    lines.push("## ESTILO DO ADVOGADO (mimetizar)")
    lines.push(refinement.styleProfile.trim())
    lines.push("")
  }

  // Instruções finais
  lines.push("## REGRAS DE REDAÇÃO")
  lines.push(
    "- Escreva APENAS o corpo deste capítulo. NÃO repita o título do capítulo (ele já foi emitido).",
  )
  lines.push("- NÃO escreva endereçamento, qualificação ou fecho — outros capítulos cuidam disso.")
  lines.push("- Use o conteúdo aprovado como espinha — preserve TODOS os dados específicos (nomes, valores, datas).")
  lines.push("- Preserve placeholders entre colchetes (ex.: [CPF], [endereço completo]).")
  lines.push("- Cite a jurisprudência aprovada VERBATIM com (disponível em: <URL>).")
  lines.push("- Registro forense brasileiro: V. Exa., colaciona-se, pugna-se, à luz, em face de, etc.")
  lines.push("- Mantenha entre 350 e 900 palavras. Se faltar densidade, expanda fundamentação.")
  lines.push("- Termine ao fim do raciocínio do capítulo, SEM transições para o próximo.")

  return lines.join("\n")
}

function buildSubChunkPrompt(args: SubChunkArgs): string {
  const { peca, values, sub, parent } = args

  const lines: string[] = []
  lines.push(`# SUBSEÇÃO ${sub.number} — ${sub.title}`)
  lines.push(`Capítulo pai: ${parent.number} — ${parent.title}`)
  lines.push(`Tipo de peça: ${peca.label}`)
  lines.push("")

  // Dados-chave do caso (compacto)
  const keyValues = peca.fields
    .filter((f) => (values[f.id] ?? "").trim().length > 0)
    .slice(0, 8)
  if (keyValues.length > 0) {
    lines.push("## DADOS-CHAVE")
    for (const f of keyValues) {
      const v = values[f.id]!.slice(0, 400)
      lines.push(`- ${f.label}: ${v}`)
    }
    lines.push("")
  }

  const approvedContent = (sub.content ?? "").trim()
  if (approvedContent) {
    lines.push("## CONTEÚDO APROVADO (espinha)")
    lines.push("```")
    lines.push(approvedContent)
    lines.push("```")
    lines.push("")
  }

  if (sub.strategy) {
    lines.push("## ESTRATÉGIA")
    lines.push(sub.strategy)
    lines.push("")
  }

  const juris = sub.jurisprudence ?? []
  if (juris.length > 0) {
    lines.push("## JURISPRUDÊNCIA APROVADA")
    for (const j of juris) {
      lines.push(
        `- ${j.court ? j.court + " · " : ""}${j.title} — ${j.snippet ?? ""} (disponível em: ${j.link})`,
      )
    }
    lines.push("")
  }

  lines.push("## REGRAS")
  lines.push("- Escreva APENAS o corpo desta subseção. Não repita o título.")
  lines.push("- Mantenha entre 200 e 500 palavras.")
  lines.push("- Cite jurisprudência verbatim com link (disponível em: <URL>).")
  lines.push("- Termine ao fim do raciocínio, sem transições.")

  return lines.join("\n")
}

function buildPedidosPrompt(args: BuildArgs): string {
  const { peca, values, refinement } = args

  const lines: string[] = []
  lines.push(`# PEDIDOS FINAIS DA PEÇA`)
  lines.push(`Tipo: ${peca.label}`)
  lines.push("")

  lines.push("## DADOS DO CASO")
  for (const f of peca.fields) {
    const v = (values[f.id] ?? "").trim()
    if (!v) continue
    lines.push(`- ${f.label}: ${v.slice(0, 400)}`)
  }
  lines.push("")

  // Tudo o que o outline aprovado já discutiu
  if (refinement?.outline && refinement.outline.length > 0) {
    lines.push("## CAPÍTULOS DA PEÇA (para coerência dos pedidos)")
    for (const t of refinement.outline) {
      lines.push(`- ${t.number}: ${t.title}`)
    }
    lines.push("")
  }

  lines.push("## REGRAS DE REDAÇÃO DOS PEDIDOS")
  lines.push(
    "- Escreva APENAS o ROL de pedidos numerados em alíneas (a, b, c, d...), em UMA linha cada.",
  )
  lines.push("- NÃO escreva 'DOS PEDIDOS' nem 'DIANTE DO EXPOSTO' — esse cabeçalho já foi emitido.")
  lines.push("- Inclua: recebimento, citação, procedência, condenação, provas, valor da causa.")
  lines.push("- Encerre com: Atribui-se à causa o valor de R$ [valor por extenso].")
  lines.push("- Termine sem 'Termos em que' nem assinatura — o fecho determinístico vem depois.")

  return lines.join("\n")
}

/* ========================================================================== */
/*                       Timeout helper                                        */
/* ========================================================================== */

function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  return Promise.race<T>([
    p,
    new Promise<T>((_, rej) =>
      setTimeout(() => rej(new Error(`timeout-${label}-${ms}ms`)), ms),
    ),
  ])
}
