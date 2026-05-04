/**
 * SAUL — Análise tática com suporte a transcrições e documentos LONGOS.
 *
 * Arquitetura robusta para plano FREE do Groq (12k TPM):
 *  1. Se input < 6500 tokens → chamada única com llama-3.3-70b-versatile
 *  2. Se input ≥ 6500 tokens → MAP-REDUCE:
 *      - Divide documentos em chunks de ~4500 tokens
 *      - Cada chunk é analisado COM A TRANSCRIÇÃO COMPLETA
 *      - Espera 6s entre chamadas (evita rate-limit)
 *      - Consolida findings (remove duplicatas, ordena por gravidade)
 *
 * Modelo: llama-3.3-70b-versatile (Groq, 12k TPM free tier).
 * Detecção rigorosa de contradições situacionais (pobreza vs. contrato,
 * deficiência vs. assinatura sofisticada, etc.). Verificação anti-alucinação
 * com índice de busca por documento.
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
const MODEL = "llama-3.3-70b-versatile" // 12k TPM free tier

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

/* ----------------------- estimativa de tokens ---------------------- */

function estimateTokens(text: string): number {
  // Aproximação: 1 token ≈ 4 caracteres para português/inglês.
  return Math.ceil(text.length / 4)
}

function chunkDocuments(
  docs: Doc[],
  maxTokensPerChunk: number,
): { name: string; content: string }[][] {
  const chunks: Doc[][] = []
  let currentChunk: Doc[] = []
  let currentTokens = 0

  for (const doc of docs) {
    const docTokens = estimateTokens(doc.content)
    if (currentTokens + docTokens > maxTokensPerChunk && currentChunk.length) {
      // Flush chunk atual
      chunks.push(currentChunk)
      currentChunk = []
      currentTokens = 0
    }
    // Se um doc sozinho excede o limite, truncamos — mas alertamos.
    if (docTokens > maxTokensPerChunk) {
      const truncated = doc.content.slice(0, maxTokensPerChunk * 4)
      currentChunk.push({ name: doc.name, content: truncated })
      console.log(
        `[v0] saul: documento "${doc.name}" truncado para ${maxTokensPerChunk} tokens.`,
      )
    } else {
      currentChunk.push(doc)
      currentTokens += docTokens
    }
  }
  if (currentChunk.length) chunks.push(currentChunk)
  return chunks
}

/* ---------------------- chamada ao modelo LLM ---------------------- */

