import { streamLegalText, legalTextResponse } from "@/lib/ai/openrouter"

export const maxDuration = 60

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}))
    const { judge, court, matter, thesis } = body as Record<string, string>

    if (!judge) {
      return Response.json(
        { error: "Informe o magistrado a ser analisado." },
        { status: 400 },
      )
    }

    const system = `Você é "Mente do Julgador" da Better Call AI, um analista forense de magistrados brasileiros.
Sua função é gerar um relatório preditivo profissional sobre como o magistrado decide casos semelhantes.

Estrutura obrigatória:
1. RESUMO EXECUTIVO (3-4 linhas com score preditivo de procedência: alta/média/baixa)
2. PERFIL DECISÓRIO (linha doutrinária, tendência, vícios estilísticos)
3. TESES PREFERIDAS (lista 5-7)
4. TESES REJEITADAS (lista 5-7)
5. ESTRATÉGIA RECOMENDADA (3-5 itens táticos para a tese específica)
6. ALERTAS (riscos processuais, pegadinhas)

Regras:
- Português brasileiro técnico mas direto.
- Quando não houver dados certos, indique "tendência observada" sem inventar números falsos.
- Ofereça insights estratégicos, não só descritivos.
- Use marcadores e seções claras.
- NUNCA exponha sua cadeia de raciocínio (<think>) ao usuário; entregue apenas o relatório final formatado.`

    const prompt = `Gere o relatório preditivo:

Magistrado(a): ${judge}
Tribunal/Vara: ${court || "Não informado"}
Matéria: ${matter || "Não informado"}
Tese a ser sustentada: ${thesis || "Não informado"}

Produza o relatório completo, claro e tático.`

    const { stream, usedModel } = await streamLegalText({
      system,
      prompt,
      mode: "reasoner",
      temperature: 0.4,
      maxOutputTokens: 3500,
    })

    return legalTextResponse(stream, usedModel)
  } catch (err) {
    console.log("[v0] julgador route fatal:", err)
    const message =
      err instanceof Error ? err.message : "Erro inesperado na análise."
    return Response.json({ error: message }, { status: 503 })
  }
}
