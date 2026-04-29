/**
 * Parser de peças jurídicas brasileiras.
 *
 * Recebe o output bruto do Ross/Harvey (texto puro com leve markdown)
 * e classifica cada bloco semanticamente, para que os exportadores
 * (PDF/DOCX) possam aplicar a formatação correta de cada elemento.
 *
 * Padrão de saída tipado para que tanto o gerador HTML/print quanto
 * o gerador DOCX consumam a mesma árvore.
 */

export type LegalBlockKind =
  /** Endereçamento ao juízo. Caps, sem recuo, espaçamento maior abaixo. */
  | "address"
  /** Título principal da peça. Centralizado, negrito, maiúsculas. */
  | "title"
  /** Subseção (I — DOS FATOS, II — DO DIREITO, etc.). Negrito, alinhado à esquerda. */
  | "section"
  /** Parágrafo corpo. Justificado, recuo de 1ª linha de 2cm. */
  | "paragraph"
  /** Lista numerada / com bullets, alinhada à esquerda sem recuo. */
  | "list-item"
  /** Citação destacada (jurisprudência, doutrina). Recuo total + itálico. */
  | "quote"
  /** Fecho ("Termos em que pede deferimento"). Centralizado, sem recuo. */
  | "closing"
  /** Local e data ("São Paulo, 12 de março de 2026."). Centralizado. */
  | "date"
  /** Linha de assinatura (sublinhado para nome do advogado). Centralizado. */
  | "signature"
  /** Linha em branco / quebra. */
  | "spacer"

export interface LegalBlock {
  kind: LegalBlockKind
  /** Texto já limpo (sem **, __, etc.). */
  text: string
  /** Marcações inline (negrito, itálico) detectadas no texto original. */
  bold?: boolean
  italic?: boolean
}

/* ────────────────────────────────────────────────────────────────────── */
/* Helpers de classificação                                                */
/* ────────────────────────────────────────────────────────────────────── */

/** Remove marcações markdown inline preservando o conteúdo textual. */
function stripInlineMarkup(line: string): string {
  return line
    .replace(/\*\*(.+?)\*\*/g, "$1") // **negrito**
    .replace(/__(.+?)__/g, "$1") // __negrito__
    .replace(/\*(.+?)\*/g, "$1") // *itálico*
    .replace(/(?<!\w)_(.+?)_(?!\w)/g, "$1") // _itálico_
    .replace(/`(.+?)`/g, "$1") // `code`
    .replace(/^#+\s+/, "") // # heading
    .trim()
}

/** A linha original estava inteiramente envolta em ** ** (negrito total)? */
function isBoldedLine(raw: string): boolean {
  const trimmed = raw.trim()
  if (trimmed.length < 4) return false
  if (/^\*\*[^*]+\*\*$/.test(trimmed)) return true
  if (/^__[^_]+__$/.test(trimmed)) return true
  if (/^#+\s+/.test(trimmed)) return true
  return false
}

/** Linha quase toda em CAIXA ALTA (>=70% das letras são maiúsculas). */
function isUpperCaseLine(line: string): boolean {
  const letters = line.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, "")
  if (letters.length < 6) return false
  const upper = letters.replace(/[a-zà-öø-ÿ]/g, "")
  return upper.length / letters.length >= 0.7
}

/** Linha de endereçamento ao juízo? */
function isAddressLine(line: string): boolean {
  const upper = line.toUpperCase()
  return (
    /EXCELENT[ÍI]SSIMO/.test(upper) ||
    /EGR[ÉE]GIO/.test(upper) ||
    /COLENDA/.test(upper) ||
    /^A[OS]?\s+(JU[ÍI]ZO|TRIBUNAL|MERIT[ÍI]SSIMO)/.test(upper.trim()) ||
    /MERIT[ÍI]SSIMO\s+JU[ÍI]Z/.test(upper)
  )
}

/** Linha de subseção numerada (I, II, 1., 1.1, etc.)? */
function isSectionLine(line: string): boolean {
  const trimmed = line.trim()
  if (trimmed.length < 4 || trimmed.length > 110) return false
  // Romano: I —, II -, III –, IV.
  if (/^[IVXLCDM]+\s*[—–\-.)]\s+\S/.test(trimmed) && isUpperCaseLine(trimmed)) {
    return true
  }
  // Arábico: 1., 1.1., 2 —, 3)
  if (/^\d+(\.\d+)?\s*[—–\-.)]\s+\S/.test(trimmed) && isUpperCaseLine(trimmed)) {
    return true
  }
  // "DOS FATOS", "DO DIREITO" sem numeração
  if (
    isUpperCaseLine(trimmed) &&
    trimmed.length <= 60 &&
    /^(D[OAE]S?|SOBRE|QUANTO)\s+/.test(trimmed)
  ) {
    return true
  }
  return false
}

/** Fecho ("Termos em que pede deferimento", "P. deferimento", etc.)? */
function isClosingLine(line: string): boolean {
  const lower = line.toLowerCase()
  return (
    /termos em que.*pede deferimento/.test(lower) ||
    /pede.*deferimento/.test(lower) ||
    /^nestes termos/.test(lower) ||
    /^p\.\s*deferimento/.test(lower) ||
    /requer\s+(o\s+)?deferimento/.test(lower)
  )
}

