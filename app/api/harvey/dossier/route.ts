/**
 * Harvey — Dashboard de Combate (dossiê executivo).
 *
 *  Recebe os findings consolidados da pesquisa profunda
 *  (`HarveyResearchResult.findings`) e chama a IA para sintetizar a
 *  inteligência tática descrita no briefing:
 *
 *    1. Status do Juiz (resumo executivo, viés doutrinário, ritmo)
 *    2. DNA Decisório (jurisprudência preferida, autores, gatilhos)
 *    3. Termômetro de Rigor (taxa de reforma, alinhamento)
 *    4. Manias Processuais (exigências, postura, estilo)
 *    5. Conexões Acadêmicas
 *    6. Recomendação para o Ross
 *    7. Probabilidade de Êxito
 *
 *  Diferente de um chat livre, o output tem estrutura RIGOROSA com
 *  marcadores literais — para que a UI (combat-dashboard.tsx) possa
 *  fatiar em cards.
 */

import { streamLegalText, legalTextResponse } from "@/lib/ai/openrouter"
import { digestForPrompt } from "@/lib/harvey/research"
import { HARVEY_DIMENSIONS, type HarveyResearchResult } from "@/lib/harvey/types"
import { instrumentTextStream } from "@/lib/activity/instrument-stream"
import { createClient } from "@/lib/supabase/server"

export const maxDuration = 90

interface DossierBody {
  judge?: string
  court?: string | null
  matter?: string | null
  findings?: HarveyResearchResult["findings"]
  available?: boolean
}

