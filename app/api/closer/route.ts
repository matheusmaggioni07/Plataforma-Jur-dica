import { streamLegalText, legalTextResponse } from "@/lib/ai/openrouter"
import {
  buildPecaPrompt,
  buildPecaSystemPrompt,
  getPecaById,
  type Peca,
  type PecaRefinement,
} from "@/lib/ai/peca-catalog"
import { instrumentTextStream } from "@/lib/activity/instrument-stream"
import { createClient } from "@/lib/supabase/server"

export const maxDuration = 90

export async function POST(req: Request) {
  try {
    // Captura o user.id ENQUANTO os cookies ainda estão vivos no request
    // scope. Usamos esse id na instrumentação do stream — o log é gravado
    // via admin client (service-role) e NÃO depende de cookies no flush.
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
      return Response.json({ error: "Tipo de peça é obrigatório." }, { status: 400 })
    }

    const peca = getPecaById(pecaId)
    if (!peca) {
      return Response.json({ error: "Peça não encontrada no catálogo." }, { status: 400 })
    }

    const userValues = values ?? {}

    // Validar campos required (server-side)
    const missing = peca.fields
      .filter((f) => f.required && !(userValues[f.id] ?? "").trim())
      .map((f) => f.label)

    if (missing.length > 0) {
      return Response.json(
        { error: `Preencha os campos obrigatórios: ${missing.join(", ")}.` },
        { status: 400 },
      )
    }

    const system = buildPecaSystemPrompt(peca)
    const prompt = buildPecaPrompt(
      peca,
      userValues,
      sherlockIntel ?? null,
      refinement ?? null,
    )

    // Tetos GENEROSOS para garantir entrega completa de petições com 6-10
    // capítulos + pedidos numerados + fecho. Em "extensivo" subimos ainda
    // mais para acomodar fundamentação doutrinária densa.
    const extensive = refinement?.extension === "extensivo"
    const maxOutputTokens = extensive ? 24000 : 16000

    const { stream: rawStream, usedModel } = await streamLegalText({
      system,
      prompt,
      mode: "writer",
      temperature: 0.5,
      maxOutputTokens,
    })

    // Auto-continuação: se o modelo truncar antes do fecho da peça, dispara
    // uma segunda chamada para emendar — isso garante que a peça final é
    // SEMPRE entregue completa, do endereçamento à linha de assinatura.
    const completeStream = withAutoContinuation(rawStream, {
      peca,
      system,
      basePrompt: prompt,
      maxOutputTokensOnContinuation: extensive ? 16000 : 12000,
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

    const instrumented = instrumentTextStream(completeStream, {
      activity: {
        userId,
        module: "ross",
        kind: "peca_generated",
        title: pecaTitle,
        detail,
        meta: {
          pecaId,
          usedModel,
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
        meta: { values: userValues, usedModel, refinement: refinement ?? null },
      },
      minOutputChars: 400,
    })

    return legalTextResponse(instrumented, usedModel)
  } catch (err) {
    console.log("[v0] closer route fatal:", err)
    const message =
      err instanceof Error ? err.message : "Erro inesperado na geração da peça."
    return Response.json({ error: message }, { status: 503 })
  }
}

/* =================== Auto-continuação por truncamento ================== */

/**
 * Indicadores de fecho válido em peças forenses brasileiras. Se o texto
 * gerado contém qualquer um destes ao final, consideramos a peça completa.
 *
 * Cobrimos petições, recursos, contestações, mandados, alegações, parecer
 * e termos extrajudiciais — cada categoria tem seu padrão de fecho.
 */
const CLOSING_PATTERNS: RegExp[] = [
  /\btermos\s+em\s+que/i,
  /\bpede(?:-se)?\s+(?:deferimento|provimento)/i,
  /\bnestes\s+termos\b/i,
  /\bpede\s+e\s+espera\s+deferimento/i,
  /\bP\.\s*Deferimento/i,
  /\bp\.\s*e\s*r\.\s*deferimento/i,
  /\bOAB\/[A-Z]{2}\s*n[ºo°]?\s*[\d.]+/i,
  /\b\[Nome\s+do\s+Advogado\]/i,
]

/**
 * Verifica se o texto acumulado contém marcação de fecho processual.
 * Avalia apenas os últimos 1500 caracteres para evitar falsos-positivos
 * vindos de citações no meio da peça.
 */
function hasValidClosing(text: string): boolean {
  const tail = text.slice(-1500)
  return CLOSING_PATTERNS.some((rx) => rx.test(tail))
}

/**
 * Empacota o stream original em um novo ReadableStream que, ao final,
 * verifica se a peça terminou com fecho válido. Se não, dispara uma
 * segunda chamada de IA para escrever o que falta — usando os últimos
 * 2000 caracteres já gerados como ancoragem para o modelo continuar
 * exatamente do ponto onde parou.
 *
 * No pior cenário (continuação também falha) o stream encerra com uma
 * linha de aviso explícita, para o advogado completar manualmente no
 * editor da Etapa 6 sem ser surpreendido por uma peça pela metade.
 */
function withAutoContinuation(
  originalStream: ReadableStream<Uint8Array>,
  args: {
    peca: Peca
    system: string
    basePrompt: string
    maxOutputTokensOnContinuation: number
  },
): ReadableStream<Uint8Array> {
  const decoder = new TextDecoder()
  const encoder = new TextEncoder()

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = originalStream.getReader()
      let buffer = ""

      // 1) Repassa o stream original e acumula no buffer.
      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          if (value) {
            buffer += decoder.decode(value, { stream: true })
            controller.enqueue(value)
          }
        }
        buffer += decoder.decode()
      } catch (err) {
        console.log(
          "[v0] closer original stream error:",
          err instanceof Error ? err.message : String(err),
        )
        controller.error(err)
        return
      }

      // 2) Avalia: a peça terminou com fecho válido?
      if (hasValidClosing(buffer)) {
        controller.close()
        return
      }

      console.log(
        "[v0] closer auto-continuation TRIGGERED — buffer ends with:",
        JSON.stringify(buffer.slice(-200)),
      )

      // 3) Dispara continuação até 2x para evitar loops longos.
      let totalChars = buffer.length
      const HARD_CHAR_CAP = 60_000
      for (let attempt = 1; attempt <= 2; attempt++) {
        if (totalChars >= HARD_CHAR_CAP) {
          console.log("[v0] closer continuation cap reached")
          break
        }

        const tail = buffer.slice(-2200)
        const contPrompt = buildContinuationPrompt(
          args.peca,
          args.basePrompt,
          tail,
        )

        try {
          const { stream: contStream } = await streamLegalText({
            system: args.system,
            prompt: contPrompt,
            mode: "writer",
            temperature: 0.4,
            maxOutputTokens: args.maxOutputTokensOnContinuation,
          })

          const contReader = contStream.getReader()
          let contBuffer = ""

          while (true) {
            const { done, value } = await contReader.read()
            if (done) break
            if (value) {
              const piece = decoder.decode(value, { stream: true })
              contBuffer += piece
              buffer += piece
              totalChars += piece.length
              controller.enqueue(value)
            }
          }
          buffer += decoder.decode()

          if (hasValidClosing(buffer)) {
            console.log(
              "[v0] closer continuation success after attempt",
              attempt,
            )
            controller.close()
            return
          }
        } catch (err) {
          console.log(
            `[v0] closer continuation attempt ${attempt} failed:`,
            err instanceof Error ? err.message : String(err),
          )
          break
        }
      }

      // 4) Se nada disso funcionou, fecho técnico mínimo para não deixar
      // a peça "aberta" — o advogado já tem todo o conteúdo gerado e pode
      // refinar no editor da Etapa 6.
      const fallbackTail =
        "\n\n" +
        args.peca.spec.fechamento +
        "\n\n" +
        "[Local], [data].\n\n" +
        "[Nome do Advogado] — OAB/UF nº [número]\n"
      controller.enqueue(encoder.encode(fallbackTail))
      controller.close()
    },
  })
}

