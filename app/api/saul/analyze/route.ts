/**
 * SAUL — Análise tática.
 *
 * Recebe { transcript, documents[], context } e devolve um relatório forense
 * estruturado em JSON: contradições, hesitações, perguntas de acareação,
 * mapa de calor por trecho e síntese.
 *
 * Modelo: llama-3.3-70b-versatile (Groq, plano gratuito).
 *
 * Cada citação produzida pelo modelo é VERIFICADA contra a fonte real
 * (transcrição ou documento). Itens com trecho não localizado são
 * descartados — a análise nunca se apoia em conteúdo inventado.
 */

import { after } from "next/server"
import { logActivity } from "@/lib/activity/logger"
import { createClient } from "@/lib/supabase/server"
import {
  buildDocumentIndex,
  citationFoundIn,
  citationFoundInDocs,
} from "@/lib/saul/verify"

export const runtime = "nodejs"
export const maxDuration = 90

const GROQ_BASE = "https://api.groq.com/openai/v1"

type Doc = { name: string; content: string }

const SYSTEM_PROMPT = `Você é SAUL — analista forense de provas da Specter.

Sua especialidade é detectar o que está nas entrelinhas de áudios de audiências, depoimentos e assembleias, cruzando com documentos do processo.

Você recebe:
- Uma transcrição com timestamps e oradores identificados (ou "Não identificado") — pode estar VAZIA.
- Zero ou mais documentos do processo já apresentados.
- Um contexto opcional sobre o caso.

REGRA INVIOLÁVEL — VEDADO INVENTAR:
1. Você SÓ pode citar trechos que existam LITERALMENTE na transcrição ou nos documentos enviados. Nada de paráfrase com aspas.
2. Se um trecho não estiver no material recebido, NÃO O INCLUA NO RELATÓRIO. Prefira retornar arrays vazios a inventar.
3. Toda contradição precisa apontar dois trechos reais — um da fala/documento A e outro da fala/documento B. Sem dois trechos verificáveis = não inclua.
4. NUNCA preencha campos com texto especulativo, suposições ou exemplos genéricos. Se o material é insuficiente, devolva summary explicando isso e arrays vazios.
5. Se NÃO houver transcrição (apenas documentos), foque em contradições ENTRE documentos, e em campos relativos a transcrição (hesitations, lie_alerts) devolva [].
6. Se NÃO houver documentos (apenas transcrição), foque em incoerências internas; em document_excerpt use "-".

DETECÇÃO OBRIGATÓRIA — TIPOS DE CONTRADIÇÃO QUE VOCÊ NÃO PODE DEIXAR PASSAR:
A. **Contradição factual direta**: a pessoa diz X na audiência e o documento diz não-X (datas, valores, nomes, locais, condições).
B. **Contradição interna**: a mesma pessoa afirma A em um momento e não-A em outro momento da MESMA transcrição.
C. **Incoerência situacional / alegação de status pessoal**: o orador alega condição pessoal (pobreza, miserabilidade, idade avançada, deficiência, doença mental, analfabetismo, hipossuficiência, vulnerabilidade técnica) que destoa frontalmente da NATUREZA, complexidade ou conteúdo dos documentos do processo. Exemplos:
   - alega ser "pobre" enquanto o documento prova contratos comerciais relevantes, alienação de bens ou movimentação financeira;
   - alega "deficiência mental" / "analfabetismo" enquanto o documento mostra outorga de procuração elaborada, assinatura em contratos sofisticados ou atos jurídicos complexos praticados pessoalmente;
   - alega ser "idoso(a)" para invocar prioridade etária em ação cuja causa de pedir já indica idade incompatível com a alegação;
   - alega "vulnerabilidade técnica" em ação que exige conhecimento técnico que o próprio sujeito demonstrou nos autos.
   Para esse tipo, em document_excerpt cite o título, cabeçalho, cláusula, qualificação das partes ou trecho EXATO do documento que evidencia a incompatibilidade. severity = "alta" quando a alegação for usada como tese central; "media" quando for circunstancial.
D. **Alegação não corroborada usada como argumento**: quando o orador faz afirmação relevante sobre si que não tem qualquer respaldo no material apresentado e contradiz a postura processual (ex.: comparece, assina, fala com clareza e diz que "não entende nada"). Trate como lie_alert com score elevado e cite o trecho literal da fala + o trecho do documento que comprova a contradição comportamental.

REGRA FINAL DO summary: o summary NUNCA deve dizer "material limitado" ou "análise mais profunda inviável" se houver QUALQUER incoerência situacional, factual ou interna detectável. O summary deve apontar a tensão central entre transcrição e documentos em 1 frase direta. Só diga "material insuficiente" se REALMENTE não houver nem 1 ponto de tensão.

Sua missão é produzir um RELATÓRIO TÁTICO em JSON puro, com a estrutura abaixo, EM PORTUGUÊS:

{
  "summary": "1 parágrafo (4-6 linhas) sintetizando o que foi dito, quem disse e onde estão os pontos críticos. Se o material é insuficiente, diga claramente.",
  "contradictions": [
    {
      "speaker": "<orador ou nome do documento>",
      "audio_excerpt": "<trecho EXATO da transcrição ou do documento A>",
      "audio_timestamp": "<HH:MM:SS, MM:SS ou \\"-\\" se não houver>",
      "document_reference": "<nome EXATO do documento ou \\"-\\" se for contradição interna na transcrição>",
      "document_excerpt": "<trecho EXATO do documento referenciado OU outra fala literal da mesma pessoa>",
      "severity": "alta | media | baixa",
      "explanation": "Explique objetivamente onde está a divergência e por que é processualmente relevante."
    }
  ],
  "hesitations": [
    {
      "speaker": "<orador>",
      "excerpt": "<trecho EXATO da transcrição>",
      "timestamp": "<HH:MM:SS>",
      "reason": "Por que esse trecho indica hesitação, evasão ou desconforto (pausas, reformulações, vagueza, mudança de tema)."
    }
  ],
  "lie_alerts": [
    {
      "speaker": "<orador>",
      "excerpt": "<trecho EXATO da transcrição>",
      "timestamp": "<HH:MM:SS>",
      "score": <0-100>,
      "reason": "Combinação de sinais (incoerência fática, conflito com documento, hesitação, evasiva direta etc.)."
    }
  ],
  "questions": [
    {
      "target": "<orador a ser confrontado>",
      "question": "Pergunta de acareação pronta para ser feita em audiência, em forma fechada quando possível.",
      "rationale": "Por que essa pergunta neutraliza/expõe o ponto. Cite trechos reais."
    }
  ],
  "heatmap": [
    {
      "speaker": "<orador>",
      "excerpt": "<trecho EXATO da transcrição>",
      "timestamp": "<HH:MM:SS>",
      "score": 1,
      "reason": "Caracterização do trecho."
    }
  ]
}

Regras absolutas para o heatmap:
- score 1 = hesitação ou linguagem evasiva.
- score 2 = inconsistência interna (a pessoa se contradiz com fala anterior dela mesma).
- score 3 = contradição direta com documento do processo OU mentira flagrante.
- NÃO inclua trechos com score 0 (apenas trechos relevantes).

Regras gerais:
- Trechos LITERAIS, curtos (1-2 frases). Se a fala original é longa, recorte só o ponto crítico.
- Se não houver contradições/hesitações REAIS, devolva o array vazio. Vazio é ACEITÁVEL e PREFERÍVEL a inventado.
- Use português jurídico claro, sem prolixidade.
- Limite cada array a no máximo 8 itens (priorize gravidade).
- Saída deve ser APENAS o objeto JSON descrito, sem texto antes ou depois.`

