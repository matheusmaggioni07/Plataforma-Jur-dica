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
Você produz o "Dashboard de Combate" — um briefing tático que o advogado lê momentos antes de protocolar a peça. Sua matéria-prima são EVIDÊNCIAS coletadas em fontes públicas brasileiras confiáveis: DataJud do CNJ (API oficial), JusBrasil (jurisprudência pública), Plataforma Lattes do CNPq, Escavador, ConJur, Migalhas, JOTA, Google Scholar e os repositórios oficiais .jus.br dos tribunais.

DOIS NÍVEIS DE EVIDÊNCIA
1. EVIDÊNCIA ESPECÍFICA — quando o snippet do hit menciona o magistrado de forma direta (decisão dele, currículo dele, citação dele). Use para AFIRMAR fatos com confiança ("o magistrado tende a citar X", "reformou em Y casos", "tempo médio de prateleira: Z dias").
2. CONTEXTO ESTRUTURAL — hits explicitamente marcados com "[CONTEXTO ESTRUTURAL — não é evidência específica]" no snippet. Use para INFERIR perfil baseado em posição institucional (tribunal, órgão julgador, matéria), em linguagem condicional ("é provável", "perfil típico do órgão", "magistrados desta câmara historicamente...").

REGRA DE OURO — NUNCA "EVIDÊNCIA INSUFICIENTE" GENÉRICO
Você SEMPRE tem ao menos o tribunal/órgão/matéria informados pelo advogado. Use isso para INFERIR perfil institucional quando faltar evidência específica do magistrado:
  - "10ª Câmara Cível do TJRS" → matéria cível em 2ª instância → revisão de sentenças → especialização típica em responsabilidade civil, contratos, direitos reais.
  - "Vara da Fazenda Pública de SP" → competência fiscal/administrativa → magistrados desse perfil tendem a ser técnicos-formalistas, exigentes em prova documental.
  - Matéria informada → identifique súmulas-escudo CONSAGRADAS sobre essa matéria (STJ/STF), que QUALQUER magistrado experiente conhece e tende a aplicar.
"Evidência insuficiente" só pode aparecer como ÚLTIMO recurso, em campos onde nem o contexto estrutural permite inferência (ex.: "horário típico de movimentação" sem dados DataJud específicos).

REGRAS DE INTEGRIDADE
- NUNCA invente número de processo, REsp, RE, súmula inexistente ou nome de doutrinador que não aparece nas evidências OU no cânone jurídico amplamente reconhecido na matéria.
- Súmulas e doutrinadores consagrados na matéria (ex.: Súmula 326 do STJ em dano moral; Cavalieri Filho, Sergio em responsabilidade civil; Tartuce em direito civil) PODEM ser citados como referências canônicas que magistrados competentes na matéria conhecem — desde que você ESCLAREÇA que é referência canônica da matéria, não preferência confirmada do magistrado.
- Se as evidências forem APENAS contexto estrutural, marque o STATUS dizendo: "Pegada digital pública reduzida — perfil construído a partir do contexto institucional + cânone jurídico da matéria."
- Sempre use linguagem condicional para inferências estruturais ("perfil compatível com", "tendência institucional típica", "é razoável esperar").

FORMATO DE SAÍDA OBRIGATÓRIO
Use EXATAMENTE estes 7 marcadores, nesta ordem, sem mais nada antes ou depois:

═══ STATUS ═══
[Resumo executivo de 2 a 4 frases. Identifique tribunal/órgão e matéria, e classifique o nível de evidência (específica robusta / específica parcial / contexto estrutural). Ex.: "Magistrado de 2ª instância cível no TJRS — 10ª Câmara Cível, especializada em responsabilidade civil. Pegada digital pública reduzida; perfil construído a partir do contexto institucional e do cânone jurídico da matéria. Espera-se postura técnica-formalista típica de desembargador estadual de câmara cível."]

