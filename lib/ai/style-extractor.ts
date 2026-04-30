/**
 * Extrator de "fingerprint estilístico" de uma peça jurídica do advogado.
 *
 * Roda 100% no cliente — o texto bruto NUNCA precisa sair do navegador
 * para ser analisado. Apenas o resumo curto (`styleProfile`) e um trecho
 * de até ~4000 chars (`styleSample`) são enviados ao LLM como referência
 * de cadência, vocabulário e tom.
 *
 * Detecta:
 *  • cadência (palavras médias por parágrafo);
 *  • estilo de numeração de capítulos (romanos, decimais, narrativo);
 *  • assinaturas retóricas mais usadas (à luz de, in casu, destarte…);
 *  • tom dominante (técnico-doutrinário, objetivo, narrativo-extenso…);
 *  • fórmula de fechamento (Termos em que…, Pugna-se…).
 */

export interface StyleProfile {
  avgParagraphWords: number
  signaturePhrases: string[]
  chapterStyle: "roman" | "decimal" | "narrative"
  tone:
    | "tecnico-doutrinario-extenso"
    | "direto-elegante-objetivo"
    | "narrativo-extenso"
    | "objetivo-conciso"
    | "tecnico-equilibrado"
  fechoSignature: string | null
  excerpt: string
  paragraphCount: number
}

const FORENSE_SIGNALS = [
  "à luz",
  "in casu",
  "destarte",
  "in fine",
  "ex positis",
  "data venia",
  "data maxima venia",
  "diante do exposto",
  "tem-se",
  "verifica-se",
  "colaciona-se",
  "pugna-se",
  "à evidência",
  "consoante",
  "respeitosamente",
  "VV.EE.",
  "V. Exa.",
  "Egrégio",
  "Excelentíssimo",
  "Excelência",
  "Aresto",
  "Verbete",
  "Súmula",
  "Sob essa óptica",
  "Cumpre destacar",
  "Insta consignar",
  "Cumpre frisar",
  "Por oportuno",
  "Outrossim",
  "Mister",
  "Conjugando",
  "Em arremate",
]

export function extractStyleProfile(rawText: string): StyleProfile {
  const text = (rawText ?? "").trim()
  if (!text) {
    return {
      avgParagraphWords: 0,
      signaturePhrases: [],
      chapterStyle: "narrative",
      tone: "tecnico-equilibrado",
      fechoSignature: null,
      excerpt: "",
      paragraphCount: 0,
    }
  }

  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter((p) => p.length > 0)

  // estrutura de capítulos
  let chapterStyle: StyleProfile["chapterStyle"] = "narrative"
  if (/(^|\n)\s*[IVX]+\s*[—\-.]\s/.test(text)) chapterStyle = "roman"
  else if (/(^|\n)\s*\d+\.\s/.test(text) || /(^|\n)\s*\d+\s*—/.test(text))
    chapterStyle = "decimal"

  // frases-assinatura encontradas (case-insensitive, primeira ocorrência)
  const lower = text.toLowerCase()
  const signaturePhrases = FORENSE_SIGNALS.filter((s) =>
    lower.includes(s.toLowerCase()),
  ).slice(0, 14)

  // cadência média
  const totalWords = paragraphs.reduce(
    (acc, p) => acc + p.split(/\s+/).filter(Boolean).length,
    0,
  )
  const avg =
    paragraphs.length > 0 ? Math.round(totalWords / paragraphs.length) : 0

  // tom dominante
  let tone: StyleProfile["tone"] = "tecnico-equilibrado"
  if (avg > 90 && signaturePhrases.length > 5) tone = "tecnico-doutrinario-extenso"
  else if (avg < 50 && signaturePhrases.length > 3) tone = "direto-elegante-objetivo"
  else if (avg > 90) tone = "narrativo-extenso"
  else if (avg < 40) tone = "objetivo-conciso"

  // fórmula de fechamento
  const fecho = /termos em que.*pede deferimento/i.test(text)
    ? "Termos em que, pede deferimento."
    : /nestes termos.*pede deferimento/i.test(text)
      ? "Nestes termos, pede deferimento."
      : /pugna-se.*deferimento/i.test(text)
        ? "Pugna-se pelo deferimento."
        : null

  return {
    avgParagraphWords: avg,
    signaturePhrases,
    chapterStyle,
    tone,
    fechoSignature: fecho,
    excerpt: text.slice(0, 800),
    paragraphCount: paragraphs.length,
  }
}

