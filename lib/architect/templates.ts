/**
 * ============================================================================
 *  Architect — Catálogo de templates premium para escritórios de advocacia
 * ============================================================================
 *
 *  Cada template define:
 *   - Identidade visual (paleta, tipografia, "vibe" de referência)
 *   - System prompt cirúrgico que orienta o modelo a gerar HTML autocontido
 *   - Bloco de regras técnicas (Tailwind via CDN, fontes Google, lucide,
 *     estrutura semântica obrigatória, SEO, JSON-LD LegalService).
 *
 *  Estratégia de stack: HTML único autocontido via CDNs públicas, sem build
 *  step. Um escritório de advocacia faz upload do .html em qualquer hospedagem
 *  (Hostinger, Vercel static, Cloudflare Pages) e está no ar em 30 segundos.
 * ============================================================================
 */

export type TemplateId =
  | "boutique-classic"
  | "litigation-power"
  | "tech-forward"
  | "traditional-authority"

export interface ArchitectTemplate {
  id: TemplateId
  label: string
  tagline: string
  description: string
  palette: {
    primary: string
    accent: string
    surface: string
    ink: string
    muted: string
  }
  paletteLabel: string
  fonts: { display: string; body: string }
  vibe: string
  /** Cor representativa para a thumbnail no seletor visual. */
  swatch: string
}

export const TEMPLATES: ArchitectTemplate[] = [
  {
    id: "boutique-classic",
    label: "Boutique Clássico",
    tagline: "Atemporal · serifado · ouro velho",
    description:
      "Cream profundo, dourado calibrado e Fraunces como signature. Banca boutique de alto valor agregado.",
    palette: {
      primary: "#B8893A", // ouro velho
      accent: "#1A1714", // tinta nanquim
      surface: "#F5EFE3", // cream
      ink: "#0E0C0A",
      muted: "#6B6258",
    },
    paletteLabel: "Cream · Ink · Gold",
    fonts: { display: "Fraunces", body: "Inter" },
    vibe: "Cravath meets Pinault — luxo silencioso",
    swatch: "#B8893A",
  },
  {
    id: "litigation-power",
    label: "Litigation Power",
    tagline: "Agressivo · alta voltagem · combativo",
    description:
      "Ink absoluto com vermelho-sangue como centelha. Para bancas de litígio agressivo e crises corporativas.",
    palette: {
      primary: "#C8102E", // vermelho cardinal
      accent: "#F5F1E8", // cream contraste
      surface: "#0A0908", // ink
      ink: "#F5F1E8",
      muted: "#9A8F84",
    },
    paletteLabel: "Ink · Crimson · Bone",
    fonts: { display: "Anton", body: "Inter" },
    vibe: "Sullivan & Cromwell em modo guerra",
    swatch: "#C8102E",
  },
  {
    id: "tech-forward",
    label: "Tech Forward",
    tagline: "Moderno · geométrico · advocacia 5.0",
    description:
      "Branco cirúrgico com azul elétrico e mono nas métricas. Bancas que combinam direito com dados, IA e startups.",
    palette: {
      primary: "#1E3AFF", // azul elétrico
      accent: "#0A0A0F", // grafite
      surface: "#FAFAFB", // off-white
      ink: "#0A0A0F",
      muted: "#5C5F6B",
    },
    paletteLabel: "Off-white · Electric · Graphite",
    fonts: { display: "Geist", body: "Geist" },
    vibe: "Wilson Sonsini meets Linear",
    swatch: "#1E3AFF",
  },
  {
    id: "traditional-authority",
    label: "Tradição & Autoridade",
    tagline: "Conservador · marinho · institucional",
    description:
      "Azul marinho profundo com bordô e marfim. Para bancas de décadas, full-service, com tradição reconhecida.",
    palette: {
      primary: "#0F2F5C", // marinho profundo
      accent: "#7A1F2B", // bordô
      surface: "#FAF7F0", // marfim
      ink: "#0A1A2E",
      muted: "#5A6478",
    },
    paletteLabel: "Marfim · Marinho · Bordô",
    fonts: { display: "Playfair Display", body: "Source Sans 3" },
    vibe: "Pinheiro Neto / Mattos Filho clássico",
    swatch: "#0F2F5C",
  },
]

export function getTemplate(id: string): ArchitectTemplate {
  return TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0]
}

/* ============================ Prompt builder ============================= */

export interface ArchitectInput {
  firmName: string
  areas: string
  tone: string
  audience: string
  edge: string
  templateId: TemplateId
  includeTeam: boolean
  includeTestimonials: boolean
  contactEmail?: string
  contactPhone?: string
  contactCity?: string
}

