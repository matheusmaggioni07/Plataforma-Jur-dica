import { streamText } from "ai"
import { MODELS, model } from "@/lib/ai/openrouter"

export const maxDuration = 60

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}))
  const { target, kind, context } = body as Record<string, string>

  if (!target) {
    return Response.json(
      { error: "Informe o nome ou razão social do alvo." },
      { status: 400 },
    )
  }

  const result = streamText({
    model: model(MODELS.REASONER),
    system: `Você é "Dossiê Total" da Better Call AI, um analista forense que produz inteligência completa
sobre pessoas físicas e jurídicas brasileiras.

Estrutura obrigatória do relatório:
1. IDENTIFICAÇÃO (resumo de quem é)
2. PERFIL PATRIMONIAL APARENTE (faixa, indícios de bens, mercado de atuação)
3. VÍNCULOS SOCIETÁRIOS / FAMILIARES (quando aplicável)
4. PERFIL PROCESSUAL (matérias mais litigadas, posturas processuais típicas, taxa de acordo)
5. RISCOS REPUTACIONAIS / NOTÍCIAS RELEVANTES
6. PONTOS DE ALAVANCAGEM (vetores estratégicos para a contraparte explorar)
7. ALERTAS / RECOMENDAÇÕES TÁTICAS

Regras:
- Você não tem acesso a bases reais — produza um modelo plausível e verossímil baseado no contexto.
- Nunca invente CPF/CNPJ, números de processo ou endereços.
- Quando não tiver certeza, marque como "indício a confirmar em diligência".
- Português jurídico técnico, claro e objetivo.
- NUNCA exponha sua cadeia de raciocínio (<think>) ao usuário; entregue apenas o relatório final formatado.`,
    prompt: `Gere o dossiê:

Alvo: ${target}
Tipo: ${kind || "Não informado"}
Contexto adicional / objetivo: ${context || "Não informado"}

Produza o relatório completo seguindo a estrutura obrigatória.`,
  })

  return result.toTextStreamResponse()
}
