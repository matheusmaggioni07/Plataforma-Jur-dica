/**
 * SAUL — Transcrição forense de CHUNKS ao vivo.
 *
 * Endpoint enxuto, otimizado para latência: recebe um pedaço pequeno
 * de áudio (10–15s) capturado pelo MediaRecorder no navegador e devolve
 * APENAS o texto transcrito por Whisper-large-v3. Sem diarização —
 * a UI já guarda quem está falando (o usuário troca o seletor a cada fala).
 *
 * Por que um endpoint separado de /api/saul/transcribe?
 *  - Aquele endpoint roda diarização via Llama (~3-5s extras), o que
 *    arruinaria a percepção de "tempo real" no modo ao vivo.
 *  - Aqui passamos direto: Whisper devolve, retornamos. Latência típica
 *    ~1-2s para um chunk de 12s.
 *
 * Acuracidade:
 *  - language="pt" (forçando português brasileiro)
 *  - temperature=0 (determinístico)
 *  - prompt com vocabulário forense (vieses úteis para audiências brasileiras)
 *  - response_format=verbose_json (preserva segmentos com timestamps caso
 *    o front queira usar)
 */

export const runtime = "nodejs"
export const maxDuration = 60

const GROQ_BASE = "https://api.groq.com/openai/v1"

/**
 * Vocabulário-prompt enviado ao Whisper para enviesar o reconhecimento
 * em direção ao léxico forense brasileiro. Termos abaixo costumam ser
 * mal-transcritos quando o modelo não tem contexto:
 */
const FORENSIC_PROMPT =
  "Transcrição literal de audiência judicial brasileira em português. " +
  "Termos comuns: Excelência, Magistrado, Advogado, autora, ré, depoente, " +
  "testemunha, Ministério Público, defensor público, contradita, acareação, " +
  "vínculo empregatício, CLT, hipossuficiência, arrolada, contraditório, " +
  "cláusula, contrato, procuração, cessão, escritura, autos, petição inicial, " +
  "ônus da prova, dano moral, rescisão, FGTS, justa causa, vínculo, jornada."

export async function POST(req: Request) {
  const apiKey = process.env.GROQ_API_KEY
  if (!apiKey) {
    return Response.json(
      { error: "GROQ_API_KEY ausente. Configure a integração Groq." },
      { status: 500 },
    )
  }

  let inFormData: FormData
  try {
    inFormData = await req.formData()
  } catch {
    return Response.json(
      { error: "Esperado multipart/form-data." },
      { status: 400 },
    )
  }

  const file = inFormData.get("file")
  if (!(file instanceof Blob)) {
    return Response.json(
      { error: 'Campo "file" ausente.' },
      { status: 400 },
    )
  }

  // Chunks ao vivo são pequenos por design (~10-15s = ~150-300 KB).
  // Limitamos em 5 MB para evitar ataques. Whisper em si aceita 25 MB.
  if (file.size > 5 * 1024 * 1024) {
    return Response.json(
      { error: "Chunk acima do limite de 5 MB para captura ao vivo." },
      { status: 413 },
    )
  }

  // Áudio muito pequeno (silêncio puro) → não chama Whisper, evita custo
  // e ruído de transcrições do tipo "obrigado" que o Whisper alucina em
  // silêncio.
  if (file.size < 4 * 1024) {
    return Response.json({ text: "", segments: [] })
  }

  const whisperForm = new FormData()
  whisperForm.set(
    "file",
    file,
    (file as File).name || `chunk-${Date.now()}.webm`,
  )
  whisperForm.set("model", "whisper-large-v3")
  whisperForm.set("language", "pt")
  whisperForm.set("response_format", "verbose_json")
  whisperForm.set("temperature", "0")
  whisperForm.set("prompt", FORENSIC_PROMPT)

  let res: Response
  try {
    res = await fetch(`${GROQ_BASE}/audio/transcriptions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: whisperForm,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return Response.json(
      { error: `Falha de rede ao chamar Whisper: ${msg}` },
      { status: 502 },
    )
  }

  if (!res.ok) {
    const txt = await res.text().catch(() => "")
    return Response.json(
      {
        error: `Whisper rejeitou (HTTP ${res.status}): ${txt.slice(0, 240)}`,
      },
      { status: 502 },
    )
  }

  const data = (await res.json()) as {
    text?: string
    duration?: number
    segments?: { start: number; end: number; text: string }[]
  }

  let text = (data.text ?? "").trim()

  // Whisper às vezes alucina em chunks com pouco/nenhum áudio,
  // produzindo frases comuns como "Obrigado.", "Legendas pela...",
  // etc. Filtramos esses artefatos conhecidos.
  if (isHallucinatedNoise(text)) {
    text = ""
  }

  return Response.json({
    text,
    duration: data.duration ?? 0,
    segments: (data.segments ?? []).map((s) => ({
      start: s.start,
      end: s.end,
      text: s.text.trim(),
    })),
  })
}

/**
 * Heurística para descartar saídas conhecidas de Whisper-em-silêncio.
 * Essas frases aparecem quando o áudio tem só ruído de fundo e o modelo
 * "completa" com clichês do dataset de treino.
 */
function isHallucinatedNoise(text: string): boolean {
  if (!text) return true
  const normalized = text.toLowerCase().replace(/[.,!?;:]/g, "").trim()
  if (normalized.length < 4) return true

  const KNOWN_NOISE = [
    "obrigado",
    "obrigada",
    "muito obrigado",
    "muito obrigada",
    "legendas pela comunidade amara org",
    "legendas pela comunidade",
    "subtitles by the amara org community",
    "subtitled by",
    "transcribed by",
    "you",
    "thank you",
    "thanks for watching",
    "ah",
    "uh",
    "hmm",
    "mm",
  ]
  return KNOWN_NOISE.includes(normalized)
}
