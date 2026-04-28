/**
 * SAUL — Inteligência sensorial · transcrição forense.
 *
 * Pipeline:
 *  1. Recebe um arquivo de áudio (multipart/form-data) e encaminha para a API
 *     OpenAI-compatible da Groq usando `whisper-large-v3` com response_format
 *     `verbose_json` (segments + timestamps).
 *  2. Pós-processa os segmentos com `llama-3.3-70b-versatile` para inferir
 *     diarização (atribuição de orador) com base em pistas linguísticas
 *     próprias do contexto forense brasileiro (vocativos, posicionamentos
 *     processuais etc.).
 *  3. Devolve JSON: { text, language, duration, segments: [{ id, start, end,
 *     text, speaker }] }.
 *
 * Modelos usados (todos no plano gratuito da Groq):
 *  - whisper-large-v3 (ASR multilíngue de alta fidelidade)
 *  - llama-3.3-70b-versatile (post-processing/diarização heurística)
 */

export const runtime = "nodejs"
export const maxDuration = 90

const GROQ_BASE = "https://api.groq.com/openai/v1"

type RawSegment = {
  id?: number
  start: number
  end: number
  text: string
}

type DiarizedSegment = RawSegment & {
  id: number
  speaker: string
}

export async function POST(req: Request) {
  const apiKey = process.env.GROQ_API_KEY
  if (!apiKey) {
    return Response.json(
      {
        error:
          "GROQ_API_KEY ausente. Configure a integração Groq no projeto para usar o Saul.",
      },
      { status: 500 },
    )
  }

  let inFormData: FormData
  try {
    inFormData = await req.formData()
  } catch {
    return Response.json(
      { error: "Requisição inválida: esperado multipart/form-data." },
      { status: 400 },
    )
  }

  const file = inFormData.get("file")
  if (!(file instanceof Blob)) {
    return Response.json(
      { error: 'Arquivo de áudio ausente. Envie no campo "file".' },
      { status: 400 },
    )
  }

  // Limite generoso (Groq aceita até 25 MB por upload em Whisper).
  if (file.size > 25 * 1024 * 1024) {
    return Response.json(
      {
        error:
          "Arquivo acima do limite de 25 MB do Whisper na Groq. Comprima ou divida o áudio.",
      },
      { status: 413 },
    )
  }

  // 1. Whisper transcribe
  const whisperForm = new FormData()
  // Repassa o arquivo direto (preservando MIME)
  whisperForm.set(
    "file",
    file,
    (file as File).name || `upload-${Date.now()}.webm`,
  )
  whisperForm.set("model", "whisper-large-v3")
  whisperForm.set("language", "pt")
  whisperForm.set("response_format", "verbose_json")
  whisperForm.set("temperature", "0")

  let whisperRes: Response
  try {
    whisperRes = await fetch(`${GROQ_BASE}/audio/transcriptions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: whisperForm,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return Response.json(
      { error: `Falha de rede ao chamar Groq Whisper: ${msg}` },
      { status: 502 },
    )
  }

  if (!whisperRes.ok) {
    const txt = await whisperRes.text().catch(() => "")
    return Response.json(
      {
        error: `Groq Whisper rejeitou o áudio (HTTP ${whisperRes.status}): ${txt.slice(0, 240)}`,
      },
      { status: 502 },
    )
  }

  const whisper = (await whisperRes.json()) as {
    text?: string
    language?: string
    duration?: number
    segments?: RawSegment[]
  }

  const segments: RawSegment[] = Array.isArray(whisper.segments)
    ? whisper.segments
    : []

  // 2. Diarization heurística via Llama
  const diarized = await diarize(segments, apiKey)

  return Response.json({
    text: whisper.text ?? "",
    language: whisper.language ?? "pt",
    duration: whisper.duration ?? 0,
    segments: diarized,
  })
}

/* -------------------------- diarização heurística ------------------------- */

async function diarize(
  segments: RawSegment[],
  apiKey: string,
): Promise<DiarizedSegment[]> {
  if (segments.length === 0) return []

  // Para áudios muito longos, evitamos sobrecarregar o modelo.
  const SLICE = 220
  const slices: RawSegment[][] = []
  for (let i = 0; i < segments.length; i += SLICE) {
    slices.push(segments.slice(i, i + SLICE))
  }

  const out: DiarizedSegment[] = []
  let baseIdx = 0

  for (const slice of slices) {
    const lines = slice
      .map(
        (s, i) =>
          `[${baseIdx + i}] ${formatTimecode(s.start)}–${formatTimecode(s.end)} :: ${s.text.replace(/\s+/g, " ").trim()}`,
      )
      .join("\n")

    const system = `Você é um analista forense que identifica oradores em transcrições de audiências judiciais brasileiras.

Atribua a cada segmento UM rótulo de orador, escolhendo entre:
- Magistrado(a)
- Advogado(a) da Autora
- Advogado(a) da Ré
- Ministério Público
- Defensor(a) Público(a)
- Depoente
- Parte Autora
- Parte Ré
- Testemunha
- Perito
- Não identificado

Use pistas linguísticas (vocativos como "Excelência", "Doutor", verbos no imperativo do juiz, perguntas inquisitivas, declarações em primeira pessoa) e a continuidade discursiva: segmentos consecutivos com fluxo natural costumam ser do mesmo orador.

Retorne APENAS um objeto JSON no formato:
{ "speakers": [ { "i": <número-do-segmento>, "s": "<rótulo>" }, ... ] }
Cobrindo TODOS os segmentos numerados, sem omitir nenhum.`

    const user = `Segmentos numerados (use apenas o índice):\n\n${lines}`

    let body: Response
    try {
      body = await fetch(`${GROQ_BASE}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
          response_format: { type: "json_object" },
          temperature: 0.2,
          max_tokens: 4096,
        }),
      })
    } catch {
      // fallback silencioso: marca tudo como não identificado
      slice.forEach((s, i) => {
        out.push({
          ...s,
          id: baseIdx + i,
          speaker: "Não identificado",
        })
      })
      baseIdx += slice.length
      continue
    }

    if (!body.ok) {
      slice.forEach((s, i) => {
        out.push({
          ...s,
          id: baseIdx + i,
          speaker: "Não identificado",
        })
      })
      baseIdx += slice.length
      continue
    }

    const data = (await body.json()) as {
      choices?: { message?: { content?: string } }[]
    }
    const raw = data.choices?.[0]?.message?.content ?? "{}"

    let map = new Map<number, string>()
    try {
      const parsed = JSON.parse(raw) as {
        speakers?: { i: number; s: string }[]
      }
      if (Array.isArray(parsed.speakers)) {
        for (const sp of parsed.speakers) {
          if (typeof sp.i === "number" && typeof sp.s === "string") {
            map.set(sp.i, sp.s)
          }
        }
      }
    } catch {
      map = new Map()
    }

    slice.forEach((s, i) => {
      const idx = baseIdx + i
      out.push({
        ...s,
        id: idx,
        speaker: map.get(idx) ?? "Não identificado",
      })
    })

    baseIdx += slice.length
  }

  return out
}

function formatTimecode(t: number) {
  const total = Math.max(0, Math.round(t))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number) => n.toString().padStart(2, "0")
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}
