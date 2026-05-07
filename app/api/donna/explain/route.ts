import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { generateLegalText } from "@/lib/ai/openrouter"

/**
 * POST /api/donna/explain
 *
 * "Explicar juridiquês" — recebe um trecho de texto jurídico (cláusula
 * de contrato, ementa, despacho, etc.) e devolve uma versão em
 * português claro, escrita no tom que o cliente vai entender.
 *
 * Não é refinador de prompt (esse é o /api/refine). Aqui é o oposto:
 * o input é técnico, o output é leigo.
 *
 * Não persiste nada — é uma operação stateless. Se o advogado quiser
 * mandar a explicação para o cliente, ele copia e cola no painel de
 * Comunicações (que já existe).
 */

export const maxDuration = 30

const SYSTEM = `Você é a Donna, assistente jurídica do escritório. Sua tarefa: traduzir texto jurídico técnico em português claro para o cliente leigo entender.

Regras:
- Evite "juridiquês". Substitua "exequente"/"executado" por "quem cobra"/"quem é cobrado", "in casu" por "neste caso", etc.
- Mantenha precisão: não invente fatos, não suavize riscos, não dê conselho fora do escrito.
- Estrutura curta: 2-5 parágrafos no máximo. Use marcadores quando ajudar.
- NÃO repita o texto original. NÃO peça desculpas. NÃO comece com "Claro,"/"Aqui está".
- NÃO use frases como "este texto explica que" — vá direto ao conteúdo.
- Tom: respeitoso, calmo, sem familiaridade excessiva.
- Português brasileiro.

Devolva APENAS a explicação em texto puro, sem títulos, sem markdown decorativo, sem assinatura.`

export async function POST(request: Request) {
  // Auth: explain consome IA, então exigimos sessão para evitar abuso
  // de modelos free pelo endpoint público.
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }

  let body: { text?: unknown; audience?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 })
  }

  const text = typeof body.text === "string" ? body.text.trim() : ""
  // Audiência opcional: ajusta o tom ("cliente", "leigo", "criança").
  // Default = cliente comum, que cobre 95% dos casos.
  const audience =
    typeof body.audience === "string" && body.audience.trim()
      ? body.audience.trim()
      : "cliente leigo (sem formação jurídica)"

  if (!text) {
    return NextResponse.json({ error: "text_required" }, { status: 400 })
  }
  if (text.length > 8000) {
    // Texto muito longo estoura o budget de tokens do modelo free.
    // 8k chars ≈ 2k tokens, deixa folga para a resposta caber.
    return NextResponse.json(
      { error: "text_too_long", message: "Texto muito longo. Máximo 8.000 caracteres." },
      { status: 400 },
    )
  }

  const userPrompt = `Explique o texto abaixo para: ${audience}.

Texto original:
"""
${text}
"""

Responda apenas com a explicação, em português claro.`

  try {
    const { text: explanation, usedModel } = await generateLegalText({
      system: SYSTEM,
      prompt: userPrompt,
      // Cadeia "chat" prioriza modelos de baixa latência. Explicar é
      // tarefa bounded e o usuário está esperando síncrono.
      chain: "chat",
      temperature: 0.3,
      maxOutputTokens: 1200,
    })
    return NextResponse.json({ explanation, model: usedModel })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "ai_unavailable"
    console.log("[v0] /api/donna/explain failed:", msg)
    return NextResponse.json(
      { error: "ai_unavailable", message: msg },
      { status: 503 },
    )
  }
}
