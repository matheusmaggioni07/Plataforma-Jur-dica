/**
 * SAUL — Análise tática com suporte a transcrições e documentos LONGOS.
 *
 * Arquitetura calibrada para plano FREE do Groq (12k TPM no llama-3.3-70b):
 *  - System prompt compacto (~700 tokens) e max_tokens=2500 → reserva pequena.
 *  - Single-call quando input total < 4000 tokens → ~7200 TPM (folga ≥30%).
 *  - Chunking acima disso (chunks de docs ~2200 tokens cada + transcrição
 *    completa em todas as passadas), com retry 8s entre chamadas.
 *  - Retry automático com fallback para llama-3.1-8b-instant (30k TPM)
 *    quando a 70b devolve 413/429 — preserva análise mesmo em picos.
 *  - Mensagens de erro normalizadas (sem expor JSON cru da Groq pro usuário).
 *
 * Verificação anti-alucinação: toda citação é confrontada com a fonte real
 * (transcrição/documento) e descartada se não bater (lib/saul/verify.ts).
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
/**
 * Modelo principal: llama-3.3-70b-versatile (12k TPM free tier).
 * Modelo de fallback: llama-3.1-8b-instant (~30k TPM) — usado automaticamente
 * em caso de 413 (request too large) ou 429 (rate-limited).
 */
const MODEL_PRIMARY = "llama-3.3-70b-versatile"
const MODEL_FALLBACK = "llama-3.1-8b-instant"
/**
 * Output máximo. O JSON do relatório (8 itens × 5 arrays) raramente passa
 * de 1.500 tokens; 2500 dá margem confortável e mantém o TPM previsível.
 */
const MAX_OUTPUT_TOKENS = 2500
/**
 * Acima desse total estimado de input (sys + ctx + transcript + docs),
 * caímos em map-reduce. 4000 + 700 (sys) + 2500 (out) ≈ 7200 TPM (60% do limite).
 */
const SINGLE_CALL_INPUT_BUDGET = 4000
/**
 * Cada chunk de documentos não passa desse tamanho. Com transcrição completa
 * (até ~1500 tokens) + system + output, fica em ~6900 TPM — seguro.
 */
const DOC_CHUNK_TOKENS = 2200
/** Pausa entre chunks: garante que o TPM bucket relaxe (Groq usa janela de 60s). */
const CHUNK_DELAY_MS = 8_000

type Doc = { name: string; content: string }

const SYSTEM_PROMPT = `Você é SAUL — analista forense de provas da Specter. Cruza transcrição (com timestamps e oradores) e documentos do processo, em português jurídico, e devolve um relatório tático em JSON.

REGRA INVIOLÁVEL: você SÓ cita trechos que existam LITERALMENTE no material enviado. Não parafraseie com aspas. Se o trecho não está lá, não inclua o item. Arrays vazios são preferíveis a invenção.

Se faltar transcrição (só documentos): cruze documentos entre si; em hesitations/lie_alerts devolva [].
Se faltar documentos (só transcrição): foque em incoerências internas; em document_excerpt use "-".

CONTRADIÇÕES QUE NÃO PODE DEIXAR PASSAR:
A. Factual direta — fala diz X, documento prova não-X (datas, valores, nomes, condições).
B. Interna — a mesma pessoa afirma A e depois não-A na MESMA transcrição.
C. Situacional / status pessoal — orador alega pobreza, deficiência, analfabetismo, idade, vulnerabilidade técnica, e o documento mostra o oposto (contrato sofisticado, procuração elaborada, qualificação contraditória, ato técnico). severity = "alta" se for tese central, "media" se circunstancial. Em document_excerpt cite o cabeçalho, cláusula ou qualificação literal que evidencia a incompatibilidade.
D. Alegação comportamental não corroborada — pessoa comparece, assina, fala claro e diz "não entendo nada". Trate como lie_alert com score alto.

summary (4-6 linhas): aponte a tensão central entre fala e documentos em 1 frase direta. Só diga "material insuficiente" se REALMENTE não houver tensão detectável.

ESTRUTURA EXATA DO JSON:
{
 "summary": "string",
 "contradictions": [{ "speaker": "...", "audio_excerpt": "<literal>", "audio_timestamp": "HH:MM:SS ou -", "document_reference": "<nome do doc ou ->", "document_excerpt": "<literal>", "severity": "alta|media|baixa", "explanation": "..." }],
 "hesitations":   [{ "speaker": "...", "excerpt": "<literal>", "timestamp": "HH:MM:SS", "reason": "..." }],
 "lie_alerts":    [{ "speaker": "...", "excerpt": "<literal>", "timestamp": "HH:MM:SS", "score": 0-100, "reason": "..." }],
 "questions":     [{ "target": "...", "question": "...", "rationale": "..." }],
 "heatmap":       [{ "speaker": "...", "excerpt": "<literal>", "timestamp": "HH:MM:SS", "score": 1|2|3, "reason": "..." }]
}

heatmap: 1=hesitação/evasão, 2=inconsistência interna, 3=contradição com documento ou mentira flagrante. Não inclua score 0.

Trechos LITERAIS e curtos (1-2 frases). Máximo 8 itens por array. Saída: APENAS o objeto JSON, sem texto antes/depois.`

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

