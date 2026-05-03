import mammoth from "mammoth"

/**
 * /api/extract-text — Recebe um arquivo (FormData "file") e devolve o texto
 * bruto. Aceita QUALQUER tipo de arquivo, com extratores especializados:
 *
 *   - .docx           → mammoth (extractRawText)
 *   - .pdf            → pdfjs-dist (legacy build, sem deps nativas)
 *   - .txt / .md      → utf-8 direto
 *   - .json / .csv    → texto bruto utf-8
 *   - .html / .htm    → utf-8 com tags removidas
 *   - .rtf            → utf-8 com escapes RTF strippados (best-effort)
 *   - outros formatos → tenta utf-8; se vier muito binário, recusa com 415
 *
 * O objetivo é nunca dizer "formato não suportado" para arquivos comuns
 * de texto que o usuário possa colar no Saul.
 */

export const runtime = "nodejs"
export const maxDuration = 60

const MAX_BYTES = 15 * 1024 * 1024 // 15 MB

/* -------------------------------------------------------------------------- */
/*  Extratores                                                                */
/* -------------------------------------------------------------------------- */

async function extractDocx(buffer: Buffer): Promise<string> {
  const { value } = await mammoth.extractRawText({ buffer })
  return value.trim()
}

async function extractPdf(buffer: Buffer): Promise<string> {
  // pdfjs-dist legacy build roda em Node sem nada nativo. Importação
  // dinâmica para não pesar nos bundles de outras rotas.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pdfjs: any = await import("pdfjs-dist/legacy/build/pdf.mjs")

  const data = new Uint8Array(buffer)
  const loadingTask = pdfjs.getDocument({
    data,
    // Desativa workers (rodamos em Node — single-thread já é ok).
    disableWorker: true,
    // Sem fontes externas.
    useSystemFonts: false,
    isEvalSupported: false,
  })

  const doc = await loadingTask.promise
  const pages: string[] = []

  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    const content = await page.getTextContent()
    const text = content.items
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((it: any) => (typeof it.str === "string" ? it.str : ""))
      .join(" ")
    pages.push(text)
  }

  await doc.destroy()
  return pages.join("\n\n").trim()
}

function extractHtml(buffer: Buffer): string {
  const raw = buffer.toString("utf8")
  // Remove <script>/<style> com seu conteúdo, depois remove demais tags.
  const noBlocks = raw.replace(
    /<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,
    " ",
  )
  const noTags = noBlocks.replace(/<[^>]+>/g, " ")
  // Decoder simples de entidades comuns.
  return noTags
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim()
}

function extractRtf(buffer: Buffer): string {
  // Best-effort RTF stripper: remove headers/grupos e escapes mais comuns.
  // Para precisão alta o usuário pode salvar como .docx ou .txt.
  let s = buffer.toString("utf8")
  s = s.replace(/\\par[d]?/g, "\n") // parágrafos
  s = s.replace(/\\'[0-9a-fA-F]{2}/g, " ") // chars hex
  s = s.replace(/\\[a-zA-Z]+-?\d* ?/g, "") // commands
  s = s.replace(/[{}]/g, "")
  return s.replace(/\s+\n/g, "\n").trim()
}

function isLikelyText(buffer: Buffer): boolean {
  // Heurística: amostra os primeiros 4KB. Se >5% dos bytes forem nulos/control
  // chars não-imprimíveis, é provavelmente binário.
  const sample = buffer.subarray(0, Math.min(buffer.length, 4096))
  let nonText = 0
  for (let i = 0; i < sample.length; i++) {
    const b = sample[i]
    // tab, lf, cr, formfeed são ok
    if (b === 9 || b === 10 || b === 13 || b === 12) continue
    if (b < 32 || b === 0x7f) nonText++
  }
  return nonText / Math.max(1, sample.length) < 0.05
}

/* -------------------------------------------------------------------------- */
/*  Handler                                                                   */
/* -------------------------------------------------------------------------- */

export async function POST(req: Request) {
  try {
    const form = await req.formData()
    const file = form.get("file")

    if (!file || !(file instanceof File)) {
      return Response.json({ error: "Arquivo ausente." }, { status: 400 })
    }
    if (file.size > MAX_BYTES) {
      return Response.json(
        { error: "Arquivo muito grande (máximo 15 MB)." },
        { status: 413 },
      )
    }

    const name = file.name.toLowerCase()
    const buffer = Buffer.from(await file.arrayBuffer())

    let text = ""
    let kind = "text"

    try {
      if (name.endsWith(".docx")) {
        text = await extractDocx(buffer)
        kind = "docx"
      } else if (name.endsWith(".pdf")) {
        text = await extractPdf(buffer)
        kind = "pdf"
      } else if (name.endsWith(".html") || name.endsWith(".htm")) {
        text = extractHtml(buffer)
        kind = "html"
      } else if (name.endsWith(".rtf")) {
        text = extractRtf(buffer)
        kind = "rtf"
      } else if (
        name.endsWith(".txt") ||
        name.endsWith(".md") ||
        name.endsWith(".json") ||
        name.endsWith(".csv") ||
        name.endsWith(".log") ||
        name.endsWith(".xml") ||
        name.endsWith(".yml") ||
        name.endsWith(".yaml") ||
        name.endsWith(".srt") ||
        name.endsWith(".vtt")
      ) {
        text = buffer.toString("utf8").trim()
        kind = "text"
      } else if (isLikelyText(buffer)) {
        // Extensão desconhecida mas conteúdo é texto — aceita.
        text = buffer.toString("utf8").trim()
        kind = "text"
      } else {
        return Response.json(
          {
            error:
              "Formato binário não suportado. Use .pdf, .docx, .txt, .md, .csv, .json ou cole o texto direto.",
          },
          { status: 415 },
        )
      }
    } catch (extractErr) {
      console.log("[v0] /api/extract-text extractor error:", extractErr)
      return Response.json(
        {
          error:
            "Não consegui extrair o texto deste arquivo. Tente outro formato.",
        },
        { status: 422 },
      )
    }

    if (!text || text.length < 1) {
      return Response.json(
        { error: "Arquivo lido mas não há texto extraível." },
        { status: 422 },
      )
    }

    return Response.json({ name: file.name, text, kind })
  } catch (error) {
    console.log("[v0] /api/extract-text error:", error)
    return Response.json(
      { error: "Não foi possível ler o arquivo." },
      { status: 500 },
    )
  }
}
