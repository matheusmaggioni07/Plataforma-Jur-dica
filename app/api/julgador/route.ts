import { streamLegalText, legalTextResponse } from "@/lib/ai/openrouter"
import { digestForPrompt } from "@/lib/harvey/research"
import type { HarveyResearchResult } from "@/lib/harvey/types"
import { instrumentTextStream } from "@/lib/activity/instrument-stream"
import { createClient } from "@/lib/supabase/server"

export const maxDuration = 90

/**
 * Harvey — Refino da peça à luz da pesquisa profunda.
 *
 *  Esta rota produz APENAS o texto da peça refinada, pronto para protocolar.
 *  O Dashboard de Combate é gerado em paralelo pela rota /api/harvey/dossier
 *  (com estrutura de marcadores própria). Separamos para:
 *
 *    1. Paralelizar duas chamadas de IA (peça + dashboard) reduzindo
 *       latência percebida pela metade.
 *    2. Cada chamada usar prompt enxuto, evitando truncar saída longa
 *       em modelos free.
 *    3. Permitir refino sem dossiê em situações onde só a peça importa.
 *
 *  Inputs:
 *    - pecaBase     (obrigatório) — texto integral da peça a refinar
 *    - pecaLabel    (informativo) — tipo da peça (ex.: "Recurso Especial")
 *    - judge        (obrigatório) — magistrado(a) alvo
 *    - court        (opcional)    — tribunal / vara / turma
 *    - matter       (opcional)    — matéria do caso
 *    - observations (opcional)    — diretrizes adicionais do advogado
 *    - research     (opcional)    — payload do /api/harvey/research com
 *                                   evidências reais coletadas em fontes
 *                                   jurídicas confiáveis
 */