/**
 * Erro específico de rate-limit/tamanho. Permite que o caller decida
 * trocar de modelo sem precisar parsear strings de mensagem.
 */
class GroqOverflowError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
    this.name = "GroqOverflowError"
  }
}

/** Mensagem amigável quando a Groq devolve um payload de erro JSON. */
function friendlyGroqError(status: number, raw: string): string {
  if (status === 413) {
    return "O conjunto de transcrição + documentos ficou maior que o limite do modelo. Reduza um dos documentos ou divida a análise em duas etapas."
  }
  if (status === 429) {
    return "Limite de uso da Groq atingido neste minuto. Aguarde 60s e tente novamente."
  }
  if (status >= 500) {
    return "A API do modelo está instável agora. Tente novamente em alguns segundos."
  }
  // Tenta extrair message do JSON da Groq sem expor detalhes de infra.
  try {
    const parsed = JSON.parse(raw) as {
      error?: { message?: string }
    }
    const msg = parsed?.error?.message
    if (msg) return msg.replace(/\s+/g, " ").trim().slice(0, 240)
  } catch {
    /* ignore */
  }
  return `Falha ao consultar o modelo (HTTP ${status}).`
}

async function callModel(
  apiKey: string,
  model: string,
  userMsg: string,
): Promise<Report> {
  const res = await fetch(`${GROQ_BASE}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userMsg },
      ],
      response_format: { type: "json_object" },
      temperature: 0.15,
      max_tokens: MAX_OUTPUT_TOKENS,
    }),
  })

  if (!res.ok) {
    const txt = await res.text().catch(() => "")
    if (res.status === 413 || res.status === 429) {
      throw new GroqOverflowError(res.status, friendlyGroqError(res.status, txt))
    }
    throw new Error(friendlyGroqError(res.status, txt))
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[]
  }
  const raw = data.choices?.[0]?.message?.content ?? "{}"
  try {
    return JSON.parse(raw) as Report
  } catch {
    // Se o modelo retornou JSON inválido, devolve relatório vazio
    // ao invés de quebrar a cadeia inteira.
    return {}
  }
}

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
    `Produza o relatório JSON conforme a estrutura definida no system prompt. Nenhum trecho pode ser inventado.`,
  ].join("\n")

  // Tentativa 1: modelo principal (70b — análise mais profunda).
  try {
    return await callModel(apiKey, MODEL_PRIMARY, userMsg)
  } catch (err) {
    if (err instanceof GroqOverflowError) {
      console.log(
        `[v0] saul: 70b devolveu ${err.status}, tentando fallback ${MODEL_FALLBACK}`,
      )
      // Tentativa 2: modelo de fallback (8b — TPM mais alto).
      // Se este também falhar, propaga erro amigável pra UI.
      return await callModel(apiKey, MODEL_FALLBACK, userMsg)
    }
    throw err
  }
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

  // Limites de entrada calibrados para o TPM do free tier:
  //  - transcrição: até ~2k tokens (8000 chars)
  //  - cada doc:    até ~1.5k tokens (6000 chars). Acima disso o doc é
  //    truncado, mas a verificação anti-alucinação ainda valida o que sobrar.
  const transcript = (body.transcript ?? "").trim().slice(0, 8000)

  const documents = Array.isArray(body.documents)
    ? body.documents
        .filter((d): d is Doc => Boolean(d?.content))
        .slice(0, 6)
        .map((d) => ({
          name: (d.name || "documento").slice(0, 200),
          content: d.content.slice(0, 6000),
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

  if (totalTokens < SINGLE_CALL_INPUT_BUDGET) {
    // Caminho rápido: chamada única (input < 4k tokens → ~7.2k TPM total).
    console.log(
      `[v0] saul: chamada única (${totalTokens} < ${SINGLE_CALL_INPUT_BUDGET} tokens)`,
    )
    try {
      parsed = await analyzeChunk(apiKey, transcript, documents, context)
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      return Response.json({ error: msg }, { status: 502 })
    }
  } else {
    // Caminho map-reduce: divide os documentos em chunks pequenos.
    // Cada chunk inclui a transcrição completa para que o cruzamento
    // fala↔documento aconteça em todas as passadas.
    console.log(`[v0] saul: chunking (${totalTokens} tokens total)`)

    const chunks = chunkDocuments(documents, DOC_CHUNK_TOKENS)
    console.log(`[v0] saul: ${chunks.length} chunks de documentos`)

    const partialReports: Report[] = []
    const partialErrors: string[] = []
    for (let i = 0; i < chunks.length; i++) {
      console.log(`[v0] saul: analisando chunk ${i + 1}/${chunks.length}`)
      try {
        const r = await analyzeChunk(apiKey, transcript, chunks[i], context)
        partialReports.push(r)
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        console.log(`[v0] saul: erro no chunk ${i + 1}: ${msg}`)
        partialErrors.push(msg)
        // Continua com próximos chunks — não falha tudo por 1 erro.
      }

      // Pausa entre chunks: TPM da Groq é janela deslizante de 60s.
      if (i < chunks.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, CHUNK_DELAY_MS))
      }
    }

    if (partialReports.length === 0) {
      const detail = partialErrors[0] ?? "Falha ao consultar o modelo."
      return Response.json(
        {
          error: `Não foi possível concluir a análise. ${detail}`,
        },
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
