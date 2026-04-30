/**
 * Ross — Geração da ESTRUTURA EDITÁVEL da peça.
 *
 *  A IA recebe o tipo da peça, os dados preenchidos, as respostas das
 *  perguntas personalizadas e os tribunais selecionados — e devolve um
 *  outline JSON com tópicos numerados (1, 2, 3...), subtópicos (5.1, 5.2)
 *  e a ESTRATÉGIA argumentativa de cada um.
 *
 *  Esse outline é renderizado na UI como uma árvore editável onde o
 *  advogado pode reordenar, excluir, adicionar e atribuir jurisprudência
 *  por tópico antes de mandar gerar a peça final.
 */

import { NextResponse } from "next/server"
import { generateLegalJson } from "@/lib/ai/openrouter"
import { getPecaById } from "@/lib/ai/peca-catalog"

export const maxDuration = 60

export interface JurisHit {
  court?: string | null
  title: string
  snippet?: string
  link: string
  date?: string | null
}

export interface OutlineSubtopic {
  id: string
  number: string
  title: string
  strategy: string
  jurisprudence: JurisHit[]
}

export interface OutlineTopic {
  id: string
  number: string
  title: string
  strategy: string
  jurisprudence: JurisHit[]
  subtopics: OutlineSubtopic[]
}

interface Body {
  pecaId?: string
  values?: Record<string, string>
  questionAnswers?: Record<string, string>
  tribunals?: string[]
  sherlockIntel?: string | null
  extension?: "objetivo" | "extensivo"
  style?: string | null
}

interface OutlinePayload {
  topics: Array<{
    number?: string
    title?: string
    strategy?: string
    subtopics?: Array<{
      number?: string
      title?: string
      strategy?: string
    }>
  }>
}

export async function POST(req: Request) {
  let body: Body = {}
  try {
    body = (await req.json()) as Body
  } catch {
    /* fall through */
  }

  const peca = body.pecaId ? getPecaById(body.pecaId) : undefined
  if (!peca) {
    return NextResponse.json(
      { error: "Tipo de peça não reconhecido." },
      { status: 400 },
    )
  }

  const values = body.values ?? {}
  const answers = body.questionAnswers ?? {}
  const tribunals = body.tribunals ?? []
  const intel = (body.sherlockIntel ?? "").trim()
  const extension = body.extension === "extensivo" ? "extensivo" : "objetivo"

  const filledFields = peca.fields
    .map((f) => {
      const v = (values[f.id] ?? "").trim()
      if (!v) return null
      return `- ${f.label}: ${v.slice(0, 380)}`
    })
    .filter(Boolean)
    .join("\n")

  const filledAnswers = Object.entries(answers)
    .filter(([, v]) => (v ?? "").trim())
    .map(([k, v]) => `- ${k}: ${v.slice(0, 320)}`)
    .join("\n")

  const system = [
    "Você é ROSS — redator forense brasileiro top-tier da Specter.",
    "Sua tarefa AGORA é montar a ESTRUTURA editável da peça antes de redigir.",
    "Pense como um advogado sênior planejando o esqueleto argumentativo da peça.",
    "",
    "Devolva APENAS JSON válido no schema:",
    `{"topics":[{"number":"1","title":"ENDEREÇAMENTO E QUALIFICAÇÃO DAS PARTES","strategy":"Texto breve descrevendo o que esta seção fará — direção argumentativa, fundamentos, tom.","subtopics":[{"number":"5.1","title":"DA RESPONSABILIDADE CIVIL","strategy":"…"}]}]}`,
    "",
    "REGRAS:",
    "- Use a numeração TRADICIONAL forense brasileira: 1, 2, 3, 4, 5, 5.1, 5.2, 5.3, 6 …",
    "- Cada `title` deve ser uma seção JURÍDICA REAL (ENDEREÇAMENTO, FATOS, DIREITO, REQUERIMENTOS, PROVAS, VALOR DA CAUSA), em CAIXA-ALTA, sem emoji.",
    "- `strategy` é um parágrafo curto (2-4 frases) descrevendo a TÁTICA argumentativa daquela seção: o que será sustentado, com base em qual tese, com que peso. NÃO escreva a peça aqui — só a estratégia.",
    "- Subtópicos só onde fazem sentido (tipicamente em 'DO DIREITO').",
    "- NUNCA fabrique súmulas, números de REsp/RE ou doutrina específica em `strategy`. Pode mencionar genericamente 'jurisprudência consolidada' ou 'doutrina majoritária'.",
    "- A estrutura deve respeitar a SPEC TÉCNICA da peça fornecida.",
    "- NÃO inclua nada fora do JSON.",
  ].join("\n")

  const prompt = [
    `## PEÇA ALVO`,
    `${peca.label} (${peca.category}).`,
    `Formato: ${peca.spec.formato}.`,
    "",
    `## ESTRUTURA OBRIGATÓRIA DA PEÇA (use como esqueleto base)`,
    peca.spec.estrutura.map((s, i) => `${i + 1}. ${s}`).join("\n"),
    "",
    `## OBSERVAÇÕES TÉCNICAS`,
    peca.spec.observacoes,
    "",
    `## DADOS DO CASO`,
    filledFields || "(advogado não preencheu nenhum campo — gere outline genérica adequada à peça)",
    "",
    filledAnswers
      ? `## RESPOSTAS COMPLEMENTARES (perguntas personalizadas)\n${filledAnswers}\n`
      : "",
    intel
      ? `## INTELIGÊNCIA EXTERNA (Sherlock)\n${intel.slice(0, 1200)}\n`
      : "",
    tribunals.length > 0
      ? `## TRIBUNAIS PRIORITÁRIOS PARA JURISPRUDÊNCIA\n${tribunals.join(", ")}\n`
      : "",
    `## EXTENSÃO DA PEÇA`,
    extension === "extensivo"
      ? "Peça EXTENSIVA — outline com 6-8 tópicos principais, com 3-5 subtópicos no DO DIREITO. Profundidade doutrinária alta."
      : "Peça OBJETIVA — outline com 5-7 tópicos principais, com 2-3 subtópicos no DO DIREITO. Foco em fundamentos centrais.",
    "",
    `## TAREFA`,
    `Devolva o outline editável seguindo o schema. Numeração 1, 2, 3, 5.1, 5.2... estilo forense brasileiro.`,
  ]
    .filter(Boolean)
    .join("\n")

  try {
    const { data, usedModel } = await generateLegalJson<OutlinePayload>({
      system,
      prompt,
      temperature: 0.4,
      maxOutputTokens: 3500,
    })

    const topics = sanitizeOutline(data)
    if (topics.length === 0) {
      // Fallback: monta outline a partir da spec da peça (sem IA).
      return NextResponse.json({
        topics: outlineFromSpec(peca.spec.estrutura),
        usedModel: `${usedModel} · fallback-spec`,
      })
    }
    return NextResponse.json({ topics, usedModel })
  } catch (err) {
    console.log("[v0] ross outline fail:", err instanceof Error ? err.message : err)
    return NextResponse.json({
      topics: outlineFromSpec(peca.spec.estrutura),
      usedModel: "fallback-spec",
    })
  }
}