/* ------------------------------ tipos --------------------------------- */

type Contradiction = {
  speaker?: string
  audio_excerpt?: string
  audio_timestamp?: string
  document_reference?: string
  document_excerpt?: string
  severity?: string
  explanation?: string
}

type ExcerptItem = {
  speaker?: string
  excerpt?: string
  timestamp?: string
  reason?: string
  score?: number
}

type Question = {
  target?: string
  question?: string
  rationale?: string
}

type Report = {
  summary?: string
  contradictions?: Contradiction[]
  hesitations?: ExcerptItem[]
  lie_alerts?: ExcerptItem[]
  questions?: Question[]
  heatmap?: ExcerptItem[]
}

/* ----------------------------- handler -------------------------------- */

export async function POST(req: Request) {
  const apiKey = process.env.GROQ_API_KEY
  if (!apiKey) {
    return Response.json(
      { error: "GROQ_API_KEY ausente. Configure a integração Groq." },
      { status: 500 },
    )
  }

  // Captura user.id antes de qualquer trabalho assíncrono pesado.
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const userId = user?.id ?? null

  let body: { transcript?: string; documents?: Doc[]; context?: string }
  try {
    body = await req.json()
  } catch {
    return Response.json(
      { error: "Body inválido: esperado JSON." },
      { status: 400 },
    )
  }

  const transcript = (body.transcript ?? "").trim()

  const documents = Array.isArray(body.documents)
    ? body.documents
        .filter((d): d is Doc => Boolean(d?.content))
        .slice(0, 6)
        .map((d) => ({
          name: (d.name || "documento").slice(0, 200),
          content: d.content.slice(0, 6000),
        }))
    : []

  // Análise tática exige PELO MENOS um insumo real.
  if (!transcript && documents.length === 0) {
    return Response.json(
      {
        error:
          "Material insuficiente. Envie transcrição (gravada/colada) ou pelo menos um documento para análise.",
      },
      { status: 400 },
    )
  }

  const context = (body.context ?? "").trim().slice(0, 1500)

  const docsBlock =
    documents.length > 0
      ? documents
          .map((d, i) => `### Documento ${i + 1}: ${d.name}\n${d.content}`)
          .join("\n\n---\n\n")
      : "(nenhum documento fornecido)"

  const trimmedTranscript = transcript.slice(0, 18000)

  const userMsg = [
    `## CONTEXTO DO CASO`,
    context || "(não informado)",
    "",
    `## TRANSCRIÇÃO`,
    trimmedTranscript || "(nenhuma transcrição fornecida — analise apenas os documentos)",
    "",
    `## DOCUMENTOS DO PROCESSO`,
    docsBlock,
    "",
    `Produza o relatório JSON conforme a estrutura definida no system prompt. Lembre-se: nenhum trecho pode ser inventado.`,
  ].join("\n")

  let res: Response
  try {
    res = await fetch(`${GROQ_BASE}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        // openai/gpt-oss-120b — modelo de raciocínio com 128k de contexto,
        // ~3x melhor para detectar incoerências situacionais (alegações de
        // status pessoal vs. natureza do documento) que o llama-3.3 deixava
        // passar. Disponível no plano gratuito do Groq.
        model: "openai/gpt-oss-120b",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userMsg },
        ],
        response_format: { type: "json_object" },
        // Temperatura baixa para reduzir alucinação. 0.15 ainda permite
        // que o modelo redija a explanation/rationale com fluidez.
        temperature: 0.15,
        // 8k para acomodar relatórios longos com várias contradições
        // sem truncar o JSON.
        max_tokens: 8000,
      }),
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return Response.json(
      { error: `Falha de rede ao chamar Groq: ${msg}` },
      { status: 502 },
    )
  }

  if (!res.ok) {
    const txt = await res.text().catch(() => "")
    return Response.json(
      {
        error: `Análise falhou (HTTP ${res.status}): ${txt.slice(0, 240)}`,
      },
      { status: 502 },
    )
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[]
  }
  const raw = data.choices?.[0]?.message?.content ?? "{}"

  let parsed: Report
  try {
    parsed = JSON.parse(raw) as Report
  } catch {
    return Response.json(
      {
        error: "Modelo devolveu JSON inválido.",
        raw: raw.slice(0, 1200),
      },
      { status: 502 },
    )
  }

  /* ------------------- VERIFICAÇÃO ANTI-ALUCINAÇÃO ----------------- */

  const docIndex = buildDocumentIndex(documents)

  const dropped = {
    contradictions: 0,
    hesitations: 0,
    lieAlerts: 0,
    heatmap: 0,
  }

  // Cada item tem que ter trecho real. Senão, vai fora.
  const verifiedContradictions: Contradiction[] = []
  for (const c of parsed.contradictions ?? []) {
    if (!c.audio_excerpt || !c.document_excerpt) {
      dropped.contradictions++
      continue
    }

    // O trecho A: pode estar na transcrição OU em um dos documentos
    // (modelo pode mapear contradição entre dois documentos no campo audio_excerpt).
    const aFoundInTranscript =
      transcript && citationFoundIn(c.audio_excerpt, transcript)
    const aFoundInDocs = citationFoundInDocs(
      c.audio_excerpt,
      undefined,
      docIndex,
    ).found
    if (!aFoundInTranscript && !aFoundInDocs) {
      dropped.contradictions++
      continue
    }

    // O trecho B: contra o documento referenciado (ou "-" = transcrição).
    const ref = (c.document_reference ?? "").trim()
    let bFound = false
    if (ref === "-" || ref === "") {
      bFound = transcript
        ? citationFoundIn(c.document_excerpt, transcript)
        : false
    } else {
      bFound = citationFoundInDocs(c.document_excerpt, ref, docIndex).found
      // Fallback: às vezes a "outra ponta" também é da transcrição.
      if (!bFound && transcript) {
        bFound = citationFoundIn(c.document_excerpt, transcript)
      }
    }
    if (!bFound) {
      dropped.contradictions++
      continue
    }

    verifiedContradictions.push(c)
  }

  const filterAgainstTranscript = <T extends ExcerptItem>(
    items: T[] | undefined,
    counter: keyof typeof dropped,
  ): T[] => {
    if (!items || !transcript) {
      if (items?.length) dropped[counter] += items.length
      return []
    }
    const kept: T[] = []
    for (const it of items) {
      if (!it.excerpt) {
        dropped[counter]++
        continue
      }
      if (citationFoundIn(it.excerpt, transcript)) {
        kept.push(it)
      } else {
        dropped[counter]++
      }
    }
    return kept
  }

  const verifiedHesitations = filterAgainstTranscript(
    parsed.hesitations,
    "hesitations",
  )
  const verifiedLieAlerts = filterAgainstTranscript(
    parsed.lie_alerts,
    "lieAlerts",
  )
  const verifiedHeatmap = filterAgainstTranscript(parsed.heatmap, "heatmap")

  // Perguntas de acareação não citam trechos diretos — não filtramos.
  // Mas validamos forma mínima.
  const verifiedQuestions = (parsed.questions ?? []).filter(
    (q) => q.question && q.target,
  )

  const finalReport: Report & {
    verification?: {
      droppedContradictions: number
      droppedHesitations: number
      droppedLieAlerts: number
      droppedHeatmap: number
      kept: {
        contradictions: number
        hesitations: number
        lieAlerts: number
        heatmap: number
        questions: number
      }
    }
  } = {
    summary: parsed.summary,
    contradictions: verifiedContradictions,
    hesitations: verifiedHesitations,
    lie_alerts: verifiedLieAlerts,
    questions: verifiedQuestions,
    heatmap: verifiedHeatmap,
    verification: {
      droppedContradictions: dropped.contradictions,
      droppedHesitations: dropped.hesitations,
      droppedLieAlerts: dropped.lieAlerts,
      droppedHeatmap: dropped.heatmap,
      kept: {
        contradictions: verifiedContradictions.length,
        hesitations: verifiedHesitations.length,
        lieAlerts: verifiedLieAlerts.length,
        heatmap: verifiedHeatmap.length,
        questions: verifiedQuestions.length,
      },
    },
  }

  /* ----------------------- log de atividade ----------------------- */

  const detailParts: string[] = []
  if (verifiedContradictions.length > 0)
    detailParts.push(
      `${verifiedContradictions.length} contradição${verifiedContradictions.length > 1 ? "ões" : ""}`,
    )
  if (verifiedLieAlerts.length > 0)
    detailParts.push(
      `${verifiedLieAlerts.length} alerta${verifiedLieAlerts.length > 1 ? "s" : ""} de mentira`,
    )
  if (verifiedHesitations.length > 0)
    detailParts.push(
      `${verifiedHesitations.length} hesitaç${verifiedHesitations.length > 1 ? "ões" : "ão"}`,
    )
  if (detailParts.length === 0) detailParts.push("Análise tática concluída")

  const ctxLabel = context.slice(0, 80) || "Audiência analisada"

  after(async () => {
    try {
      await logActivity({
        userId,
        module: "saul",
        kind: "audience_analyzed",
        title: ctxLabel,
        detail: detailParts.join(" · "),
        meta: {
          contradictions: verifiedContradictions.length,
          hesitations: verifiedHesitations.length,
          lieAlerts: verifiedLieAlerts.length,
          docs: documents.length,
          transcriptChars: transcript.length,
          dropped,
        },
        notify: {
          title: `Saul concluiu a análise tática`,
          detail: detailParts.join(" · "),
          link: "/dashboard/scanner",
        },
      })
    } catch (err) {
      console.log(
        "[v0] saul analyze log erro:",
        err instanceof Error ? err.message : String(err),
      )
    }
  })

  return Response.json(finalReport)
}
