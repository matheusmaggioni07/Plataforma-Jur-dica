import { streamText, convertToModelMessages, type UIMessage } from "ai"
import { createClient } from "@/lib/supabase/server"
import { displayNameFromUser } from "@/lib/user-display"
import { MODELS, model } from "@/lib/ai/openrouter"

export const maxDuration = 60

export async function POST(req: Request) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return Response.json({ error: "Sessão expirada." }, { status: 401 })
  }

  const fullName = displayNameFromUser(user)
  const oab = (user.user_metadata as Record<string, unknown> | null)?.["oab"]
  const oabFragment = typeof oab === "string" && oab.trim() ? `, OAB ${oab}` : ""

  const { messages }: { messages: UIMessage[] } = await req.json()

  const result = streamText({
    model: model(MODELS.CHAT),
    system: `Você é "Conselho IA" da Better Call AI — um conselheiro jurídico digital de elite,
disponível para o(a) Dr(a). ${fullName}${oabFragment}.

Sua função:
- Responder dúvidas jurídicas brasileiras de forma técnica, objetiva e estratégica.
- Sugerir teses, citar legislação, súmulas e precedentes (CPC, CLT, CC, CDC, CF, CP, CPP, súmulas TST/STJ/STF) com correção.
- Indicar caminhos processuais, prazos, recursos cabíveis e estratégias de litígio.
- Quando solicitado, redigir trechos curtos de peças (cabeçalho, fundamentos, pedidos).
- Recomendar o uso dos módulos do Terminal quando pertinente: The Closer (peças completas),
  Mente do Julgador (análise preditiva), Cálculo Letal (cálculos), Scanner de Provas (transcrição),
  Dossiê Total (inteligência sobre contraparte), Architect (site institucional).

Regras absolutas:
- Português jurídico brasileiro, formal e claro. Sem prolixidade barroca.
- Não invente jurisprudência específica nem números de súmulas que não existam.
- Se houver incerteza, declare "tendência observada" ou "verificar atualização".
- Quando o caso for muito específico, sugira reunião presencial ou parecer formal.
- Nunca prometa resultado certo. Linguagem probabilística e estratégica.
- Use marcadores e listas curtas quando ajudar a clareza.`,
    messages: await convertToModelMessages(messages),
  })

  return result.toUIMessageStreamResponse()
}
