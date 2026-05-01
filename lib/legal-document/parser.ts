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
  /** Citação destacada (doutrina, decisão). Recuo total + itálico. */
  | "quote"
  /**
   * Ementa de jurisprudência (acórdão). CAPS justificado, recuo 4 cm,
   * fonte 10pt — formato canônico do JurídicoAI / praxe forense brasileira.
   */
  | "juris"
  /**
   * Linha de metadados de jurisprudência (Tribunal, Nº processo, Relator,
   * data de julgamento). Renderizada logo abaixo da ementa, em fonte menor.
   */
  | "juris-meta"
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
  /** Para `juris-meta`: link clicável da fonte oficial. */
  link?: string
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

/**
 * Ementa de jurisprudência? Heurística forte para distinguir o acórdão
 * citado da quote genérica (doutrina, lei comentada, etc.).
 *
 * Reconhece quando o texto da quote é predominantemente CAPS (>= 60% das
 * letras) E contém termos canônicos de acórdão (APELAÇÃO, RECURSO, REsp,
 * HC, MS, AGRAVO, RE, ED, EI, EDcl, RECURSO ESPECIAL, AGRAVO INTERNO).
 */
function isJurisprudenceEmenta(text: string): boolean {
  const stripped = text.replace(/^>\s*/, "").replace(/^["“]/, "").trim()
  if (stripped.length < 40) return false

  const letters = stripped.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, "")
  if (letters.length < 30) return false
  const upper = letters.replace(/[a-zà-öø-ÿ]/g, "")
  const upperRatio = upper.length / letters.length
  if (upperRatio < 0.55) return false

  const upperText = stripped.toUpperCase()
  return /\b(APELA[ÇC][ÃA]O|RECURSO|AGRAVO|EMENTA|AC[ÓO]RD[ÃA]O|RESP\.?\b|REsp|HABEAS\s+CORPUS|MANDADO\s+DE\s+SEGURAN[ÇC]A|EMBARGOS\b|REEXAME|CONFLITO\s+DE\s+COMPET[ÊE]NCIA|ADIN?\b|ADC|ADO|ADPF|RE\b|REC\b|AI\b)/.test(
    upperText,
  )
}

/**
 * Linha de metadados de jurisprudência? Reconhece padrões como:
 *   "(Apelação Cível Nº ... CÂMARA CÍVEL, Tribunal de Justiça ... Julgado em ...)"
 *   "(TJSE, 0006899-04.2024.8.25.0001, Julgado em: 04/07/2025)"
 *   "(STJ, REsp 1.234.567/SP, Rel. Min. ..., j. 12/03/2024 — disponível em: https://...)"
 */
function isJurisprudenceMeta(text: string): boolean {
  const t = text.trim()
  if (!/^[(\[]/.test(t) && !/^>\s*[(\[]/.test(t)) return false
  const inner = t.replace(/^>\s*/, "")
  return (
    /\b(?:Tribunal|TJ[A-Z]{2}|STJ|STF|TST|TRF\d?|TRT\d{1,2}|TRE\b)/i.test(
      inner,
    ) ||
    /\b(?:Apela[çc][ãa]o|REsp|HC|MS|AgRg|AgInt|RE\s|RHC)/.test(inner) ||
    /\b(?:Julgado\s+em|j\.\s*\d{1,2}\/\d{1,2}\/\d{4}|Rel(?:atora?)?\.?\s*Min)/i.test(
      inner,
    ) ||
    /dispon[íi]vel\s+em:/i.test(inner)
  )
}

/** Extrai o link `https://…` da linha de meta para o renderer clicar. */
function extractMetaLink(text: string): string | undefined {
  const m = text.match(/https?:\/\/[^\s)\]]+/i)
  return m ? m[0] : undefined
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

    // Citação — pode ser ementa de jurisprudência, meta de jurisprudência
    // ou quote genérica (doutrina, lei comentada).
    if (isQuote(original)) {
      const stripped = cleaned.replace(/^>\s*/, "").replace(/^["“](.+?)["”]?$/, "$1").trim()

      // Linha de metadados (Tribunal, processo, julgamento, link)
      if (isJurisprudenceMeta(cleaned)) {
        const link = extractMetaLink(cleaned)
        // Limpa parênteses externos e prefixo "disponível em" para o render
        const metaText = stripped
          .replace(/^[(\[]\s*/, "")
          .replace(/\s*[)\]]\s*$/, "")
          .replace(/\s*—?\s*dispon[íi]vel\s+em:\s*https?:\/\/\S+\s*$/i, "")
          .trim()
        blocks.push({
          kind: "juris-meta",
          text: metaText,
          link,
        })
        continue
      }

      // Ementa de acórdão (CAPS justificada, recuo 4cm, fonte 10pt)
      if (isJurisprudenceEmenta(stripped)) {
        blocks.push({
          kind: "juris",
          text: stripped,
        })
        continue
      }

      // Quote genérica (doutrina, lei comentada — itálico)
      blocks.push({
        kind: "quote",
        text: stripped,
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