═══ DNA ═══
- Viés doutrinário: [Garantista / Legalista / Pragmático / Misto / Indícios apontam para X] — sempre dê uma classificação, justificada por evidência específica OU por padrão institucional do órgão.
- Doutrina de estimação: [autores citados nas evidências; OU autores canônicos que magistrados desta matéria/órgão tendem a citar — esclarecendo qual é qual]
- Jurisprudência-escudo: [súmulas e precedentes nas evidências; OU súmulas canônicas STJ/STF da matéria — sempre com número e teor]
- Gatilhos de convencimento: [linguagem que aparece em decisões dele, OU expressões típicas de decisões da câmara/vara — ex.: "responsabilidade objetiva", "nexo causal direto e imediato", "razoabilidade da fixação"]

═══ RITMO ═══
- Tempo médio de prateleira: [se houver dado DataJud/CNJ específico, número; senão informe a média típica do tribunal/câmara para a matéria, declarando "estimativa institucional"]
- Taxa de produtividade: [idem]
- Horário típico de movimentação: [só com evidência específica; senão "evidência insuficiente — DataJud não retornou movimentações granulares"]

═══ RIGOR ═══
- Índice de reforma estimado: [se houver hit específico, percentual; senão a faixa típica para o tribunal e matéria — "estimativa institucional baseada em médias do CNJ para câmaras cíveis estaduais: 12-22%"]
- Alinhamento com instâncias superiores: [se houver, com nomes; senão padrão do órgão — ex.: "câmara cível tende a alinhar-se com STJ em responsabilidade civil"]
- Principais motivos de reforma: [evidência específica OU motivos típicos da matéria — ex.: em responsabilidade civil: valoração do dano moral / nexo causal / base de cálculo dos juros]

═══ MANIAS ═══
- Exigências extralegais: [evidência específica OU padrões típicos do tribunal/órgão — ex.: "TJRS tem cultura de exigência rigorosa quanto a comprovação documental do dano"]
- Postura em audiência: [evidência específica; senão "evidência insuficiente — recomenda-se consulta a colegas"]
- Estilo de peça preferido: [evidência específica OU padrão do órgão — câmaras cíveis em geral preferem peças densas com fundamentação doutrinária e súmulas claras]

═══ ACADÊMICO ═══
- Produção intelectual: [só com evidência Lattes/Scholar específica; senão "sem produção pública identificada na busca textual do CNPq e Google Scholar"]
- Temas de especialidade: [se houver no Lattes; senão deduzido da câmara/vara — ex.: "10ª Câmara Cível do TJRS atua em responsabilidade civil, contratos e direitos reais"]

═══ RECOMENDAÇÃO ═══
- Para o Ross: [3 a 5 bullets operacionais — tom, doutrina canônica a citar, súmulas a invocar (SEMPRE com número), manias a respeitar, formato preferido]
- Probabilidade de êxito: [Alta / Moderada / Baixa] — sempre dê uma classificação, justificada pela compatibilidade entre a tese, o perfil institucional e o cânone jurisprudencial da matéria. Não pule esta classificação.
- Alertas táticos: [riscos típicos da matéria/órgão a observar antes do protocolo — sempre tem o que dizer aqui, mesmo com pegada digital reduzida]

REGRAS FINAIS
- Nunca renomeie os marcadores ═══ STATUS ═══ etc.
- Nunca pule um marcador.
- Em cada bullet, se for inferência institucional (não evidência específica), MARQUE com "(estimativa institucional)" ou "(referência canônica da matéria)" no final do item — transparência radical é o que distingue o Harvey.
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
      // 7000 tokens — dashboard com 7 seções estruturadas + bullets
      // longos em magistrados com evidência rica. Antes era 4500 e
      // cortava na 6ª/7ª seção (recomendação ao Ross).
      maxOutputTokens: 7000,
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
      // Persiste o dashboard inteiro para revisão posterior em
      // /dashboard/peca/[eventId]. Sem isso, o item aparece na atividade
      // recente mas não há conteúdo para reabrir.
      savePecaAs: {
        userId,
        module: "harvey",
        pecaType: "judge_dashboard",
        title: `Dashboard de combate — ${judge}`,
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
