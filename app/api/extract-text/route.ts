import mammoth from "mammoth"

/**
 * /api/extract-text — Recebe um arquivo (FormData "file") e devolve
 * o texto bruto. Hoje suporta:
 *
 *   - .docx (via mammoth)
 *   - .txt / .md
 *
 * Ainda não suportamos PDF nesta versão — a extração de PDF exige
 * uma dep nativa (`pdf-parse`) que vamos adicionar quando estiver
 * disponível. Se o usuário enviar PDF, retornamos 415 com mensagem
 * clara e o componente mostra um toast informativo.
 */

const MAX_BYTES = 10 * 1024 * 1024 // 10 MB

export async function POST(req: Request) {
  try {
    const form = await req.formData()
    const file = form.get("file")

    if (!file || !(file instanceof File)) {
      return Response.json({ error: "Arquivo ausente." }, { status: 400 })
    }
    if (file.size > MAX_BYTES) {
      return Response.json(
        { error: "Arquivo muito grande (máximo 10 MB)." },
        { status: 413 },
      )
    }

    const name = file.name.toLowerCase()
    const buffer = Buffer.from(await file.arrayBuffer())

    if (name.endsWith(".docx")) {
      const { value } = await mammoth.extractRawText({ buffer })
      return Response.json({ name: file.name, text: value.trim() })
    }

    if (name.endsWith(".txt") || name.endsWith(".md")) {
      const text = buffer.toString("utf8")
      return Response.json({ name: file.name, text: text.trim() })
    }

    if (name.endsWith(".pdf")) {
      return Response.json(
        {
          error:
            "Suporte a PDF chega em breve. Por ora, anexe .docx ou .txt — ou cole o texto direto no prompt.",
        },
        { status: 415 },
      )
    }

    return Response.json(
      {
        error: "Formato não suportado. Use .docx, .txt ou .md.",
      },
      { status: 415 },
    )
  } catch (error) {
    console.log("[v0] /api/extract-text error:", error)
    return Response.json(
      { error: "Não foi possível ler o arquivo." },
      { status: 500 },
    )
  }
}