/** Local e data ("São Paulo, 12 de março de 2026.")? */
function isDateLine(line: string): boolean {
  // Padrão: <Cidade>, <dia> de <mês> de <ano>.
  return /^[A-ZÁÉÍÓÚÂÊÔÃÕÇa-záéíóúâêôãõç]+(?:\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇa-záéíóúâêôãõç]+)*,\s*\d{1,2}\s+de\s+[a-zçãáéíóú]+\s+de\s+\d{4}\.?$/i.test(
    line.trim(),
  )
}

/** Linha de assinatura (underscores ou nome em CAIXA + OAB)? */
function isSignatureLine(line: string): boolean {
  const trimmed = line.trim()
  // Linha de underscores (placeholder de assinatura)
  if (/^_{4,}$/.test(trimmed)) return true
  // Linha "OAB/UF n°"
  if (/^OAB\s*\/?\s*[A-Z]{2,3}/i.test(trimmed)) return true
  if (/^Advogad[oa]\b/i.test(trimmed)) return true
  return false
}

/** Item de lista (1., 1.1., (a), -, *)? */
function isListItem(line: string): boolean {
  const trimmed = line.trim()
  if (/^[-•*]\s+\S/.test(trimmed)) return true
  if (/^\(?[a-z]\)\s+\S/i.test(trimmed)) return true
  // numerado curto: "1. Texto não maiúsculo"
  if (/^\d+\.\s+\S/.test(trimmed) && !isUpperCaseLine(trimmed)) return true
  return false
}

/** Citação (linha começando com > ou indentada)? */
function isQuote(line: string): boolean {
  return /^>\s+/.test(line) || /^\s{4,}\S/.test(line)
}

/* ────────────────────────────────────────────────────────────────────── */
/* Parser principal                                                        */
/* ────────────────────────────────────────────────────────────────────── */

export interface ParsedDocument {
  blocks: LegalBlock[]
  /** Título inferido (primeira linha em caps centralizada após endereçamento). */
  inferredTitle: string | null
}

export function parseLegalDocument(raw: string): ParsedDocument {
  const blocks: LegalBlock[] = []
  const lines = raw.replace(/\r\n/g, "\n").split("\n")

  let inferredTitle: string | null = null
  let foundFirstAddress = false

  for (let i = 0; i < lines.length; i++) {
    const original = lines[i]
    const trimmed = original.trim()

    // Linha em branco → spacer (compactando múltiplas)
    if (!trimmed) {
      const last = blocks[blocks.length - 1]
      if (last && last.kind !== "spacer") blocks.push({ kind: "spacer", text: "" })
      continue
    }

    // Separador horizontal markdown
    if (/^-{3,}$/.test(trimmed) || /^={3,}$/.test(trimmed)) {
      const last = blocks[blocks.length - 1]
      if (last && last.kind !== "spacer") blocks.push({ kind: "spacer", text: "" })
      continue
    }

    const cleaned = stripInlineMarkup(trimmed)
    if (!cleaned) continue

    const lineWasBolded = isBoldedLine(trimmed)

    // Endereçamento ao juízo
    if (isAddressLine(cleaned)) {
      blocks.push({ kind: "address", text: cleaned, bold: true })
      foundFirstAddress = true
      continue
    }

    // Local e data
    if (isDateLine(cleaned)) {
      blocks.push({ kind: "date", text: cleaned })
      continue
    }

    // Linha de assinatura
    if (isSignatureLine(cleaned)) {
      blocks.push({ kind: "signature", text: cleaned })
      continue
    }

    // Fecho
    if (isClosingLine(cleaned)) {
      blocks.push({ kind: "closing", text: cleaned })
      continue
    }

    // Subseção numerada (I — DOS FATOS) — checar antes do título
    if (isSectionLine(cleaned)) {
      blocks.push({ kind: "section", text: cleaned, bold: true })
      continue
    }

    // Título principal (caps total + estava em negrito + ainda não pegamos)
    if (
      isUpperCaseLine(cleaned) &&
      cleaned.length <= 110 &&
      (lineWasBolded || foundFirstAddress) &&
      !inferredTitle &&
      // não confundir endereçamento com título
      !isAddressLine(cleaned)
    ) {
      blocks.push({ kind: "title", text: cleaned, bold: true })
      inferredTitle = cleaned
      continue
    }

    // Outras linhas em caps total → tratar como subseção (negrito, esquerda)
    if (isUpperCaseLine(cleaned) && cleaned.length <= 90) {
      blocks.push({ kind: "section", text: cleaned, bold: true })
      continue
    }

    // Citação
    if (isQuote(original)) {
      blocks.push({
        kind: "quote",
        text: cleaned.replace(/^>\s*/, ""),
        italic: true,
      })
      continue
    }

    // Item de lista
    if (isListItem(cleaned)) {
      blocks.push({ kind: "list-item", text: cleaned })
      continue
    }

    // Default — parágrafo justificado com recuo de 1ª linha
    blocks.push({
      kind: "paragraph",
      text: cleaned,
      bold: lineWasBolded || undefined,
    })
  }

  // Limpa spacers nas pontas
  while (blocks.length && blocks[0].kind === "spacer") blocks.shift()
  while (blocks.length && blocks[blocks.length - 1].kind === "spacer") blocks.pop()

  return { blocks, inferredTitle }
}
