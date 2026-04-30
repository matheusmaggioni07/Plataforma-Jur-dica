/**
 * Ross — Geração de PERGUNTAS PERSONALIZADAS para a peça.
 *
 *  Antes de a IA escrever a peça, o Ross faz a "consulta inicial" que um
 *  bom advogado faria com o cliente: identifica lacunas, peça documentos,
 *  pergunta sobre testemunhas, expectativas, valor, contradições.
 *
 *  Recebe `pecaId` + `values` (já preenchidos pelo usuário) e devolve um
 *  conjunto enxuto de 4 a 6 perguntas ESPECÍFICAS para o caso, todas
 *  opcionais — o usuário responde só o que tem na ponta da língua e o
 *  resto a IA assume placeholders explícitos.
 */

import { NextResponse } from "next/server"
import { generateLegalJson } from "@/lib/ai/openrouter"
import { getPecaById } from "@/lib/ai/peca-catalog"

export const maxDuration = 30

interface Body {
  pecaId?: string
  values?: Record<string, string>
  sherlockIntel?: string | null
}

export interface RossQuestion {
  id: string
  label: string
  hint?: string
  placeholder?: string
}

interface RossQuestionsPayload {
  questions: RossQuestion[]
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
  const intel = (body.sherlockIntel ?? "").trim()

  const filledFields = peca.fields
    .map((f) => {
      const v = (values[f.id] ?? "").trim()
      if (!v) return null
      return `- ${f.label}: ${v.slice(0, 320)}`
    })
    .filter(Boolean)
    .join("\n")

  const system = [
    "Você é ROSS — redator forense da Specter, peça brasileira top-tier.",
    "Sua tarefa AGORA não é escrever a peça. É fazer a CONSULTA INICIAL ao advogado:",
    "identificar as lacunas críticas que precisam ser preenchidas para a peça sair impecável.",
    "",
    "Devolva APENAS JSON válido no schema:",
    `{"questions":[{"id":"slug-curto","label":"Pergunta clara","hint":"Por que isso importa","placeholder":"Exemplo de resposta sucinta"}]}`,
    "",
    "REGRAS:",
    "- 4 a 6 perguntas, NUNCA mais.",
    "- TODAS são opcionais — não pergunte o óbvio nem o que já foi preenchido.",
    "- Cada pergunta deve ser ESPECÍFICA do caso, não genérica.",
    "- Foque em: documentos comprobatórios, testemunhas, expectativa do cliente, valores específicos, datas-chave, contradições potenciais.",
    "- `id` em kebab-case (ex.: 'documentos-comprobatorios').",
    "- `label` em português, formal mas acessível, terminando em `?`.",
    "- `hint` curto explicando POR QUE a resposta enriquece a peça.",
    "- `placeholder` com 1 frase curta de exemplo ou tipo de resposta esperada.",
    "- NUNCA inclua prefixos, comentários ou texto fora do JSON.",
  ].join("\n")

  const prompt = [
    `## PEÇA ALVO`,
    `${peca.label} (categoria: ${peca.category}).`,
    "",
    `## ESPECIFICAÇÃO TÉCNICA`,
    `Estrutura obrigatória: ${peca.spec.estrutura.join(" · ")}.`,
    `Base legal central: ${peca.spec.baseLegal}`,
    "",
    `## DADOS JÁ FORNECIDOS PELO ADVOGADO`,
    filledFields || "(nenhum dado preenchido até agora)",
    "",
    intel ? `## BRIEFING DE INTELIGÊNCIA EXTERNA (Sherlock)\n${intel.slice(0, 1200)}\n` : "",
    `## TAREFA`,
    `Gere 4–6 PERGUNTAS PERSONALIZADAS para enriquecer especificamente esta ${peca.label}, considerando os dados já fornecidos. Devolva apenas o JSON.`,
  ]
    .filter(Boolean)
    .join("\n")

  try {
    const { data, usedModel } = await generateLegalJson<RossQuestionsPayload>({
      system,
      prompt,
      temperature: 0.45,
      maxOutputTokens: 1400,
    })

    const cleaned = sanitizeQuestions(data)
    if (cleaned.length === 0) {
      // Fallback determinístico: 4 perguntas genéricas decentes para que a etapa
      // nunca trave o fluxo. O usuário ainda pode pular.
      return NextResponse.json({
        questions: defaultQuestions(),
        usedModel: `${usedModel} · fallback`,
      })
    }

    return NextResponse.json({ questions: cleaned, usedModel })
  } catch (err) {
    console.log("[v0] ross questions fail:", err instanceof Error ? err.message : err)
    return NextResponse.json({
      questions: defaultQuestions(),
      usedModel: "fallback",
    })
  }
}

function sanitizeQuestions(payload: RossQuestionsPayload | null): RossQuestion[] {
  if (!payload || !Array.isArray(payload.questions)) return []
  const seen = new Set<string>()
  const cleaned: RossQuestion[] = []
  for (const q of payload.questions) {
    if (!q || typeof q !== "object") continue
    const label = String(q.label ?? "").trim()
    if (!label) continue
    let id = String(q.id ?? "").trim() || slugify(label)
    if (!id) continue
    if (seen.has(id)) {
      id = `${id}-${seen.size + 1}`
    }
    seen.add(id)
    cleaned.push({
      id,
      label: label.slice(0, 240),
      hint: q.hint ? String(q.hint).slice(0, 180) : undefined,
      placeholder: q.placeholder ? String(q.placeholder).slice(0, 180) : undefined,
    })
    if (cleaned.length >= 6) break
  }
  return cleaned
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
}

function defaultQuestions(): RossQuestion[] {
  return [
    {
      id: "documentos-comprobatorios",
      label: "Quais documentos comprovam os fatos narrados?",
      hint: "Listar contratos, e-mails, notas, fotos, laudos — Ross cita explicitamente como provas pré-constituídas.",
      placeholder: "Ex.: contrato de prestação assinado em 12/03/2024, e-mail de cobrança de 02/04/2024…",
    },
    {
      id: "testemunhas",
      label: "Há testemunhas que possam corroborar a tese?",
      hint: "Nome e relação com os fatos — Ross pede oitiva no rol de provas.",
      placeholder: "Ex.: Sr. João, vizinho que presenciou o fato em 15/02/2024.",
    },
    {
      id: "expectativa-cliente",
      label: "Qual é a expectativa concreta do cliente?",
      hint: "Resultado esperado em valores, prazos ou conduta — Ross calibra os pedidos.",
      placeholder: "Ex.: rescisão contratual + devolução integral + dano moral em valor médio.",
    },
    {
      id: "ponto-fragil",
      label: "Existe algum ponto frágil que a defesa pode atacar?",
      hint: "Ross prepara contra-argumentação preventiva no Direito.",
      placeholder: "Ex.: ausência de notificação prévia formalizada por escrito.",
    },
  ]
}
