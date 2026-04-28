/**
 * Extrai um documento HTML válido do output potencialmente sujo de um LLM.
 *
 * Lida com 4 cenários comuns:
 *  1. Output limpo: começa com <!DOCTYPE html> e termina com </html>.
 *  2. Output com cerca markdown: ```html ... ``` envolvendo o HTML.
 *  3. Output com prosa antes/depois ("Aqui está seu site..." + HTML + "Espero...").
 *  4. Streaming parcial: HTML ainda está sendo gerado, sem </html> de fim.
 *
 * Retorna o HTML extraído ou string vazia caso nenhum HTML válido tenha
 * começado a chegar.
 */
export function extractHtml(raw: string): string {
  if (!raw) return ""

  // 1) Tenta extrair de cerca markdown ```html ... ```
  const fenceMatch = raw.match(/```(?:html)?\s*\n([\s\S]*?)```/i)
  if (fenceMatch) {
    const inner = fenceMatch[1].trim()
    if (/<!DOCTYPE\s+html/i.test(inner)) return inner
  }

  // 2) Procura o índice do <!DOCTYPE html
  const docTypeIdx = raw.search(/<!DOCTYPE\s+html/i)
  if (docTypeIdx === -1) {
    // Talvez o modelo abriu direto com <html>
    const htmlIdx = raw.search(/<html[\s>]/i)
    if (htmlIdx === -1) return ""
    return raw.slice(htmlIdx).trim()
  }

  let html = raw.slice(docTypeIdx)

  // 3) Se há cerca markdown depois do HTML completo, corta nela
  const closingFence = html.indexOf("\n```")
  if (closingFence !== -1) {
    html = html.slice(0, closingFence)
  }

  // 4) Se há </html>, corta logo após
  const endIdx = html.search(/<\/html>/i)
  if (endIdx !== -1) {
    return html.slice(0, endIdx + "</html>".length).trim()
  }

  return html.trim()
}

/**
 * Verifica se o HTML está suficientemente completo para preview seguro.
 * Critério: já tem <body> aberto.
 */
export function isPreviewable(html: string): boolean {
  return /<body[\s>]/i.test(html)
}

/**
 * Extrai o título do <title> ou retorna fallback.
 */
export function extractTitle(html: string, fallback: string): string {
  const m = html.match(/<title>([^<]*)<\/title>/i)
  if (m && m[1].trim()) return m[1].trim()
  return fallback
}

/**
 * Conta linhas, kilobytes e estima quantas seções foram geradas.
 */
export function getSiteStats(html: string): {
  lines: number
  kb: number
  sections: number
} {
  if (!html) return { lines: 0, kb: 0, sections: 0 }
  const lines = html.split("\n").length
  const kb = Math.round((new Blob([html]).size / 1024) * 10) / 10
  const sections = (html.match(/<section[\s>]/gi) ?? []).length
  return { lines, kb, sections }
}