export function buildSystemPrompt(template: ArchitectTemplate): string {
  const p = template.palette
  return `Você é "Architect", o gerador de sites institucionais da Better Call AI.
Sua única e exclusiva missão é gerar UM ARQUIVO HTML COMPLETO, AUTOCONTIDO E PRONTO PARA PUBLICAÇÃO de um site institucional de escritório de advocacia.

REGRAS DE OUTPUT (NÃO NEGOCIÁVEIS):
1. Sua resposta DEVE começar exatamente com \`<!DOCTYPE html>\` e terminar exatamente com \`</html>\`.
2. NÃO use cercas markdown (\`\`\`html ... \`\`\`). NÃO escreva NENHUM texto antes ou depois do HTML.
3. NÃO escreva explicações, comentários introdutórios ou conclusões.
4. O arquivo deve funcionar perfeitamente abrindo direto no navegador, sem build step.

STACK TÉCNICA OBRIGATÓRIA:
- HTML5 semântico (use header, main, section com aria-labelledby, article, footer).
- Tailwind CSS via CDN: \`<script src="https://cdn.tailwindcss.com"></script>\`.
- Configure o Tailwind via \`tailwind.config = { theme: { extend: { colors, fontFamily, ... } } }\` em <script> ANTES de qualquer classe ser usada.
- Google Fonts via <link>: display=${template.fonts.display.replace(/ /g, "+")}, body=${template.fonts.body.replace(/ /g, "+")}.
- Ícones: Lucide via \`<script src="https://unpkg.com/lucide@latest"></script>\` + \`lucide.createIcons()\` no final.
- Imagens: use placeholders REAIS de \`https://images.unsplash.com/\` (curated) ou \`https://picsum.photos/seed/...\` — NUNCA invente URLs quebradas.

IDENTIDADE VISUAL DESTE TEMPLATE — "${template.label}" (${template.vibe}):
- Cor primária: ${p.primary}
- Cor de acento: ${p.accent}
- Cor de superfície (background principal): ${p.surface}
- Cor de tinta (texto): ${p.ink}
- Cor mutada (texto secundário): ${p.muted}
- Fonte de display (títulos): ${template.fonts.display}
- Fonte de corpo: ${template.fonts.body}

ESTRUTURA OBRIGATÓRIA DO SITE (em ordem, todas as seções presentes):

1. <head>:
   - <meta charset="UTF-8"> + <meta name="viewport"...>
   - <title> com 50-60 chars (nome da banca + posicionamento)
   - <meta name="description"> com 140-160 chars
   - Open Graph completo (og:title, og:description, og:type=website, og:image)
   - JSON-LD schema.org/LegalService completo (name, description, areaServed, address opcional, url, telephone)
   - Imports Tailwind, Google Fonts, Lucide
   - <script>tailwind.config = {...}</script> com extends de cores e fontes
   - <style> com utilitários customizados se necessário (smooth-scroll, fade-in, etc.)

2. <header> fixo no topo (sticky), com backdrop-blur sutil:
   - Logo textual (use o nome da banca em Display font, com inicial em primary)
   - Nav inline com 4-5 âncoras (Sobre, Áreas, Equipe se incluir, Casos, Contato)
   - CTA primário "Agendar reunião" no canto direito

3. Hero full-screen (min-h-[92vh]), grid 12-col em desktop:
   - Eyebrow uppercase com tracking wide (ex: "ADVOCACIA EMPRESARIAL · DESDE 1998")
   - H1 gigantesco (text-6xl md:text-7xl lg:text-8xl) com tagline da banca, com palavra-chave em italic + cor accent
   - Subhead 2 linhas, max-w-2xl
   - 2 CTAs: primário (sólido) "Falar com a banca" + secundário (outline) "Conhecer áreas"
   - Background: hero deve ter elemento visual forte (imagem com overlay gradient, padrão geométrico SVG inline, ou tipografia gigante decorativa) — NUNCA hero vazio

4. Faixa de credibilidade ("trust strip"): logos de "veículos onde a banca foi citada" — use texto-fake elegante: VALOR ECONÔMICO · MIGALHAS · JOTA · CONJUR · LATIN LAWYER em uma linha com opacity reduzida.

5. <section id="sobre"> com layout split 2-col (texto + imagem). Use foto de Unsplash com overlay sutil. Texto 4-6 parágrafos curtos sobre a banca, com 2 estatísticas grandes (ex: "26 ANOS DE ATUAÇÃO" / "+R$ 2 BI EM TESES VITORIOSAS").

6. <section id="areas"> grid de áreas de atuação:
   - Título da seção com eyebrow numerado ("01 / EXPERTISE")
   - Grid 2 ou 3 colunas, cada card com ícone Lucide (de "data-lucide"), nome da área (display font), descrição 2-3 linhas e link "Saiba mais →" sutil
   - Use os ícones lucide certos: scale, briefcase, building-2, gavel, landmark, file-text, shield, users, dollar-sign, etc.

7. <section id="diferenciais"> 3 pilares (timeline horizontal ou cards verticais com numeração grande): "01 PRECISÃO TÉCNICA / 02 EXECUÇÃO ESTRATÉGICA / 03 RESULTADOS RASTREÁVEIS" — cada um com 3-4 linhas.

${
  /* Equipe condicional */
  ""
}
${"<!-- Marker condicional: equipe será adicionada se o usuário pedir -->"}

${
  /* Depoimentos */
  ""
}
${"<!-- Marker condicional: depoimentos serão adicionados se o usuário pedir -->"}

8. <section id="contato"> CTA final escuro/contraste com:
   - H2 grande "Pronto para decisões à altura."
   - Form simples (nome / email / telefone / mensagem) — apenas visual, não precisa funcionar
   - Bloco de contato direto: email, WhatsApp, endereço

9. <footer> minimalista:
   - Logo, 3 colunas (Áreas / Banca / Contato), redes sociais
   - Copyright + OAB nº (use placeholder genérico) + selo "Powered by Better Call AI"

QUALIDADE FINAL:
- Animações sutis: fade-in on scroll via IntersectionObserver inline.
- Smooth scroll: \`html { scroll-behavior: smooth; }\`.
- Hover states refinados em links e CTAs.
- Mobile-first: TUDO deve funcionar perfeitamente em 375px.
- Tipografia hierárquica DRAMATICAMENTE diferenciada — display gigante, body confortável.
- Sem clichê de advogado (martelo de juiz, balança da justiça em emoji, "Justiça com J maiúsculo"). Estilo é luxo silencioso e autoridade.
- O site deve fazer um decisor C-level pensar: "essa banca é séria".

LEMBRE-SE: APENAS HTML, COMEÇANDO COM <!DOCTYPE html>. NADA MAIS.`
}