/**
 * Converte o profile estruturado em um briefing de uma página, pronto
 * para injetar no system/user prompt do LLM como instrução de mimetizar.
 */
export function styleProfileToPrompt(p: StyleProfile): string {
  if (p.paragraphCount === 0) return ""

  const chapterDesc =
    p.chapterStyle === "roman"
      ? "algarismos romanos (I — …, II — …, III — …)"
      : p.chapterStyle === "decimal"
        ? "algarismos decimais (1. …, 2. …, 3. …)"
        : "sem numeração rígida — capítulos narrativos com títulos curtos"

  const lines: string[] = []
  lines.push(`Tom dominante: ${p.tone.replace(/-/g, " ")}.`)
  lines.push(`Capítulos em ${chapterDesc}.`)
  lines.push(
    `Cadência: parágrafos com cerca de ${p.avgParagraphWords} palavras — preserve esse ritmo.`,
  )
  if (p.signaturePhrases.length > 0) {
    lines.push(
      `Assinatura retórica (use com naturalidade, sem forçar): ${p.signaturePhrases.join(", ")}.`,
    )
  }
  if (p.fechoSignature) {
    lines.push(`Fórmula de fechamento preferida: "${p.fechoSignature}"`)
  }
  return lines.join("\n")
}

/**
 * Lê o conteúdo textual de um File (.txt ou .docx). Para .docx usamos
 * `mammoth` carregado dinamicamente — assim o bundle inicial não cresce
 * para advogados que apenas digitam o estilo manualmente.
 *
 * .pdf não é suportado nativamente: pdf.js é pesado e a extração de texto
 * de PDFs digitalizados (sem OCR) gera ruído. Mostramos uma mensagem
 * amigável pedindo conversão para .docx ou colagem do texto.
 */
export async function extractTextFromFile(file: File): Promise<string> {
  const name = file.name.toLowerCase()
  const isTxt = name.endsWith(".txt") || file.type.startsWith("text/")
  const isDocx = name.endsWith(".docx")
  const isDoc = name.endsWith(".doc") && !isDocx

  if (isTxt) {
    const text = await file.text()
    return text
  }

  if (isDocx) {
    try {
      // dynamic import — só baixa o pacote quando o advogado realmente
      // faz upload de .docx
      const mammoth = (await import("mammoth/mammoth.browser")) as {
        extractRawText: (input: {
          arrayBuffer: ArrayBuffer
        }) => Promise<{ value: string }>
      }
      const ab = await file.arrayBuffer()
      const r = await mammoth.extractRawText({ arrayBuffer: ab })
      return r.value ?? ""
    } catch (err) {
      console.error("[v0] style-extractor mammoth fail:", err)
      throw new Error(
        "Não consegui ler o .docx. Tente exportar como .txt ou colar o conteúdo manualmente.",
      )
    }
  }

  if (isDoc) {
    throw new Error(
      "O formato .doc legado não é suportado. Salve como .docx ou .txt e tente novamente.",
    )
  }

  if (name.endsWith(".pdf")) {
    throw new Error(
      "Por enquanto, importe a peça como .docx ou .txt. Para .pdf, abra o arquivo e cole o conteúdo na caixa de texto abaixo.",
    )
  }

  throw new Error(
    "Formato não suportado. Use .txt ou .docx, ou cole o trecho manualmente.",
  )
}
