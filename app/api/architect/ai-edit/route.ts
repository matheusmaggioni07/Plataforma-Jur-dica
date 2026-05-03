/**
 * Edição de site por linguagem natural.
 *
 * POST /api/architect/ai-edit
 *   body: { html, instruction, firmName? }
 *   resp: { html, usedModel } | { error }
 *
 * O modelo recebe o HTML completo do site + uma instrução em português
 * (ex.: "muda o título para azul-marinho e adiciona uma seção de FAQ
 * com 4 perguntas") e devolve um novo HTML completo, autocontido,
 * pronto para substituir o anterior.
 *
 * Garantias:
 *  - O endpoint só retorna 200 quando o HTML resultante é íntegro
 *    (contém <html, <body, </html>); caso contrário é considerado
 *    truncado e respondemos 502 com mensagem orientativa.
 *  - Se nenhum modelo da chain estiver disponível, devolvemos 503
 *    para que o cliente possa cair no editor manual.
 *  - Strip defensivo de fences ```html``` que alguns modelos free
 *    insistem em colocar mesmo após instrução explícita.
 */

import { generateLegalText } from "@/lib/ai/openrouter"

export const runtime = "nodejs"
export const maxDuration = 60

const HTML_LIMIT = 1_500_000
const INSTRUCTION_MIN = 3
const INSTRUCTION_MAX = 1500

/**
 * Remove fences ```...``` que alguns modelos teimam em adicionar,
 * mesmo quando instruídos a não fazer. Preserva o HTML cru.
 */
function stripMarkdownFences(text: string): string {
  const trimmed = text.trim()
  // ```html ... ``` ou ``` ... ```
  const fenceMatch = trimmed.match(
    /^```(?:html|HTML)?\s*\n?([\s\S]*?)\n?```\s*$/,
  )
  if (fenceMatch) return fenceMatch[1].trim()
  return trimmed
}

/**
 * Validação leve: para considerar válido, o HTML precisa ter as âncoras
 * estruturais. Modelos free com truncamento devolvem prefixo só.
 */
function isCompleteHtmlDocument(html: string): boolean {
  if (html.length < 800) return false
  const lower = html.toLowerCase()
  return (
    lower.includes("<html") &&
    lower.includes("<body") &&
    lower.includes("</body>") &&
    lower.includes("</html>")
  )
}

const SYSTEM = `Você é um editor sênior de HTML institucional para escritórios de advocacia.
Sua missão é receber o HTML COMPLETO de um site e uma INSTRUÇÃO em português,
aplicar a instrução com precisão cirúrgica e devolver o HTML COMPLETO modificado.

REGRAS INVIOLÁVEIS:
1. Devolva SOMENTE o HTML completo, começando em <!DOCTYPE html> ou <html.
   Sem markdown, sem fences \`\`\`, sem explicações, sem comentários extras
   antes ou depois do documento.
2. Preserve todo o resto do HTML que não foi pedido para mudar — fontes,
   classes, scripts, meta tags, atributos, IDs, estrutura de seções, copy.
3. Faça apenas o que a instrução pedir. Não adicione "melhorias" não
   solicitadas. Não troque o template visual.
4. Se a instrução for ambígua, escolha a interpretação mais conservadora.
5. Se a instrução for impossível ou perigosa (ex.: remover scripts essenciais),
   ignore-a e devolva o HTML original sem alterações.
6. Mantenha o documento autocontido e válido — não importe arquivos externos
   além dos que já existiam.
7. Idioma final do site = idioma do HTML original. Não traduza copy.`

function buildUserPrompt(html: string, instruction: string, firmName?: string) {
  const firmTag = firmName ? `\nEscritório: ${firmName}` : ""
  return `HTML ATUAL DO SITE:
\`\`\`html
${html}
\`\`\`
${firmTag}

INSTRUÇÃO DE EDIÇÃO (em português):
${instruction}

Devolva agora o HTML COMPLETO modificado. Apenas o HTML.`
}

export async function POST(req: Request) {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: "Corpo inválido." }, { status: 400 })
  }

  const { html, instruction, firmName } = body as {
    html?: unknown
    instruction?: unknown
    firmName?: unknown
  }

  if (typeof html !== "string" || html.length < 200) {
    return Response.json(
      { error: "HTML ausente ou muito curto." },
      { status: 400 },
    )
  }
  if (html.length > HTML_LIMIT) {
    return Response.json(
      { error: "HTML excede 1.5 MB." },
      { status: 413 },
    )
  }
  if (
    typeof instruction !== "string" ||
    instruction.trim().length < INSTRUCTION_MIN
  ) {
    return Response.json(
      { error: "Descreva a alteração desejada." },
      { status: 400 },
    )
  }
  if (instruction.length > INSTRUCTION_MAX) {
    return Response.json(
      { error: "Instrução muito longa (máx. 1500 caracteres)." },
      { status: 400 },
    )
  }

  const prompt = buildUserPrompt(
    html,
    instruction.trim(),
    typeof firmName === "string" ? firmName : undefined,
  )

  try {
    const { text, usedModel } = await generateLegalText({
      system: SYSTEM,
      prompt,
      // Edição precisa ser conservadora — temperatura baixa.
      temperature: 0.3,
      // O HTML pode ser grande; orçamento generoso para o output.
      // Cuidado: alguns modelos free truncam acima de 4-5K tokens.
      maxOutputTokens: 6500,
      chain: "html",
    })

    const cleaned = stripMarkdownFences(text)

    if (!isCompleteHtmlDocument(cleaned)) {
      console.log(
        "[v0] ai-edit truncado/inválido — len:",
        cleaned.length,
        "model:",
        usedModel,
      )
      return Response.json(
        {
          error:
            "A IA devolveu um HTML incompleto. Tente uma instrução mais curta ou edite manualmente no painel Código.",
        },
        { status: 502 },
      )
    }

    if (cleaned.length > HTML_LIMIT) {
      return Response.json(
        { error: "HTML resultante excede 1.5 MB." },
        { status: 413 },
      )
    }

    return Response.json(
      { html: cleaned, usedModel },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    )
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.log("[v0] ai-edit fatal:", msg)
    return Response.json(
      {
        error:
          "IA temporariamente indisponível para edição. Tente novamente em alguns segundos ou edite manualmente.",
      },
      { status: 503 },
    )
  }
}