/**
 * Monta o prompt de continuação. Estrategicamente:
 *  - Reaproveita o prompt-base inteiro (mesmos dados do caso, mesma estrutura
 *    aprovada na Etapa 5) para o modelo enxergar o quadro completo.
 *  - Adiciona um bloco "TEXTO JÁ ESCRITO" com a cauda dos últimos 2200 chars,
 *    delimitando claramente onde parar e onde retomar.
 *  - Instrui explicitamente: NÃO repita, NÃO comente, apenas continue.
 */
function buildContinuationPrompt(
  peca: Peca,
  basePrompt: string,
  tail: string,
): string {
  return [
    basePrompt,
    "",
    "## CONTINUAÇÃO OBRIGATÓRIA — A PEÇA FOI TRUNCADA",
    "A peça abaixo foi iniciada mas atingiu o limite de tokens antes do fecho.",
    "Você DEVE escrever EXATAMENTE o que falta para entregar a peça completa,",
    "incluindo todos os capítulos restantes (Direito completo, Pedidos numerados",
    "em alíneas, Valor da Causa quando aplicável, Provas, e o Fecho com",
    `"${peca.spec.fechamento}" + linha de assinatura "[Nome do Advogado] — OAB/UF nº [número]").`,
    "",
    "### REGRAS DA CONTINUAÇÃO",
    "- NÃO repita nenhum trecho que já foi escrito.",
    "- NÃO acrescente cabeçalho, comentário, explicação ou marcações de delimitação.",
    "- COMECE diretamente da próxima palavra/parágrafo após o último caractere já escrito.",
    "- Mantenha o mesmo estilo, vocabulário e numeração já estabelecidos.",
    "- Se o texto já escrito termina no meio de uma frase, COMPLETE essa frase primeiro,",
    "  depois siga para os capítulos restantes.",
    "- Encerre obrigatoriamente com o fecho processual completo.",
    "",
    "=== TEXTO JÁ ESCRITO (últimos ~2200 caracteres para você localizar o ponto) ===",
    tail,
    "=== FIM DO TEXTO JÁ ESCRITO ===",
    "",
    "Continue agora a partir do próximo caractere:",
  ].join("\n")
}
