/**
 * SAUL — Verificação anti-alucinação.
 *
 * Toda citação produzida pelo modelo (audio_excerpt, document_excerpt, excerpt)
 * é confrontada com a FONTE REAL (transcrição ou documento). Se o trecho
 * não puder ser localizado na fonte, o item é descartado — garantindo que
 * nenhuma análise tática se apoie em conteúdo inventado.
 *
 * Estratégia:
 *  1. Normalização (lowercase, sem acentos, colapso de espaços, pontuação
 *     reduzida). Modelos costumam reformular um pouco; comparar literal
 *     gera falsos negativos.
 *  2. Tentativa exata. Se falhar, fallback de "n-grama de palavras":
 *     tokeniza e procura uma janela contígua de 70% das palavras do trecho
 *     (mín. 4) na fonte. Detecta paráfrases preservando ancoragem real.
 */

export type Source = {
  name: string
  /** Texto bruto (transcrição completa ou conteúdo do documento). */
  content: string
}

/* --------------------------- normalização ---------------------------- */

const PUNCT_RE = /[\.,;:!\?\-—_"'`´~^()\[\]\{\}<>«»“”‘’…/\\|@#$%&*+=]/g

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(PUNCT_RE, " ")
    .replace(/\s+/g, " ")
    .trim()
}

function tokens(s: string): string[] {
  return normalize(s).split(" ").filter((t) => t.length > 1)
}

/* ----------------------- matching de trechos ------------------------ */

/**
 * Tenta localizar `excerpt` em `source`. Retorna true se:
 *  - normalize(excerpt) é substring de normalize(source), OU
 *  - existe uma janela de >=70% das palavras de excerpt como subsequência
 *    contígua nos tokens da source (lida com paráfrases curtas).
 *
 * Trechos com menos de 3 palavras úteis são tratados como inválidos
 * (muito curtos para servir de evidência), exceto se forem citados
 * literalmente entre aspas e existirem na source.
 */
export function citationFoundIn(excerpt: string, source: string): boolean {
  if (!excerpt || !source) return false

  const ne = normalize(excerpt)
  const ns = normalize(source)

  if (ne.length < 4) return false

  // Match exato após normalização — caso mais comum.
  if (ns.includes(ne)) return true

  const exTokens = tokens(excerpt)
  const srcTokens = tokens(source)
  if (exTokens.length < 3 || srcTokens.length < 3) return false

  // Janela deslizante: aceita se a maioria das palavras do trecho
  // aparecem em ordem dentro de uma janela do mesmo tamanho.
  const windowSize = exTokens.length
  const minHits = Math.max(3, Math.floor(windowSize * 0.7))

  for (let i = 0; i + windowSize <= srcTokens.length; i++) {
    let hits = 0
    let exIdx = 0
    for (let j = 0; j < windowSize; j++) {
      if (exIdx >= exTokens.length) break
      if (srcTokens[i + j] === exTokens[exIdx]) {
        hits++
        exIdx++
      }
    }
    if (hits >= minHits) return true
  }

  return false
}

/* --------------------------- builders ------------------------------- */

/**
 * Concatena fontes por categoria — usado pelo analisador para verificar:
 *  - audio_excerpt → contra a transcrição
 *  - document_excerpt → contra o documento referenciado (ou qualquer um, fallback)
 *  - excerpt (hesitations/lie_alerts/heatmap) → contra a transcrição
 */
export function buildDocumentIndex(sources: Source[]): {
  byName: Map<string, string>
  combined: string
} {
  const byName = new Map<string, string>()
  for (const s of sources) {
    if (s.name) byName.set(s.name.trim(), s.content)
  }
  const combined = sources.map((s) => s.content).join("\n\n")
  return { byName, combined }
}

/**
 * Procura `excerpt` em uma referência específica primeiro; se a referência
 * não existir ou não bater, faz fallback para qualquer documento. Util
 * porque o modelo às vezes erra o nome exato do doc mas o conteúdo é real.
 */
export function citationFoundInDocs(
  excerpt: string,
  reference: string | undefined,
  index: { byName: Map<string, string>; combined: string },
): { found: boolean; matchedDoc?: string } {
  if (!excerpt) return { found: false }

  // Tentativa 1: documento referenciado pelo modelo.
  if (reference && reference !== "-") {
    const exact = index.byName.get(reference.trim())
    if (exact && citationFoundIn(excerpt, exact)) {
      return { found: true, matchedDoc: reference.trim() }
    }
    // Match parcial pelo nome (modelo às vezes encurta nomes).
    for (const [name, content] of index.byName.entries()) {
      const nref = normalize(reference)
      const nname = normalize(name)
      if (
        (nname.includes(nref) || nref.includes(nname)) &&
        citationFoundIn(excerpt, content)
      ) {
        return { found: true, matchedDoc: name }
      }
    }
  }

  // Tentativa 2: combinado de todos os docs.
  if (citationFoundIn(excerpt, index.combined)) {
    return { found: true }
  }

  return { found: false }
}
