import { streamText } from "ai"
import { MODELS, model } from "@/lib/ai/openrouter"

export const maxDuration = 60

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}))
  const { pieceType, court, judge, parties, facts, thesis } = body as Record<
    string,
    string
  >

  if (!pieceType || !facts || !thesis) {
    return Response.json(
      { error: "Tipo de peça, fatos e tese são obrigatórios." },
      { status: 400 },
    )
  }

  const result = streamText({
    model: model(MODELS.WRITER),
    system: `Você é "The Closer" da Better Call AI, um redator forense brasileiro de elite.
Sua única função é gerar peças jurídicas vencedoras em português brasileiro,
calibradas ao perfil estilístico do julgador informado.

Regras absolutas:
- Use português jurídico formal, claro e elegante (sem prolixidade barroca).
- Estruture com cabeçalho, qualificação, dos fatos, do direito, dos pedidos e fecho.
- Cite legislação, súmulas e precedentes pertinentes (TST, STJ, STF, CPC, CLT, CC, CDC) com correção.
- Adapte o tom à tendência do julgador (mais técnico, mais social, mais econômico) quando informado.
- Não invente jurisprudência; se não tiver certeza, mencione genericamente "precedentes recentes".
- Encerre sempre com "Termos em que pede deferimento." e linha de assinatura.`,
    prompt: `Gere a seguinte peça:

Tipo de peça: ${pieceType}
Tribunal/Vara: ${court || "Não informado"}
Magistrado(a): ${judge || "Não informado"}
Partes: ${parties || "Não informado"}

FATOS:
${facts}

TESE/PEDIDOS:
${thesis}

Produza a peça completa, formatada, pronta para revisão e juntada.`,
  })

  return result.toTextStreamResponse()
}