export async function POST(req: Request) {
  // Captura user.id antes do streaming.
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const userId = user?.id ?? null

  let body: DossierBody = {}
  try {
    body = (await req.json()) as DossierBody
  } catch {
    /* fall through */
  }

  const judge = (body.judge || "").trim()
  if (!judge) {
    return Response.json(
      { error: "Informe o magistrado para gerar o dashboard." },
      { status: 400 },
    )
  }

  const court = body.court?.toString().trim() || null
  const matter = body.matter?.toString().trim() || null
  const available = body.available !== false
  const findings =
    body.findings ||
    (HARVEY_DIMENSIONS.reduce(
      (acc, d) => ({ ...acc, [d.id]: [] }),
      {},
    ) as HarveyResearchResult["findings"])

  const evidence = digestForPrompt(findings)
  const totalHits = Object.values(findings).reduce(
    (acc, arr) => acc + arr.length,
    0,
  )

  const system = `Você é HARVEY — analista jurimétrico de elite da Specter.

QUEM VOCÊ É
Você produz o "Dashboard de Combate" — um briefing tático que o advogado lê momentos antes de protocolar a peça. Sua matéria-prima são EVIDÊNCIAS coletadas por raspagem dirigida em fontes jurídicas confiáveis (Lattes, ConJur, Migalhas, JOTA, JusBrasil, Escavador, Google Scholar, repositórios oficiais .jus.br do CNJ, STJ, STF e tribunais estaduais).

REGRAS DE INTEGRIDADE
- Você SÓ pode afirmar fatos sustentados pela seção [EVIDÊNCIAS] quando se tratar de dado específico do magistrado (taxa de reforma, autores citados, manias processuais).
- Para inferências que extrapolam evidências literais, use linguagem condicional: "tendência aparente", "indícios sugerem", "perfil compatível com".
- NUNCA invente número de processo, súmula, REsp, RE ou doutrinador.
- Quando a evidência for ESCASSA ou INEXISTENTE, diga isso explicitamente: "Sem evidência pública robusta — recomenda-se consulta direta a colegas que despacharam com o magistrado". Não preencha com lugar-comum.
- Se o magistrado for figura genérica (ex.: nome muito comum sem desambiguação), advirta no Status.

FORMATO DE SAÍDA OBRIGATÓRIO
Use EXATAMENTE estes 7 marcadores, nesta ordem, sem mais nada antes ou depois:

═══ STATUS ═══
[Resumo executivo de 2 a 4 frases. Ex.: "Magistrado de perfil técnico-formalista, alta aderência a súmulas do STJ, tempo médio de prateleira de 45 dias. Reforma do TJ-SP em 18% das sentenças cíveis. Demonstra preferência por argumentação codificada e rejeita teses essencialmente principiológicas."]

═══ DNA ═══
- Viés doutrinário: [Garantista / Legalista / Pragmático / Misto] — justificativa em 1 frase.
- Doutrina de estimação: [até 5 autores que ele cita com mais frequência, ou "evidência insuficiente"]
- Jurisprudência-escudo: [súmulas e precedentes que ele usa repetidamente, com referência clara]
- Gatilhos de convencimento: [palavras-chave, expressões latinas ou técnicas que aparecem em decisões favoráveis dele]

═══ RITMO ═══
- Tempo médio de prateleira: [se houver evidência, número em dias; senão "evidência insuficiente"]
- Taxa de produtividade: [se houver]
- Horário típico de movimentação: [se houver]

═══ RIGOR ═══
- Índice de reforma estimado: [percentual ou faixa, com a fonte; senão "evidência insuficiente"]
- Alinhamento com instâncias superiores: [Desembargadores que mantêm vs. derrubam, se houver]
- Principais motivos de reforma: [erro de procedimento / valoração de prova / divergência de mérito]

═══ MANIAS ═══
- Exigências extralegais: [padrões de indeferimento que costumam aparecer]
- Postura em audiência: [conciliador / rigoroso / interrompe testemunhas / etc., se houver]
- Estilo de peça preferido: [curtas e diretas / densas e acadêmicas / com índice / etc.]

═══ ACADÊMICO ═══
- Produção intelectual: [livros, artigos, teses identificados nas evidências, ou "sem produção pública identificada"]
- Temas de especialidade: [áreas em que demonstra domínio técnico mais profundo]

═══ RECOMENDAÇÃO ═══
- Para o Ross: [recomendação operacional em 3 a 5 bullets — tom, doutrina a citar, doutrina a evitar, súmulas a invocar, manias a respeitar]
- Probabilidade de êxito: [Alta / Moderada / Baixa] — com 1 frase de justificativa baseada nas evidências e na compatibilidade entre a tese e o perfil do julgador.
- Alertas táticos: [pegadinhas conhecidas, exigências informais, riscos a observar antes do protocolo]

REGRAS FINAIS
- Nunca renomeie os marcadores ═══ STATUS ═══ etc.
- Nunca pule um marcador (mesmo que com "evidência insuficiente").
- Nunca exiba pensamento em primeira pessoa, raciocínio interno, tags <think>.
- Nunca cite a estrutura "[EVIDÊNCIAS]" no output — ela é apenas seu insumo.
- Português jurídico de alto nível, sem floreios. Tom: analista da inteligência militar.`

  const dataMode = available
    ? `Mineração jurídica ATIVA. ${totalHits} evidência(s) coletada(s) em fontes públicas confiáveis.`
    : "Mineração jurídica DESATIVADA (chaves do Google CSE não configuradas). Trabalhe APENAS com conhecimento profissional sobre o magistrado, e marque dimensões como 'evidência insuficiente' quando aplicável."

  const prompt = `Construa o Dashboard de Combate sobre o magistrado abaixo.

[METADADOS]
Magistrado(a): ${judge}
Tribunal / Vara / Turma: ${court || "Não informado"}
Matéria do caso: ${matter || "Não informado"}

[STATUS DA RASPAGEM]
${dataMode}

[EVIDÊNCIAS COLETADAS]
${evidence || "Nenhuma evidência pública robusta foi capturada nesta varredura."}

[INSTRUÇÕES FINAIS]
- Produza APENAS as 7 seções com os marcadores literais ═══ … ═══.
- Cite súmulas e doutrina apenas quando sustentadas pelas evidências OU pelo seu conhecimento profissional sólido sobre o magistrado.
- Use "evidência insuficiente" sem culpa quando for o caso.
- Não exiba raciocínio interno.`

  try {
    const { stream, usedModel } = await streamLegalText({
      system,
      prompt,
      mode: "reasoner",
      temperature: 0.4,
      maxOutputTokens: 4500,
    })
    const instrumented = instrumentTextStream(stream, {
      activity: {
        userId,
        module: "harvey",
        kind: "judge_profiled",
        title: judge,
        detail: `Dashboard de combate · ${court || matter || "perfil jurimétrico"}`,
        meta: { judge, court, matter, hits: totalHits, usedModel },
      },
      minOutputChars: 400,
    })
    return legalTextResponse(instrumented, usedModel)
  } catch (err) {
    console.log("[v0] harvey dossier fatal:", err)
    const message =
      err instanceof Error ? err.message : "Erro inesperado no dashboard."
    return Response.json({ error: message }, { status: 503 })
  }
}