function sanitizeOutline(payload: OutlinePayload | null): OutlineTopic[] {
  if (!payload || !Array.isArray(payload.topics)) return []
  const out: OutlineTopic[] = []
  let counter = 0
  for (const t of payload.topics) {
    counter += 1
    const number = (t.number ?? "").toString().trim() || String(counter)
    const title = (t.title ?? "").toString().trim()
    if (!title) continue
    const strategy = (t.strategy ?? "").toString().trim()
    const subtopics: OutlineSubtopic[] = []
    if (Array.isArray(t.subtopics)) {
      let sub = 0
      for (const s of t.subtopics) {
        sub += 1
        const sNumber = (s.number ?? "").toString().trim() || `${number}.${sub}`
        const sTitle = (s.title ?? "").toString().trim()
        if (!sTitle) continue
        subtopics.push({
          id: `t_${number}_${sub}_${Math.random().toString(36).slice(2, 7)}`,
          number: sNumber,
          title: sTitle.toUpperCase().slice(0, 200),
          strategy: (s.strategy ?? "").toString().slice(0, 600),
          jurisprudence: [],
        })
      }
    }
    out.push({
      id: `t_${counter}_${Math.random().toString(36).slice(2, 7)}`,
      number,
      title: title.toUpperCase().slice(0, 200),
      strategy: strategy.slice(0, 700),
      jurisprudence: [],
      subtopics,
    })
    if (out.length >= 12) break
  }
  return out
}

function outlineFromSpec(estrutura: string[]): OutlineTopic[] {
  return estrutura.slice(0, 10).map((s, i) => ({
    id: `t_${i + 1}_seed`,
    number: String(i + 1),
    title: s
      .replace(/^[IVX]+\s*[—-]\s*/i, "")
      .replace(/^\d+\s*[—-]\s*/i, "")
      .toUpperCase()
      .slice(0, 200),
    strategy:
      "Estrutura inicial gerada a partir da especificação técnica oficial da peça. Edite o título e a estratégia para refletir os fatos concretos do caso.",
    jurisprudence: [],
    subtopics: [],
  }))
}
