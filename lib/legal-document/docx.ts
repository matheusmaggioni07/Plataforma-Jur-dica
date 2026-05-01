/**
 * Gerador de Microsoft Word (.docx) jurídico brasileiro.
 *
 * Usa o package `docx` (https://docx.js.org) para emitir um arquivo
 * .docx VERDADEIRO (Office Open XML), aceito por Word desktop, Word
 * Online, Google Docs, LibreOffice, Pages — sem qualquer renderização
 * frágil baseada em HTML.
 *
 * Padrão aplicado:
 *   Papel A4 (11906×16838 twips)
 *   Margens 3-2-2-3 cm (1701-1134-1134-1701 twips)
 *   Times New Roman, 12pt (24 half-points)
 *   Espaçamento 1,5 (line: 360, lineRule: AUTO)
 *   Justificado, recuo 1ª linha 2cm (1134 twips)
 *   Cor preta (#000000)
 */

import {
  AlignmentType,
  Document,
  HeadingLevel,
  LineRuleType,
  Packer,
  Paragraph,
  TextRun,
} from "docx"
import { parseLegalDocument, type LegalBlock } from "./parser"

const FONT = "Times New Roman"
const SIZE_BODY = 24 // 12pt em half-points
const SIZE_TITLE = 28 // 14pt
const LINE_15 = 360 // 1,5 espaço (em twentieths of a point)

/** Conversão cm → twips (1 cm = 567 twips). */
function cm(value: number): number {
  return Math.round(value * 567)
}

function buildRun(text: string, bold = false, italic = false): TextRun {
  return new TextRun({
    text,
    font: FONT,
    size: SIZE_BODY,
    color: "000000",
    bold,
    italics: italic,
  })
}

function blockToParagraph(block: LegalBlock): Paragraph | null {
  switch (block.kind) {
    case "title":
      return new Paragraph({
        heading: HeadingLevel.HEADING_1,
        alignment: AlignmentType.CENTER,
        spacing: { before: 360, after: 360, line: LINE_15, lineRule: LineRuleType.AUTO },
        children: [
          new TextRun({
            text: block.text.toUpperCase(),
            font: FONT,
            size: SIZE_TITLE,
            bold: true,
            color: "000000",
          }),
        ],
      })

    case "address":
      return new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { after: 480, line: LINE_15, lineRule: LineRuleType.AUTO },
        children: [buildRun(block.text.toUpperCase(), true)],
      })

    case "section":
      return new Paragraph({
        heading: HeadingLevel.HEADING_2,
        alignment: AlignmentType.LEFT,
        spacing: { before: 240, after: 120, line: LINE_15, lineRule: LineRuleType.AUTO },
        children: [
          new TextRun({
            text: block.text.toUpperCase(),
            font: FONT,
            size: SIZE_BODY,
            bold: true,
            color: "000000",
          }),
        ],
      })

    case "paragraph":
      return new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        indent: { firstLine: cm(2) },
        spacing: { after: 120, line: LINE_15, lineRule: LineRuleType.AUTO },
        children: [buildRun(block.text, block.bold)],
      })

    case "list-item":
      return new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        indent: { left: cm(1) },
        spacing: { after: 80, line: LINE_15, lineRule: LineRuleType.AUTO },
        children: [buildRun(block.text)],
      })

    case "quote":
      return new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        indent: { left: cm(4) },
        spacing: { before: 120, after: 120, line: 240, lineRule: LineRuleType.AUTO },
        children: [
          new TextRun({
            text: block.text,
            font: FONT,
            size: 20, // 10pt
            italics: true,
            color: "000000",
          }),
        ],
      })

    case "juris":
      // Ementa de acórdão — formatação canônica forense brasileira:
      // CAPS justificado, recuo esquerdo 4cm, fonte 10pt, sem itálico.
      // Igual ao padrão JurídicoAI / Word.
      return new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        indent: { left: cm(4) },
        spacing: { before: 120, after: 60, line: 240, lineRule: LineRuleType.AUTO },
        children: [
          new TextRun({
            text: block.text.toUpperCase(),
            font: FONT,
            size: 20, // 10pt
            color: "000000",
          }),
        ],
      })

    case "juris-meta":
      // Linha de metadados (Tribunal, Nº processo, Relator, julgamento)
      // — segue o recuo da ementa, fonte 10pt, levemente abaixo.
      return new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        indent: { left: cm(4) },
        spacing: { before: 0, after: 240, line: 240, lineRule: LineRuleType.AUTO },
        children: [
          new TextRun({
            text: `(${block.text})`,
            font: FONT,
            size: 20, // 10pt
            color: "000000",
          }),
        ],
      })

    case "closing":
      return new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 720, after: 120, line: LINE_15, lineRule: LineRuleType.AUTO },
        children: [buildRun(block.text)],
      })

    case "date":
      return new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 360, after: 720, line: LINE_15, lineRule: LineRuleType.AUTO },
        children: [buildRun(block.text)],
      })

    case "signature":
      return new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { line: LINE_15, lineRule: LineRuleType.AUTO },
        children: [buildRun(block.text)],
      })

    case "spacer":
      return new Paragraph({
        spacing: { line: LINE_15, lineRule: LineRuleType.AUTO },
        children: [new TextRun({ text: "" })],
      })

    default:
      return null
  }
}

export interface DocxOptions {
  title: string
  content: string
}

/**
 * Constrói o Blob .docx pronto para download. Pode ser anexado em um
 * <a href={url} download={...}> ou alimentado em um File API.
 */
export async function buildLegalDocx({ title, content }: DocxOptions): Promise<Blob> {
  const { blocks } = parseLegalDocument(content)

  const paragraphs = blocks
    .map(blockToParagraph)
    .filter((p): p is Paragraph => p !== null)

  // Garante ao menos um parágrafo (Word exige seção não-vazia).
  if (paragraphs.length === 0) {
    paragraphs.push(new Paragraph({ children: [buildRun("")] }))
  }

  const doc = new Document({
    creator: "Specter",
    title,
    description: "Peça jurídica gerada pelo Specter (Ross / Harvey).",
    styles: {
      default: {
        document: {
          run: { font: FONT, size: SIZE_BODY, color: "000000" },
          paragraph: {
            spacing: { line: LINE_15, lineRule: LineRuleType.AUTO },
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 }, // A4 em twips
            margin: {
              top: cm(3),
              right: cm(2),
              bottom: cm(2),
              left: cm(3),
            },
          },
        },
        children: paragraphs,
      },
    ],
  })

  return Packer.toBlob(doc)
}

/**
 * Atalho para baixar diretamente o .docx no navegador.
 */
export async function downloadLegalDocx(options: DocxOptions, filename: string) {
  const blob = await buildLegalDocx(options)
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename.endsWith(".docx") ? filename : `${filename}.docx`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
