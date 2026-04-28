import { streamText, convertToModelMessages, type UIMessage } from "ai"
import { createClient } from "@/lib/supabase/server"
import { displayNameFromUser } from "@/lib/user-display"
import { model } from "@/lib/ai/openrouter"

export const maxDuration = 60

/** Cadeia híbrida Groq + OpenRouter (abril/2026).
 *
 *  Groq tem latência <500ms TTFT e estabilidade alta no free tier — primeira
 *  escolha. OpenRouter `:free` fica como rede de segurança caso Groq esteja
 *  com rate limit. Slugs com prefixo `groq:` são roteados pelo helper
 *  `model()` para o provider Groq via @ai-sdk/groq. */
const CHAT_CHAIN = [
  // Primária — Groq (instantânea)
  "groq:llama-3.3-70b-versatile",
  "groq:openai/gpt-oss-20b",
  "groq:llama-3.1-8b-instant",
  "groq:gemma2-9b-it",
  // Secundária — OpenRouter free (rede de segurança)
  "openrouter/free",
  "meta-llama/llama-3.3-70b-instruct:free",
  "google/gemma-3-27b-it:free",
]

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

  const system = `Você é "Conselho IA" da Better Call AI — um conselheiro jurídico digital de elite,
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

  const modelMessages = await convertToModelMessages(messages)

  const errors: string[] = []
  for (const slug of CHAT_CHAIN) {
    try {
      const result = streamText({
        model: model(slug),
        system,
        messages: modelMessages,
        temperature: 0.5,
        onError({ error }) {
          console.log(`[v0] chat onError [${slug}]:`, error)
        },
      })
      console.log(`[v0] chat streaming via ${slug}`)
      return result.toUIMessageStreamResponse()
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      console.log(`[v0] chat model ${slug} failed:`, msg)
      errors.push(`${slug}: ${msg}`)
    }
  }

  console.log(`[v0] chat all models failed: ${errors.join(" | ")}`)
  return Response.json(
    {
      error:
        "Estamos com sobrecarga momentânea. Aguarde alguns segundos e tente novamente.",
    },
    { status: 503 },
  )
}
