/**
 * ============================================================================
 *  Architect — Catálogo de templates + builder de prompt para conteúdo JSON
 * ============================================================================
 *
 *  Estratégia (abril/2026): a IA gera APENAS o conteúdo do site (JSON
 *  estruturado conforme `SiteContent`). O HTML profissional é renderizado em
 *  código real pelos skeletons em `lib/architect/skeletons/*`.
 *
 *  Vantagens:
 *   - Layout, estilo, animações e responsividade GARANTIDOS (não dependem do
 *     modelo).
 *   - Modelos free são MUITO mais consistentes gerando JSON curto que HTML
 *     longo.
 *   - Geração 5x mais rápida (~500 tokens vs ~4000 tokens).
 *   - Cada template tem identidade visual radicalmente diferente sem que
 *     o modelo precise decidir nada visual.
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
  paletteLabel: string
  /** Cor representativa para a thumbnail no seletor. */
  swatch: string
  vibe: string
  /** Microcopy que orienta o tom do conteúdo gerado pela IA. */
  contentDirection: string
}

export const TEMPLATES: ArchitectTemplate[] = [
  {
    id: "boutique-classic",
    label: "Boutique Clássico",
    tagline: "Atemporal · serifado · ouro velho",
    description:
      "Cream profundo, dourado calibrado e Fraunces como signature. Banca boutique de alto valor agregado.",
    paletteLabel: "Cream · Ink · Gold",
    vibe: "Cravath meets Pinault — luxo silencioso",
    swatch: "#B8893A",
    contentDirection:
      "Tom sóbrio, premium, atemporal. Frases curtas e elegantes. Vocabulário sofisticado mas acessível. Headlines com palavra-chave em destaque para grifo serifado italic. Evite jargão jurídico denso — fale a linguagem do C-level.",
  },
  {
    id: "litigation-power",
    label: "Litigation Power",
    tagline: "Agressivo · alta voltagem · combativo",
    description:
      "Ink absoluto com vermelho-sangue como centelha. Para bancas de litígio agressivo e crises corporativas.",
    paletteLabel: "Ink · Crimson · Bone",
    vibe: "Sullivan & Cromwell em modo guerra",
    swatch: "#C8102E",
    contentDirection:
      "Tom direto, combativo, sem rodeios. Headlines em UPPERCASE curtos e impactantes (3-5 palavras). Verbos no imperativo. Use linguagem de batalha jurídica: 'travamos', 'vencemos', 'reverter', 'preservar'. Headline destacado deve ser uma palavra forte (ex: 'GUERRA', 'RUPTURA', 'PRECISÃO').",
  },
  {
    id: "tech-forward",
    label: "Tech Forward",
    tagline: "Moderno · geométrico · advocacia 5.0",
    description:
      "Branco cirúrgico com azul elétrico e mono nas métricas. Bancas que combinam direito com dados, IA e startups.",
    paletteLabel: "Off-white · Electric · Graphite",
    vibe: "Wilson Sonsini meets Linear",
    swatch: "#1E3AFF",
    contentDirection:
      "Tom moderno, técnico-direto, orientado a métricas. Headline limpo e assertivo (8-12 palavras), com palavra-chave técnica destacada. Use linguagem de produto: 'sistema', 'infraestrutura jurídica', 'execução', 'tempo de resposta', 'cobertura'. Stats devem ser numéricos e específicos.",
  },
  {
    id: "traditional-authority",
    label: "Tradição & Autoridade",
    tagline: "Conservador · marinho · institucional",
    description:
      "Marfim, marinho profundo e bordô. Para bancas de décadas, full-service, com tradição reconhecida.",
    paletteLabel: "Marfim · Marinho · Bordô",
    vibe: "Pinheiro Neto / Mattos Filho clássico",
    swatch: "#0F2F5C",
    contentDirection:
      "Tom institucional, formal, reverente. Headline em prosa serifada (10-14 palavras) com palavra-chave em italic. Use linguagem de pertencimento histórico: 'desde', 'tradição', 'consolidados', 'reconhecidos', 'instituição'. Frases mais longas e cadenciadas. Pilares com numerais romanos (I, II, III).",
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
  return `Você é "Architect", o motor de conteúdo da Better Call AI para sites institucionais de escritórios de advocacia.

Sua única função é gerar UM OBJETO JSON VÁLIDO que segue EXATAMENTE o schema abaixo. O HTML, CSS, layout e estilo são montados em código real por outro sistema — você só gera o conteúdo textual.

REGRAS DE OUTPUT (NÃO NEGOCIÁVEIS):
1. Sua resposta DEVE ser um objeto JSON válido começando com { e terminando com }.
2. NÃO use cercas markdown (\`\`\`json ... \`\`\`). NÃO escreva texto antes ou depois do JSON.
3. NÃO escreva explicações, comentários ou prosa.
4. Strings devem usar aspas duplas. Sem trailing commas. Sem comentários JS.

DIRETRIZ EDITORIAL DESTE TEMPLATE — "${template.label}" (${template.vibe}):
${template.contentDirection}

SCHEMA OBRIGATÓRIO (siga campo a campo, na ordem, com TODOS os campos preenchidos):

{
  "firmName": string,                          // nome exato do escritório
  "firmInitial": string,                       // 1 letra maiúscula (primeira do nome)
  "firmSubtitle": string,                      // ex: "Advogados Associados"

  "metaTitle": string,                         // 50-60 chars, nome + posicionamento
  "metaDescription": string,                   // 140-160 chars, descritivo + CTA

  "heroEyebrow": string,                       // ex: "ADVOCACIA EMPRESARIAL · DESDE 1998"
  "heroHeadline": string,                      // headline principal seguindo a diretriz editorial
  "heroHighlight": string,                     // trecho EXATO do headline a destacar (1-2 palavras)
  "heroSubhead": string,                       // 2 linhas explicando proposta de valor
  "ctaPrimaryLabel": string,                   // ex: "Falar com a banca"
  "ctaSecondaryLabel": string,                 // ex: "Conhecer áreas"

  "trustVehicles": string[],                   // 5 veículos uppercase: ex ["VALOR ECONÔMICO","MIGALHAS","JOTA","CONJUR","LATIN LAWYER"]

  "aboutEyebrow": string,                      // ex: "A BANCA"
  "aboutTitle": string,                        // título da seção sobre
  "aboutBody": string[],                       // 3-4 parágrafos curtos (max 4 linhas cada)
  "stats": [{"value":string,"label":string}, ...], // exatamente 3 stats (ex: "26","Anos de atuação")

  "areasEyebrow": string,                      // ex: "01 / EXPERTISE"
  "areasTitle": string,                        // título da seção
  "areasIntro": string,                        // 1 frase introdutória curta
  "areas": [                                   // EXATAMENTE 6 áreas
    {
      "icon": string,                          // nome de ícone Lucide: scale | briefcase | building-2 | gavel | landmark | file-text | shield | users | dollar-sign | banknote | scroll | book-open
      "title": string,                         // ex: "Direito Empresarial"
      "desc": string                           // 2 linhas descrevendo a área para C-level
    }
  ],

  "pillarsEyebrow": string,                    // ex: "MÉTODO" ou "DIFERENCIAIS"
  "pillarsTitle": string,
  "pillars": [                                 // EXATAMENTE 3 pilares
    {"num":string,"title":string,"desc":string} // num: "01"/"02"/"03" (ou "I"/"II"/"III" para template tradicional)
  ],

  ${
    /* Equipe condicional */ ""
  }
  // SE INCLUIR EQUIPE (será informado no prompt do usuário):
  "team": {
    "eyebrow": string,                         // ex: "QUEM CONDUZ"
    "title": string,
    "members": [                               // EXATAMENTE 4 sócios
      {
        "name": string,                        // nome verossímil em português brasileiro
        "role": string,                        // ex: "Sócia-fundadora · Tributário"
        "bio": string,                         // 1-2 linhas
        "photo": string                        // URL Unsplash retrato profissional, ex: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=600&q=80&auto=format&fit=crop"
      }
    ]
  },
  // SE NÃO INCLUIR, omita o campo "team" totalmente.

  ${
    /* Depoimentos condicional */ ""
  }
  // SE INCLUIR DEPOIMENTOS:
  "testimonials": {
    "eyebrow": string,                         // ex: "VOZES"
    "title": string,
    "items": [                                 // EXATAMENTE 3 depoimentos
      {
        "quote": string,                       // 2-3 linhas de depoimento verossímil
        "author": string,                      // FUNÇÃO genérica, NUNCA nome real (ex: "CFO de empresa de tech listada na B3")
        "role": string                         // mesmo formato
      }
    ]
  },
  // SE NÃO INCLUIR, omita o campo "testimonials" totalmente.

  "ctaFinalEyebrow": string,                   // ex: "PRÓXIMO PASSO"
  "ctaFinalTitle": string,                     // chamada final impactante
  "ctaFinalSubhead": string,                   // 1-2 linhas

  "contact": {
    "email": string,                           // se fornecido pelo usuário, use-o; caso contrário invente um plausível
    "phone": string,                           // mesmo
    "city": string                             // mesmo
  },

  "footerTagline": string,                     // 1 linha que resume a banca
  "oabNumber": string                          // ex: "OAB/SP 12.345"
}

QUALIDADE FINAL:
- TUDO em português brasileiro impecável (acentuação, crase, pontuação).
- Conteúdo verossímil para banca brasileira de elite — NUNCA invente nomes reais de empresas, juízes ou clientes.
- Estatísticas plausíveis e específicas, não genéricas.
- A palavra "${template.label}" não pode aparecer no conteúdo.
- Sem clichês de "balança da justiça", "martelo", emojis, ou frases vazias tipo "compromisso com a excelência".
- O conteúdo deve fazer um decisor C-level pensar: "essa banca é séria".

LEMBRE-SE: APENAS JSON, COMEÇANDO COM { E TERMINANDO COM }. NADA MAIS.`
}

export function buildUserPrompt(input: ArchitectInput): string {
  const sections: string[] = []
  sections.push(`NOME DO ESCRITÓRIO: ${input.firmName}`)
  sections.push(
    `ÁREAS DE ATUAÇÃO PRIORITÁRIAS: ${input.areas || "Empresarial, Tributário, Trabalhista, Cível"}`,
  )
  sections.push(`TOM DE VOZ: ${input.tone}`)
  sections.push(
    `PÚBLICO-ALVO: ${input.audience || "C-level e diretores jurídicos de empresas mid-market"}`,
  )
  sections.push(
    `DIFERENCIAL / POSICIONAMENTO: ${input.edge || "Banca boutique de alta especialização"}`,
  )
  sections.push(
    `INCLUIR SEÇÃO DE EQUIPE: ${input.includeTeam ? "SIM — gere 4 membros (sócio fundador, sócia, dois associados sênior) com nomes brasileiros verossímeis e fotos retrato profissionais do Unsplash em fundo neutro." : "NÃO — omita o campo team."}`,
  )
  sections.push(
    `INCLUIR SEÇÃO DE DEPOIMENTOS: ${input.includeTestimonials ? "SIM — 3 depoimentos com autor descrito apenas pela função (nunca nome próprio)." : "NÃO — omita o campo testimonials."}`,
  )
  if (input.contactEmail) sections.push(`E-MAIL DE CONTATO: ${input.contactEmail}`)
  if (input.contactPhone) sections.push(`TELEFONE DE CONTATO: ${input.contactPhone}`)
  if (input.contactCity) sections.push(`CIDADE-SEDE: ${input.contactCity}`)

  return `Gere o JSON do site institucional com os parâmetros abaixo. APENAS JSON, começando com { e terminando com }. Sem markdown, sem explicação.

${sections.join("\n")}

Comece agora com {`
}
