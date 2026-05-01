/**
 * Gerador de PDF jurídico via diálogo de impressão do navegador.
 *
 * Por que window.print()?
 *   1. Nativo, zero dependência, qualidade tipográfica máxima.
 *   2. O usuário escolhe "Salvar como PDF" no diálogo do SO/navegador.
 *   3. Suporte total a CSS @page (A4 + margens jurídicas brasileiras).
 *   4. Mantém hifenização, kerning e ligaduras do Times New Roman.
 *
 * Padrão aplicado: ABNT NBR 14724 + costume forense brasileiro.
 *   Papel A4 · margens 3-2-2-3 cm · Times New Roman 12pt
 *   Espaçamento 1,5 · Justificado · Recuo 1ª linha 2cm · Cor #000
 */

import { parseLegalDocument, type LegalBlock } from "./parser"

export interface PrintOptions {
  /** Título da peça exibido no <title> da janela (vira nome sugerido do PDF). */
  title: string
  /** Conteúdo bruto vindo do Ross/Harvey. */
  content: string
}

/* Escapa para HTML preservando aspas tipográficas. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;")
}

function blockToHtml(block: LegalBlock): string {
  const safe = escapeHtml(block.text)
  switch (block.kind) {
    case "address":
      return `<p class="address"><strong>${safe}</strong></p>`
    case "title":
      return `<h1 class="doc-title">${safe}</h1>`
    case "section":
      return `<h2 class="doc-section">${safe}</h2>`
    case "paragraph":
      return block.bold
        ? `<p class="doc-paragraph"><strong>${safe}</strong></p>`
        : `<p class="doc-paragraph">${safe}</p>`
    case "list-item":
      return `<p class="doc-list">${safe}</p>`
    case "quote":
      return `<p class="doc-quote"><em>${safe}</em></p>`
    case "juris":
      return `<p class="doc-juris">${safe.toUpperCase()}</p>`
    case "juris-meta":
      return `<p class="doc-juris-meta">(${safe})</p>`
    case "closing":
      return `<p class="doc-closing">${safe}</p>`
    case "date":
      return `<p class="doc-date">${safe}</p>`
    case "signature":
      return `<p class="doc-signature">${safe}</p>`
    case "spacer":
      return `<p class="doc-spacer">&nbsp;</p>`
    default:
      return ""
  }
}

function buildHtml({ title, content }: PrintOptions): string {
  const { blocks } = parseLegalDocument(content)
  const body = blocks.map(blockToHtml).join("\n")

  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  /* Padrão jurídico brasileiro — ABNT NBR 14724 + costume forense. */
  @page {
    size: A4;
    margin: 3cm 2cm 2cm 3cm;
  }

  * {
    box-sizing: border-box;
  }

  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff;
    color: #000000;
  }

  body {
    font-family: "Times New Roman", "Liberation Serif", Times, serif;
    font-size: 12pt;
    line-height: 1.5;
    text-align: justify;
    text-justify: inter-word;
    hyphens: auto;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  /* Container que reproduz a página A4 na visualização em tela. */
  .page {
    max-width: 17cm;       /* A4 menos margens horizontais */
    margin: 0 auto;
    padding: 1cm 0;
  }

  /* Endereçamento ao juízo */
  .address {
    margin: 0 0 36pt 0;
    text-align: justify;
    text-indent: 0;
    font-weight: bold;
    text-transform: uppercase;
  }

  /* Título principal da peça */
  .doc-title {
    margin: 24pt 0 24pt 0;
    font-size: 14pt;
    font-weight: bold;
    text-align: center;
    text-transform: uppercase;
    letter-spacing: 0.02em;
    page-break-after: avoid;
  }

  /* Subseções: I — DOS FATOS, II — DO DIREITO */
  .doc-section {
    margin: 18pt 0 6pt 0;
    font-size: 12pt;
    font-weight: bold;
    text-align: left;
    text-transform: uppercase;
    text-indent: 0;
    page-break-after: avoid;
  }

  /* Parágrafo corpo — recuo 1ª linha 2cm, justificado */
  .doc-paragraph {
    margin: 0 0 6pt 0;
    text-indent: 2cm;
    text-align: justify;
    orphans: 3;
    widows: 3;
  }

  /* Itens de lista — sem recuo de parágrafo */
  .doc-list {
    margin: 0 0 4pt 1cm;
    text-indent: 0;
    text-align: justify;
  }

  /* Citação destacada (doutrina, lei) */
  .doc-quote {
    margin: 8pt 0 8pt 4cm;
    text-indent: 0;
    text-align: justify;
    font-size: 10pt;
    line-height: 1.2;
  }

  /* Ementa de jurisprudência — formato canônico forense brasileiro:
     CAPS justificado, recuo 4cm, fonte 10pt, sem itálico. */
  .doc-juris {
    margin: 8pt 0 2pt 4cm;
    text-indent: 0;
    text-align: justify;
    font-size: 10pt;
    line-height: 1.2;
    text-transform: uppercase;
    letter-spacing: 0.005em;
  }

  /* Linha de metadados do acórdão (Tribunal · Processo · Relator · j.) */
  .doc-juris-meta {
    margin: 0 0 12pt 4cm;
    text-indent: 0;
    text-align: justify;
    font-size: 10pt;
    line-height: 1.2;
  }

  /* Fecho ("Termos em que pede deferimento.") */
  .doc-closing {
    margin: 36pt 0 6pt 0;
    text-align: center;
    text-indent: 0;
    page-break-before: avoid;
  }

  /* Local e data */
  .doc-date {
    margin: 18pt 0 36pt 0;
    text-align: center;
    text-indent: 0;
  }

  /* Linha de assinatura */
  .doc-signature {
    margin: 0;
    text-align: center;
    text-indent: 0;
  }

  .doc-spacer {
    margin: 0;
    height: 12pt;
    line-height: 12pt;
  }

  /* Bloqueia quebras feias */
  h1, h2 { page-break-after: avoid; }
  p { page-break-inside: avoid; }

  /* Em modo print esconde os controles flutuantes (auto-print). */
  @media print {
    .page { padding: 0; }
  }
</style>
</head>
<body>
  <main class="page">
${body}
  </main>
  <script>
    // Auto-dispara o diálogo de impressão para o usuário escolher
    // "Salvar como PDF". Pequeno delay para garantir layout pronto.
    window.addEventListener("load", function () {
      setTimeout(function () {
        try { window.focus(); window.print(); } catch (e) {}
      }, 150);
    });
    // Fecha a janela depois que o usuário cancela ou conclui o print.
    window.onafterprint = function () {
      setTimeout(function () { window.close(); }, 200);
    };
  </script>
</body>
</html>`
}

/**
 * Abre uma janela popup com o documento formatado e dispara o
 * diálogo de impressão (que oferece "Salvar como PDF").
 */
export function printLegalDocument(options: PrintOptions): boolean {
  if (typeof window === "undefined") return false
  const html = buildHtml(options)
  const win = window.open("", "_blank", "width=900,height=1200")
  if (!win) return false
  win.document.open()
  win.document.write(html)
  win.document.close()
  return true
}
