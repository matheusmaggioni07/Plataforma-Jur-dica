/**
 * Ross — Chat sobre a peça gerada (Etapa 06).
 *
 * Endpoint NON-stream (request → resposta única) consumido pelo painel
 * lateral "Converse com a IA sobre seu documento" do `step-document.tsx`.
 *
 * Recebe:
 *   - `peca`     : label da peça (ex.: "Petição Inicial — Cível")
 *   - `document` : texto integral da peça atualmente no editor
 *   - `messages` : histórico do chat (array { role: "user"|"ai", text })
 *   - `question` : mensagem nova do advogado
 *
 * Devolve:
 *   - `{ answer: string }` — resposta da IA, em PT-BR forense.
 *
 * Usa a chain `chat` do OpenRouter (modelos rápidos, baixa latência) com
 * fallback automático e resposta genérica em caso de sobrecarga total.
 */

import { NextResponse } from "next/server"
import { generateLegalText } from "@/lib/ai/openrouter"

export const runtime = "nodejs"
export const maxDuration = 30

interface ChatBody {
  peca?: string
  document?: string
  messages?: { role: "user" | "ai"; text: string }[]
  question?: string
}

export async function POST(req: Request) {
  let body: ChatBody = {}
  try {
    body = (await req.json()) as ChatBody
  } catch {
    return NextResponse.json({ error: "Body inválido." }, { status: 400 })
  }

  const question = (body.question ?? "").trim()
  if (!question) {
    return NextResponse.json(
      { error: "Mensagem vazia." },
      { status: 400 },
    )
  }

  const peca = (body.peca ?? "peça").slice(0, 120)
  const document = (body.document ?? "").slice(0, 18_000)
  const history = Array.isArray(body.messages) ? body.messages.slice(-6) : []

  const historyBlock = history
    .map(
      (m) =>
        `${m.role === "user" ? "Advogado" : "IA"}: ${(m.text ?? "").slice(0, 800)}`,
    )
    .join("\n")

  const system = [
    "Você é o assistente jurídico do Specter — Ross, redator forense.",
    "Tarefa: responder dúvidas do advogado sobre a peça que ele está editando agora,",
    "ou propor reescritas pontuais quando solicitado. Responda SEMPRE em PT-BR,",
    "tom técnico-forense, objetivo, sem firulas. NUNCA invente jurisprudência,",
    "lei ou número de processo. Quando o advogado pedir reescrita de um trecho,",
    "responda apenas com o trecho reescrito, sem cabeçalhos extras.",
    "Limite a resposta a 200 palavras, salvo quando o advogado pedir reescrita longa.",
  ].join(" ")

  const prompt = [
    `# Peça em edição\n${peca}\n`,
    document
      ? `# Conteúdo atual da peça (recortado)\n\`\`\`\n${document}\n\`\`\``
      : "",
    historyBlock ? `# Histórico recente\n${historyBlock}` : "",
    `# Pergunta do advogado\n${question}`,
  ]
    .filter(Boolean)
    .join("\n\n")

  try {
    const { text } = await generateLegalText({
      system,
      prompt,
      temperature: 0.45,
      maxOutputTokens: 900,
      chain: "chat",
    })
    const answer = (text ?? "").trim()
    if (!answer) {
      return NextResponse.json({
        answer:
          "Não consegui formular uma resposta agora. Reformule a pergunta ou tente novamente em instantes.",
      })
    }
    return NextResponse.json({ answer })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "erro desconhecido"
    console.log("[v0] /api/ross/chat erro:", msg.slice(0, 200))
    return NextResponse.json(
      {
        answer:
          "Estamos com sobrecarga momentânea. Aguarde alguns segundos e tente novamente.",
      },
      { status: 200 },
    )
  }
}
