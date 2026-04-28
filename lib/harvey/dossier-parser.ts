/**
 * Parser do Dashboard de Combate.
 *
 *  O endpoint /api/harvey/dossier devolve um texto estruturado por marcadores
 *  literais ═══ STATUS ═══, ═══ DNA ═══, etc. Este helper fatia o stream
 *  bruto em seções nomeadas, tolerante a stream parcial (a UI pode renderizar
 *  cards conforme o conteúdo chega).
 */

export type DossierSectionId =
  | "status"
  | "dna"
  | "ritmo"
  | "rigor"
  | "manias"
  | "academico"
  | "recomendacao"

export interface DossierSection {
  id: DossierSectionId
  label: string
  content: string
}

const SECTION_ORDER: { id: DossierSectionId; label: string; aliases: string[] }[] = [
  { id: "status", label: "Status", aliases: ["STATUS"] },
  { id: "dna", label: "DNA Decisório", aliases: ["DNA"] },
  { id: "ritmo", label: "Ritmo do Gabinete", aliases: ["RITMO"] },
  { id: "rigor", label: "Termômetro de Rigor", aliases: ["RIGOR"] },
  { id: "manias", label: "Manias Processuais", aliases: ["MANIAS"] },
  { id: "academico", label: "Conexões Acadêmicas", aliases: ["ACADÊMICO", "ACADEMICO"] },
  {
    id: "recomendacao",
    label: "Recomendação Tática",
    aliases: ["RECOMENDAÇÃO", "RECOMENDACAO"],
  },
]

/**
 * Encontra todas as seções marcadas com ═══ NOME ═══ no texto.
 * Aceita variações: ═══, ===, com ou sem acentos, com ou sem espaços extras.
 * Robusto a stream parcial: corta a última seção no fim do texto disponível.
 */
export function parseDossier(raw: string): DossierSection[] {
  if (!raw || !raw.trim()) return []

  // Regex que casa "═══ NOME ═══", "=== NOME ===", "### NOME ###", "**NOME**"
  // ou apenas a palavra-chave seguida de dois-pontos no início da linha.
  // Aceita acentos (À-ÿ) e nomes com até 2 palavras ("DNA DECISÓRIO").
  // Modelos free frequentemente trocam o delimitador — tolerância evita
  // cards vazios.
  const headerRe =
    /(?:^|\n)\s*(?:(?:═{2,}|={2,}|#{2,}|\*{2,})\s*([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ\s]{1,32})\s*(?:═{2,}|={2,}|#{2,}|\*{2,})|([A-ZÀ-Ÿ][A-ZÀ-Ÿ\s]{1,32}):)\s*\n/g

  const matches: { name: string; start: number; end: number }[] = []
  let m: RegExpExecArray | null
  while ((m = headerRe.exec(raw)) !== null) {
    const captured = (m[1] || m[2] || "").trim().toUpperCase()
    if (!captured) continue
    matches.push({
      name: captured,
      start: m.index,
      end: m.index + m[0].length,
    })
  }

  if (matches.length === 0) return []

  const sections: DossierSection[] = []
  for (let i = 0; i < matches.length; i++) {
    const cur = matches[i]
    const next = matches[i + 1]
    // Match tolerante: aceita "DNA", "DNA DECISÓRIO", "DASHBOARD DNA" etc.
    // Como o stream pode dar "DNA DECISÓRIO" e nosso alias é só "DNA",
    // testamos por inclusão de qualquer alias dentro do capturado.
    const def = SECTION_ORDER.find((s) =>
      s.aliases.some((alias) => cur.name.includes(alias)),
    )
    if (!def) continue
    // Evita capturar o mesmo def duas vezes (ex.: stream parcial onde o
    // modelo repetiu o cabeçalho ao final).
    if (sections.some((existing) => existing.id === def.id)) continue

    const sliceStart = cur.end
    const sliceEnd = next ? next.start : raw.length
    const content = raw.slice(sliceStart, sliceEnd).trim()

    sections.push({ id: def.id, label: def.label, content })
  }

  return sections
}

/** Lista de seções esperadas (úteis para skeleton/loading state). */
export const DOSSIER_SECTIONS_META = SECTION_ORDER.map((s) => ({
  id: s.id,
  label: s.label,
}))
