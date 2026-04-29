/**
 * SAUL — Análise tática.
 *
 * Recebe { transcript, documents[], context } e devolve um relatório forense
 * estruturado em JSON: contradições, hesitações, perguntas de acareação,
 * mapa de calor por trecho e síntese.
 *
 * Modelo: llama-3.3-70b-versatile (Groq, plano gratuito).
 */

import { after } from "next/server"
import { logActivity } from "@/lib/activity/logger"
import { createClient } from "@/lib/supabase/server"

export const runtime = "nodejs"
export const maxDuration = 90

const GROQ_BASE = "https://api.groq.com/openai/v1"

type Doc = { name: string; content: string }

const SYSTEM_PROMPT = `Você é SAUL — analista forense de provas da Specter.

Sua especialidade é detectar o que está nas entrelinhas de áudios de audiências, depoimentos e assembleias, cruzando com documentos do processo.

Você recebe:
- Uma transcrição com timestamps e oradores identificados (ou "Não identificado").
- Zero ou mais documentos do processo já apresentados.
- Um contexto opcional sobre o caso.

Sua missão é produzir um RELATÓRIO TÁTICO em JSON puro, com a estrutura abaixo, EM PORTUGUÊS:

{
  "summary": "1 parágrafo (4-6 linhas) sintetizando o que foi dito, quem disse e onde estão os pontos críticos.",
  "contradictions": [
    {
      "speaker": "<orador>",
      "audio_excerpt": "<trecho exato da transcrição>",
      "audio_timestamp": "<HH:MM:SS ou MM:SS>",
      "document_reference": "<nome do documento ou \\"-\\" se for contradição interna>",
      "document_excerpt": "<trecho do documento OU outra fala da mesma pessoa>",
      "severity": "alta | media | baixa",
      "explanation": "Explique objetivamente onde está a divergência e por que é processualmente relevante."
    }
  ],
  "hesitations": [
    {
      "speaker": "<orador>",
      "excerpt": "<trecho>",
      "timestamp": "<HH:MM:SS>",
      "reason": "Por que esse trecho indica hesitação, evasão ou desconforto (pausas, reformulações, vagueza, mudança de tema)."
    }
  ],
  "lie_alerts": [
    {
      "speaker": "<orador>",
      "excerpt": "<trecho>",
      "timestamp": "<HH:MM:SS>",
      "score": <0-100>,
      "reason": "Combinação de sinais (incoerência fática, conflito com documento, hesitação, evasiva direta etc.)."
    }
  ],
  "questions": [
    {
      "target": "<orador a ser confrontado>",
      "question": "Pergunta de acareação pronta para ser feita em audiência, em forma fechada quando possível.",
      "rationale": "Por que essa pergunta neutraliza/expõe o ponto."
    }
  ],
  "heatmap": [
    {
      "speaker": "<orador>",
      "excerpt": "<trecho>",
      "timestamp": "<HH:MM:SS>",
      "score": 0,
      "reason": "Caracterização do trecho."
    }
  ]
}

Regras absolutas para o heatmap:
- score 0 = trecho normal/neutro (NÃO inclua trechos com score 0; apenas trechos relevantes).
- score 1 = hesitação ou linguagem evasiva.
- score 2 = inconsistência interna (a pessoa se contradiz com fala anterior dela mesma).
- score 3 = contradição direta com documento do processo OU mentira flagrante.

Regras gerais:
- "audio_excerpt" e "excerpt" devem ser trechos LITERAIS encontrados na transcrição (curtos, 1-2 frases).
- Se não houver contradições reais, devolva contradictions: [].
- Se não houver documentos para cruzar, foque em incoerências internas e hesitações.
- Use português jurídico claro, sem prolixidade.
- Limite cada array a no máximo 8 itens (priorize gravidade).
- NUNCA invente trechos que não estejam no material recebido.
- Saída deve ser APENAS o objeto JSON descrito, sem texto antes ou depois.`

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
  if (!transcript) {
    return Response.json(
      {
        error:
          "Transcrição ausente. Capture, envie um áudio ou cole o transcript antes de pedir análise.",
      },
      { status: 400 },
    )
  }

  const documents = Array.isArray(body.documents)
    ? body.documents
        .filter((d): d is Doc => Boolean(d?.content))
        .slice(0, 6)
        .map((d) => ({
          name: (d.name || "documento").slice(0, 200),
          // limita cada doc para caber no contexto do modelo (~4-5k chars)
          content: d.content.slice(0, 6000),
        }))
    : []

  const context = (body.context ?? "").trim().slice(0, 1500)

  const docsBlock =
    documents.length > 0
      ? documents
          .map(
            (d, i) =>
              `### Documento ${i + 1}: ${d.name}\n${d.content}`,
          )
          .join("\n\n---\n\n")
      : "(nenhum documento fornecido — analise apenas a transcrição)"

  // Trim transcrição para caber no contexto do modelo
  const trimmedTranscript = transcript.slice(0, 18000)

  const userMsg = [
    `## CONTEXTO DO CASO`,
    context || "(não informado)",
    "",
    `## TRANSCRIÇÃO`,
    trimmedTranscript,
    "",
    `## DOCUMENTOS DO PROCESSO`,
    docsBlock,
    "",
    `Produza o relatório JSON conforme a estrutura definida no system prompt.`,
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
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userMsg },
        ],
        response_format: { type: "json_object" },
        temperature: 0.25,
        max_tokens: 6000,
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

  // Garante que devolvemos JSON parseável; se vier algo torto, embrulhamos.
  try {
    const parsed = JSON.parse(raw) as {
      contradictions?: unknown[]
      hesitations?: unknown[]
      lie_alerts?: unknown[]
      summary?: string
    }

    const contradictions = Array.isArray(parsed.contradictions) ? parsed.contradictions.length : 0
    const hesitations = Array.isArray(parsed.hesitations) ? parsed.hesitations.length : 0
    const lies = Array.isArray(parsed.lie_alerts) ? parsed.lie_alerts.length : 0

    const detailParts: string[] = []
    if (contradictions > 0) detailParts.push(`${contradictions} contradição${contradictions > 1 ? "ões" : ""}`)
    if (lies > 0) detailParts.push(`${lies} alerta${lies > 1 ? "s" : ""} de mentira`)
    if (hesitations > 0) detailParts.push(`${hesitations} hesitaç${hesitations > 1 ? "ões" : "ão"}`)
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
            contradictions,
            hesitations,
            lieAlerts: lies,
            docs: documents.length,
            transcriptChars: transcript.length,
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

    return Response.json(parsed)
  } catch {
    return Response.json(
      {
        error: "Modelo devolveu JSON inválido.",
        raw: raw.slice(0, 1200),
      },
      { status: 502 },
    )
  }
}