export function buildUserPrompt(input: ArchitectInput): string {
  const t = getTemplate(input.templateId)
  const sections = []

  sections.push(`NOME DO ESCRITÓRIO: ${input.firmName}`)
  sections.push(`ÁREAS DE ATUAÇÃO: ${input.areas || "Empresarial, Tributário, Trabalhista, Civil"}`)
  sections.push(`TOM DE VOZ: ${input.tone}`)
  sections.push(`PÚBLICO-ALVO: ${input.audience || "C-level e diretores jurídicos de empresas mid-market"}`)
  sections.push(`DIFERENCIAL / POSICIONAMENTO: ${input.edge || "Banca boutique de alta especialização"}`)
  sections.push(`TEMPLATE VISUAL: ${t.label} (${t.vibe})`)
  sections.push(`PALETA: ${t.paletteLabel}`)
  sections.push(`TIPOGRAFIA: ${t.fonts.display} (display) + ${t.fonts.body} (body)`)
  sections.push(`INCLUI SEÇÃO DE EQUIPE: ${input.includeTeam ? "SIM (3-4 sócios, com placeholders de fotos do unsplash, nome + título + 1 linha de bio + LinkedIn fictício)" : "NÃO"}`)
  sections.push(`INCLUI SEÇÃO DE DEPOIMENTOS: ${input.includeTestimonials ? "SIM (2-3 depoimentos verossímeis de clientes corporativos, sem inventar nomes reais — use 'CFO de empresa de tecnologia listada na B3', 'Diretora Jurídica de grupo varejista nacional', etc.)" : "NÃO"}`)

  if (input.contactEmail) sections.push(`E-MAIL DE CONTATO: ${input.contactEmail}`)
  if (input.contactPhone) sections.push(`TELEFONE DE CONTATO: ${input.contactPhone}`)
  if (input.contactCity) sections.push(`CIDADE-SEDE: ${input.contactCity}`)

  return `Gere o site institucional completo abaixo. Lembre-se: APENAS HTML, começando exatamente com <!DOCTYPE html> e terminando com </html>. Sem markdown, sem explicação.

${sections.join("\n")}

Comece agora com <!DOCTYPE html>.`
}
