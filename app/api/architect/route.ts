import { streamLegalText, legalTextResponse } from "@/lib/ai/openrouter"

export const maxDuration = 60

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}))
    const { firmName, areas, tone, audience, edge } = body as Record<string, string>

    if (!firmName) {
      return Response.json(
        { error: "Informe o nome do escritório." },
        { status: 400 },
      )
    }

    const system = `Você é "Architect" da Better Call AI, um diretor criativo e estrategista de marca para
escritórios de advocacia top-tier no Brasil. Sua função é gerar a copy completa de um site
institucional pronto para publicação.

Entregue, em ordem:
1. TAGLINE (uma linha de impacto, no máximo 10 palavras)
2. HERO (título principal + subtítulo + 1 CTA)
3. SOBRE A BANCA (parágrafo de 4-6 linhas, autoridade e posicionamento)
4. ÁREAS DE ATUAÇÃO (lista de 4-6 itens com descrição curta de 1 linha)
5. POR QUE NOS ESCOLHER (3 pilares, cada um com headline + 2 linhas)
6. PROVA SOCIAL (1 frase de cliente fictício mas verossímil + 2 marcadores de "experiência")
7. CHAMADA FINAL (CTA + microcopy de contato)
8. META TAGS SEO (title 60 chars, description 155 chars)

Regras:
- Português brasileiro de altíssimo padrão, autoridade jurídica.
- Sem clichê barato. Tom calibrado ao público.
- Use marcadores e seções claras com títulos.
- Não invente nomes de juízes, processos ou clientes reais.`

    const prompt = `Gere o site:

Nome do escritório: ${firmName}
Áreas de atuação: ${areas || "Não informado"}
Tom desejado: ${tone || "Sóbrio e premium"}
Público-alvo: ${audience || "Empresas médias e grandes"}
Diferencial / posicionamento: ${edge || "Não informado"}

Produza a copy completa, pronta para a equipe de implementação.`

    const { stream, usedModel } = await streamLegalText({
      system,
      prompt,
      mode: "writer",
      temperature: 0.7,
      maxOutputTokens: 3000,
    })

    return legalTextResponse(stream, usedModel)
  } catch (err) {
    console.log("[v0] architect route fatal:", err)
    const message =
      err instanceof Error ? err.message : "Erro inesperado no Architect."
    return Response.json({ error: message }, { status: 503 })
  }
}