async function analyzeChunk(
  apiKey: string,
  transcript: string,
  docs: Doc[],
  context: string,
): Promise<Report> {
  const docsBlock =
    docs.length > 0
      ? docs
          .map((d, i) => `### Documento ${i + 1}: ${d.name}\n${d.content}`)
          .join("\n\n---\n\n")
      : "(nenhum documento fornecido)"

  const userMsg = [
    `## CONTEXTO DO CASO`,
    context || "(não informado)",
    "",
    `## TRANSCRIÇÃO`,
    transcript || "(nenhuma transcrição fornecida — analise apenas os documentos)",
    "",
    `## DOCUMENTOS DO PROCESSO`,
    docsBlock,
    "",
    `Produza o relatório JSON conforme a estrutura definida no system prompt. Lembre-se: nenhum trecho pode ser inventado.`,
  ].join("\n")

  const res = await fetch(`${GROQ_BASE}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userMsg },
      ],
      response_format: { type: "json_object" },
      temperature: 0.15,
      max_tokens: 8000,
    }),
  })

  if (!res.ok) {
    const txt = await res.text().catch(() => "")
    throw new Error(
      `Groq API falhou (HTTP ${res.status}): ${txt.slice(0, 240)}`,
    )
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[]
  }
  const raw = data.choices?.[0]?.message?.content ?? "{}"
  return JSON.parse(raw) as Report
}

/* ---------------------- consolidação (merge) ----------------------- */

function levenshtein(a: string, b: string): number {
  const matrix: number[][] = []
  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i]
  }
  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j
  }
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1]
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1,
        )
      }
    }
  }
  return matrix[b.length][a.length]
}

function similarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length)
  if (maxLen === 0) return 1
  return 1 - levenshtein(a, b) / maxLen
}

function deduplicateContradictions(arr: Contradiction[]): Contradiction[] {
  const kept: Contradiction[] = []
  for (const c of arr) {
    const isDupe = kept.some(
      (k) =>
        k.audio_excerpt &&
        c.audio_excerpt &&
        similarity(k.audio_excerpt, c.audio_excerpt) > 0.85,
    )
    if (!isDupe) kept.push(c)
  }
  // Ordena por severity: alta > media > baixa
  const order = { alta: 1, media: 2, baixa: 3 }
  return kept.sort((a, b) => {
    const aSev = order[a.severity as keyof typeof order] ?? 999
    const bSev = order[b.severity as keyof typeof order] ?? 999
    return aSev - bSev
  })
}

function deduplicateExcerpts(arr: ExcerptItem[]): ExcerptItem[] {
  const kept: ExcerptItem[] = []
  for (const e of arr) {
    const isDupe = kept.some(
      (k) =>
        k.excerpt && e.excerpt && similarity(k.excerpt, e.excerpt) > 0.85,
    )
    if (!isDupe) kept.push(e)
  }
  // Ordena por score decrescente (lie_alerts e heatmap)
  return kept.sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
}

function deduplicateQuestions(arr: Question[]): Question[] {
  const kept: Question[] = []
  for (const q of arr) {
    const isDupe = kept.some(
      (k) =>
        k.question && q.question && similarity(k.question, q.question) > 0.85,
    )
    if (!isDupe) kept.push(q)
  }
  return kept
}

function mergeReports(chunks: Report[]): Report {
  const merged: Report = {
    summary: "",
    contradictions: [],
    hesitations: [],
    lie_alerts: [],
    questions: [],
    heatmap: [],
  }

  // Summary: escolhe o mais completo (maior length)
  for (const r of chunks) {
    if (r.summary && r.summary.length > (merged.summary?.length ?? 0)) {
      merged.summary = r.summary
    }
  }

  // Arrays: concatena tudo e depois deduplica
  for (const r of chunks) {
    if (r.contradictions) merged.contradictions!.push(...r.contradictions)
    if (r.hesitations) merged.hesitations!.push(...r.hesitations)
    if (r.lie_alerts) merged.lie_alerts!.push(...r.lie_alerts)
    if (r.questions) merged.questions!.push(...r.questions)
    if (r.heatmap) merged.heatmap!.push(...r.heatmap)
  }

  merged.contradictions = deduplicateContradictions(merged.contradictions!)
  merged.hesitations = deduplicateExcerpts(merged.hesitations!)
  merged.lie_alerts = deduplicateExcerpts(merged.lie_alerts!)
  merged.heatmap = deduplicateExcerpts(merged.heatmap!)
  merged.questions = deduplicateQuestions(merged.questions!)

  // Limita cada array a 8 itens (prioridade já foi aplicada no sort)
  merged.contradictions = merged.contradictions.slice(0, 8)
  merged.hesitations = merged.hesitations.slice(0, 8)
  merged.lie_alerts = merged.lie_alerts.slice(0, 8)
  merged.heatmap = merged.heatmap.slice(0, 8)
  merged.questions = merged.questions.slice(0, 8)

  return merged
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

  const transcript = (body.transcript ?? "").trim().slice(0, 18000)

  const documents = Array.isArray(body.documents)
    ? body.documents
        .filter((d): d is Doc => Boolean(d?.content))
        .slice(0, 6)
        .map((d) => ({
          name: (d.name || "documento").slice(0, 200),
          content: d.content.slice(0, 12000), // limite por doc
        }))
    : []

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

  /* ----------------- decisão: single call vs chunking ---------------- */

  const systemTokens = estimateTokens(SYSTEM_PROMPT)
  const transcriptTokens = estimateTokens(transcript)
  const contextTokens = estimateTokens(context)
  const docsTokens = documents.reduce(
    (acc, d) => acc + estimateTokens(d.content),
    0,
  )
  const totalTokens = systemTokens + transcriptTokens + contextTokens + docsTokens

  console.log(
    `[v0] saul: estimativa ${totalTokens} tokens (sys=${systemTokens}, trans=${transcriptTokens}, ctx=${contextTokens}, docs=${docsTokens})`,
  )

  let parsed: Report

  if (totalTokens < 6500) {
    // Caminho rápido: chamada única
    console.log("[v0] saul: chamada única (< 6500 tokens)")
    try {
      parsed = await analyzeChunk(apiKey, transcript, documents, context)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      return Response.json({ error: msg }, { status: 502 })
    }
  } else {
    // Caminho map-reduce: chunking
    console.log(`[v0] saul: chunking (${totalTokens} tokens total)`)

    // Cada chunk de docs fica em ~4500 tokens, deixando ~1500 para
    // system + transcript + context (que somam ~2500) = ~7000 total por call.
    const chunks = chunkDocuments(documents, 4500)
    console.log(`[v0] saul: ${chunks.length} chunks de documentos`)

    const partialReports: Report[] = []
    for (let i = 0; i < chunks.length; i++) {
      console.log(`[v0] saul: analisando chunk ${i + 1}/${chunks.length}`)
      try {
        const r = await analyzeChunk(apiKey, transcript, chunks[i], context)
        partialReports.push(r)
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        console.log(`[v0] saul: erro no chunk ${i + 1}: ${msg}`)
        // Continua com próximos chunks — não falha tudo por 1 erro.
      }

      // Espera 6s entre chamadas para não estourar rate-limit (12k TPM free)
      if (i < chunks.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 6000))
      }
    }

    if (partialReports.length === 0) {
      return Response.json(
        { error: "Todos os chunks falharam na análise." },
        { status: 502 },
      )
    }

    console.log(`[v0] saul: mesclando ${partialReports.length} relatórios`)
    parsed = mergeReports(partialReports)
  }

  /* ------------------- VERIFICAÇÃO ANTI-ALUCINAÇÃO ----------------- */

  const docIndex = buildDocumentIndex(documents)

  const dropped = {
    contradictions: 0,
    hesitations: 0,
    lieAlerts: 0,
    heatmap: 0,
  }

  const verifiedContradictions: Contradiction[] = []
  for (const c of parsed.contradictions ?? []) {
    if (!c.audio_excerpt || !c.document_excerpt) {
      dropped.contradictions++
      continue
    }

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

    const ref = (c.document_reference ?? "").trim()
    let bFound = false
    if (ref === "-" || ref === "") {
      bFound = transcript
        ? citationFoundIn(c.document_excerpt, transcript)
        : false
    } else {
      bFound = citationFoundInDocs(c.document_excerpt, ref, docIndex).found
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