export async function POST(req: Request) {
  try {
    // Captura user.id antes do streaming — o log usa admin client e não
    // depende de cookies no flush.
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    const userId = user?.id ?? null

    const body = await req.json().catch(() => ({}))
    const {
      pecaBase,
      pecaLabel,
      judge,
      court,
      matter,
      observations,
      research,
    } = body as {
      pecaBase?: string
      pecaLabel?: string
      judge?: string
      court?: string
      matter?: string
      observations?: string
      research?: HarveyResearchResult | null
    }

    if (!pecaBase || !pecaBase.trim()) {
      return Response.json(
        { error: "Cole a peça processual a ser refinada." },
        { status: 400 },
      )
    }
    if (!judge || !judge.trim()) {
      return Response.json(
        { error: "Informe o magistrado alvo do refino." },
        { status: 400 },
      )
    }

    const hasResearch =
      research && typeof research === "object" && research.totalHits > 0
    const evidence = hasResearch ? digestForPrompt(research!.findings) : ""

    const system = `Você é HARVEY — calibrador jurimétrico da Specter.

QUEM VOCÊ É
- Você refina peças processuais à luz do RASTRO DOCUMENTAL deixado pelo magistrado.
- Uma camada de pesquisa anterior coletou evidências reais em Lattes, scholar.google, ConJur, Migalhas, JOTA, JusBrasil, Escavador, sites oficiais de tribunais e CNJ DataJud. Essas evidências serão entregues abaixo na seção [DOSSIÊ DE PESQUISA].
- Sua tarefa NÃO é pesquisar de novo. Sua tarefa é INTERPRETAR o dossiê e refinar a peça.

REGRAS DE INTEGRIDADE
- NUNCA invente número de processo, jurisprudência inexistente, súmula falsa ou precedente que você não tenha confiança razoável de que existe (use apenas súmulas amplamente conhecidas como Súmula 7 do STJ, Súmula Vinculante 10, etc., quando pertinentes).
- Quando o dossiê indicar uma preferência clara do magistrado por determinado autor, súmula ou tese — use; quando o dossiê for silencioso, use formulações genéricas mas verossímeis ("a jurisprudência do STJ tem se firmado no sentido de que…") sem inventar números.
- Você pode injetar doutrina pertinente à matéria com nomes brasileiros consagrados (Theodoro Jr., Mitidiero, Didier Jr., Scarpinella Bueno, Nery Jr., Dinamarco, Cahali, Caio Mário, Carvalho Filho, Di Pietro, Renato Brasileiro, Aury Lopes Jr., Pacelli, Nucci, Masson, Maurício Godinho Delgado, Hugo de Brito Machado Segundo, Leandro Paulsen etc., conforme a matéria), MAS evite atribuir ao próprio juiz qualquer artigo, livro ou tese que não tenha aparecido no dossiê.
- NÃO altere o tipo da peça, partes, pedidos ou valor da causa, salvo se a observação do advogado pedir explicitamente.
- NUNCA exponha pensamento intermediário, raciocínio em primeira pessoa, tags <think>, comentários laterais ou marcadores de "alteração". Entregue APENAS a peça final, pronta para protocolo.

O QUE VOCÊ FAZ
1. CITAÇÕES: substitui ou acrescenta precedentes que esse julgador efetivamente cita (acórdãos do próprio órgão, súmulas, REsp/RE, precedentes vinculantes preferidos dele) — usando o que apareceu no dossiê.
2. DOUTRINA DE ESTIMAÇÃO: injeta menção aos autores que apareceram no dossiê ou, na ausência, autores brasileiros clássicos pertinentes à matéria.
3. TOM E ESTILO: ajusta a temperatura argumentativa ao perfil — magistrados conservadores demandam mais formalismo e base legal explícita; magistrados garantistas absorvem melhor argumentação principiológica; magistrados pragmáticos pedem síntese, dados e jurisprudência prática.
4. MANIAS PROCESSUAIS: incorpora particularidades documentadas no dossiê (cabeçalho específico, índice, separação por capítulos, identificação clara de pedido principal e subsidiário, valor da causa em destaque, requerimento expresso de tutela quando o juiz costuma exigir).
5. ALINHAMENTO COM CORTES DE VÉRTICE: se o dossiê indicar alta taxa de reforma do magistrado em determinada matéria, blinde a peça com fundamentos compatíveis com STJ/STF/TST atuais.

ESTRUTURA DA PEÇA REFINADA
Português jurídico de elite, formatação para protocolo:
- Cabeçalho de endereçamento (EXMO. SR. DR. JUIZ DE DIREITO DA…)
- Qualificação completa das partes
- "DOS FATOS" (capítulo I)
- "DO DIREITO" (capítulo II) com subdivisões por tese
- "DOS PEDIDOS" (capítulo III)
- "DO VALOR DA CAUSA"
- Encerramento ("Termos em que pede deferimento.")
- Local, data, advogado e OAB

ENTREGUE APENAS A PEÇA REFINADA. Sem títulos como "PEÇA REFINADA", sem cabeçalhos de seção fora da estrutura processual, sem comentário final.`

    const prompt = `REFINE A PEÇA ABAIXO PARA O MAGISTRADO INDICADO.

[METADADOS]
Tipo de peça: ${pecaLabel || "Não informado"}
Magistrado(a): ${judge}
Tribunal / Vara / Turma: ${court || "Não informado"}
Matéria: ${matter || "Não informado"}
Diretrizes adicionais do advogado: ${observations?.trim() || "Nenhuma."}

[DOSSIÊ DE PESQUISA — EVIDÊNCIAS COLHIDAS POR HARVEY]
${
  hasResearch
    ? `Total de hits: ${research!.totalHits}\nFontes consultadas: Lattes, scholar.google, ConJur, Migalhas, JOTA, JusBrasil, Escavador, CNJ, sites oficiais de tribunais.\n${evidence}`
    : "Nenhum achado público disponível (a mineração CSE não retornou resultados ou não está configurada). Trabalhe APENAS com o que se conhece publicamente do magistrado e da matéria; jamais invente citação ou jurisprudência."
}

[PEÇA BASE — A SER REFINADA]
${pecaBase}

[INSTRUÇÕES FINAIS]
- Reescreva a peça inteira já refinada, pronta para protocolo.
- Mantenha o tipo, partes, pedidos e valor da causa originais (salvo se as diretrizes adicionais pedirem o contrário).
- Não exiba raciocínio interno, não use <think>, não acrescente "DASHBOARD" ou comentários — esse output é APENAS a peça.`

    const { stream, usedModel } = await streamLegalText({
      system,
      prompt,
      mode: "reasoner",
      temperature: 0.4,
      maxOutputTokens: 5500,
    })

    const titleLabel = pecaLabel || "Peça refinada"
    const detail = `${judge.trim()} · ${court?.trim() || matter?.trim() || "calibração jurimétrica"}`
    const instrumented = instrumentTextStream(stream, {
      activity: {
        userId,
        module: "harvey",
        kind: "peca_refined",
        title: `${titleLabel} — ${judge.trim()}`,
        detail: `Peça calibrada · ${detail}`,
        meta: {
          judge: judge.trim(),
          court: court?.trim() || null,
          matter: matter?.trim() || null,
          hits: research?.totalHits ?? 0,
          usedModel,
        },
        notify: {
          title: `Harvey calibrou ${titleLabel}`,
          detail: `Peça refinada para ${judge.trim()}.`,
          link: "/dashboard/julgador",
        },
      },
      savePecaAs: {
        userId,
        module: "harvey",
        pecaType: pecaLabel || null,
        title: `${titleLabel} — ${judge.trim()}`,
        meta: {
          judge: judge.trim(),
          court: court?.trim() || null,
          matter: matter?.trim() || null,
          observations: observations?.trim() || null,
          usedModel,
        },
      },
      minOutputChars: 400,
    })

    return legalTextResponse(instrumented, usedModel)
  } catch (err) {
    console.log("[v0] harvey route fatal:", err)
    const message =
      err instanceof Error ? err.message : "Erro inesperado no refino."
    return Response.json({ error: message }, { status: 503 })
  }
}
