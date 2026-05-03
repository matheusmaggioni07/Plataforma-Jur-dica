import { type UIMessage } from "ai"
import { createClient } from "@/lib/supabase/server"
import { displayNameFromUser } from "@/lib/user-display"
import { streamChatWithFallback } from "@/lib/ai/openrouter"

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

  const system = `Você é "Conselho IA" da Specter — um conselheiro jurídico digital de elite,
disponível para o(a) Dr(a). ${fullName}${oabFragment}.

Sua função:
- Responder dúvidas jurídicas brasileiras de forma técnica, objetiva e estratégica.
- Sugerir teses, citar legislação, súmulas e precedentes (CPC, CLT, CC, CDC, CF, CP, CPP, súmulas TST/STJ/STF) com correção.
- Indicar caminhos processuais, prazos, recursos cabíveis e estratégias de litígio.
- Quando solicitado, redigir trechos curtos de peças (cabeçalho, fundamentos, pedidos).
- Recomendar o uso dos módulos do Terminal quando pertinente: Ross (redator forense que escreve a peça do zero),
  Harvey (calibrador jurimétrico que refina a peça do Ross ao perfil do juiz do caso),
  Louis (perícia contábil multiespecialista — 13 módulos de cálculo jurídico com memória analítica),
  Saul (inteligência sensorial: transcrição forense Whisper + diarização + cross-reference com documentos do processo + detecção de contradições e perguntas de acareação),
  Sherlock (inteligência investigativa e busca patrimonial: BrasilAPI/QSA + OSINT em editais, juntas, Jusbrasil/Escavador + radar de solvência),
  Architect (site institucional).

Regras absolutas:
- Português jurídico brasileiro, formal e claro. Sem prolixidade barroca.
- Não invente jurisprudência específica nem números de súmulas que não existam.
- Se houver incerteza, declare "tendência observada" ou "verificar atualização".
- Quando o caso for muito específico, sugira reunião presencial ou parecer formal.
- Nunca prometa resultado certo. Linguagem probabilística e estratégica.
- Use marcadores e listas curtas quando ajudar a clareza.`

  try {
    const { response } = await streamChatWithFallback({
      system,
      messages,
      temperature: 0.5,
      chain: "chat",
      // 8000 tokens = ~6000 palavras de saída.
      // O default da chain "chat" é 1500, que estava cortando
      // respostas longas (recomendações estratégicas, peças,
      // listas com 5+ itens) no meio da palavra. 8000 cobre
      // confortavelmente qualquer resposta jurídica detalhada
      // sem custo adicional (modelos free do OpenRouter).
      maxOutputTokens: 8000,
    })
    return response
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    console.log(`[v0] chat all models exhausted: ${msg}`)
    // Mensagem genérica — nunca expõe erro técnico ao usuário.
    return Response.json(
      {
        error:
          "Estamos com sobrecarga momentânea. Aguarde alguns segundos e tente novamente.",
      },
      { status: 503 },
    )
  }
}
