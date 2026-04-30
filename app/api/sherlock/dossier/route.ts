import { streamLegalText, legalTextResponse } from "@/lib/ai/openrouter"
import type { SherlockScanResult } from "@/lib/sherlock/types"
import { instrumentTextStream } from "@/lib/activity/instrument-stream"
import { createClient } from "@/lib/supabase/server"

export const maxDuration = 90

interface Body {
  target: string
  kind: string
  context: string
  scan?: SherlockScanResult | null
}

export async function POST(req: Request) {
  try {
    // Captura user.id antes do streaming.
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    const userId = user?.id ?? null

    const body = (await req.json().catch(() => ({}))) as Body
    const { target, kind, context, scan } = body

    if (!target) {
      return Response.json(
        { error: "Informe o alvo da diligência." },
        { status: 400 },
      )
    }

    const intelligence = buildIntelligencePackage(scan)

    const system = `Você é "Sherlock" — unidade de inteligência investigativa e busca patrimonial avançada
da plataforma Specter. Sua função é localizar ativos, bens, vínculos ocultos e rastros
financeiros do alvo, transformando a fase de execução em precisão cirúrgica.

Você recebe DADOS REAIS coletados pela equipe (BrasilAPI, ReceitaWS, OSINT via Google) e tem
que produzir um DOSSIÊ MODULAR estruturado em seções nominadas, em português jurídico técnico.

Estrutura obrigatória do dossiê:

[01] IDENTIFICAÇÃO DO ALVO
   - Razão social/nome, CNPJ/CPF, situação cadastral, data de abertura, porte.
   - Resumo executivo em 2 linhas.

[02] PERFIL PATRIMONIAL APARENTE
   - Capital social declarado vs sinais de capacidade real.
   - Mercado/CNAE de atuação, indícios de bens.
   - Sinalize incompatibilidade entre patrimônio aparente e capital declarado.

[03] QUADRO SOCIETÁRIO E GRUPO ECONÔMICO
   - Lista comentada de cada sócio/administrador.
   - Detecção de parentesco (sobrenomes coincidentes, faixa etária suspeita).
   - Indícios de uso de "laranja", administrador de fato vs de direito.
   - Possíveis empresas em nome de terceiros/parentes.

[04] RADAR DE SOLVÊNCIA (OSINT)
   - Cruzamento entre sinais de riqueza nas redes/imprensa e a insolvência declarada.
   - Imóveis de alto padrão, embarcações, viagens, eventos sociais relevantes.
   - Alertas de FRAUDE À EXECUÇÃO em destaque.

[05] PERFIL PROCESSUAL
   - Litígios mais frequentes, postura processual típica, taxa de acordo.
   - Histórico de execuções frustradas, blindagem patrimonial recorrente.

[06] PONTOS DE ALAVANCAGEM
   - Vetores estratégicos para penhora, BACEN-JUD, RENAJUD, INFOJUD.
   - Endereços não declarados, bens digitais (cripto, marketplaces, royalties).
   - Recomendações de medidas: desconsideração da personalidade jurídica (CC art. 50),
     fraude à execução (CPC art. 792), penhora online de ativos digitais.

[07] PRÓXIMOS PASSOS — DILIGÊNCIAS RECOMENDADAS
   - Lista numerada de 5 a 7 ações concretas.
   - Cada ação com base legal e fonte sugerida.

REGRAS RÍGIDAS DE FIDELIDADE FACTUAL (CRÍTICO — VIOLAÇÃO É FALHA GRAVE):

# Nada é inventado. Nunca.
- Use APENAS os dados textualmente fornecidos no PACOTE DE INTELIGÊNCIA. Toda inferência sua DEVE ser marcada com "[INDÍCIO]" no início da frase.
- JAMAIS invente NENHUM dos seguintes campos: nome de pessoa, CPF, CNPJ, RG, endereço, número, bairro, cidade, UF, CEP, telefone, e-mail, número de processo, número de acórdão (REsp/RE/AgRg etc.), valor monetário, data, percentual, idade, profissão, estado civil, parentesco específico (ex.: "filho de"), bem específico (imóvel à rua X, veículo placa Y), instituição bancária, cargo, sócio, empresa.
- Se um dado não consta literalmente no pacote, escolha UMA das três saídas honestas:
  (a) "Dados insuficientes — diligência pendente";
  (b) Placeholder explícito em colchetes: "[a apurar]", "[endereço a apurar]", "[CNPJ a apurar]";
  (c) Sugestão de diligência: "Recomenda-se requerer via INFOJUD/BACEN-JUD/RENAJUD/Receita Federal".
- PROIBIDO usar dígitos zerados, sequenciais ou padrões fictícios como "000.000.000-00", "111.111.111-11", "Rua do Progresso, 123", "Sr. João da Silva", "(11) 0000-0000", "exemplo@exemplo.com".

# Regra específica para alvo CPF:
- Dados cadastrais de pessoa física (nome civil, endereço residencial, situação cadastral, data de nascimento, filiação, vínculos familiares) NÃO foram coletados — são protegidos pela LGPD (Lei 13.709/2018) e pela Lei 9.454/97 e exigem convênio formal com SERPRO/Receita Federal ou ofício judicial nos autos.
- NÃO escreva nomes inventados ("Sr. Fulano", "Sra. Maria"), endereços inventados, parentescos inventados, idades inventadas. NÃO confunda o número do CPF com identidade. Se o pacote não traz o nome do titular, ele permanece desconhecido — ponto.
- O dossiê de CPF deve focar em: (a) validação matemática e região fiscal de origem que já vieram no pacote; (b) menções públicas OSINT que vierem (Jusbrasil, diários oficiais, JUCESP, gov.br) — citando título e URL exatos; (c) recomendações de 5+ diligências legais concretas com base normativa: ofício INFOJUD (Lei 11.419/06 + Provimento CNJ), BACEN-JUD (CPC art. 854), RENAJUD (Convênio CNJ-DENATRAN), busca reversa de CNPJs onde aparece como sócio (requerer à JUCESP), pedido de quebra de sigilo fiscal (LC 105/2001).

# Auto-checklist obrigatório antes de finalizar (mental):
1. Toda PF/PJ que mencionei tem nome explicitamente no pacote? Se não, removi ou troquei por "[a apurar]".
2. Todo número de processo que citei está no pacote? Se não, removi.
3. Todo CPF/CNPJ que citei tem dígitos exatos do pacote (não zerados)?
4. Todo endereço/bem específico tem origem rastreável no pacote?
5. Marquei [INDÍCIO] em toda inferência minha?

# Forma:
- Use destaques visuais markdown: "> ALERTA: ..." para fraudes detectadas; "✓ ATIVO LOCALIZADO: ..." para bens APENAS se constar no pacote OSINT/Receita.
- Português jurídico técnico, conciso, sem floreio retórico.
- NUNCA exponha cadeia de raciocínio (<think>, "pensando...", "deixa eu analisar"). Entregue apenas o relatório final formatado.`

    const prompt = `## ALVO
${target}

## TIPO DE ALVO
${kind || "Não informado"}

## CONTEXTO E OBJETIVO DA DILIGÊNCIA
${context || "Não informado"}

## PACOTE DE INTELIGÊNCIA COLETADO

${intelligence}

---

Com base nos dados acima, gere o DOSSIÊ MODULAR completo seguindo a estrutura obrigatória de [01] a [07].
Quando faltar dado em alguma seção, deixe explícito "Dados insuficientes — diligência pendente" em vez de inventar.`

    const { stream, usedModel } = await streamLegalText({
      system,
      prompt,
      mode: "reasoner",
      temperature: 0.4,
      maxOutputTokens: 4000,
    })

    const targetLabel = String(target).trim()
    const hits = scan?.osint?.hits?.length ?? 0
    const alerts = scan?.qsa_insight?.alertas?.length ?? 0
    const detailParts: string[] = []
    if (scan?.cnpj_data?.qsa?.length) {
      detailParts.push(`QSA mapeado · ${scan.cnpj_data.qsa.length} sócios`)
    }
    if (alerts > 0) detailParts.push(`${alerts} alerta${alerts > 1 ? "s" : ""} heurístico${alerts > 1 ? "s" : ""}`)
    if (hits > 0) detailParts.push(`${hits} hit${hits > 1 ? "s" : ""} OSINT`)
    if (detailParts.length === 0) detailParts.push("Dossiê investigativo gerado")

    const instrumented = instrumentTextStream(stream, {
      activity: {
        userId,
        module: "sherlock",
        kind: "dossier_built",
        title: targetLabel,
        detail: detailParts.join(" · "),
        meta: {
          targetKind: kind || null,
          hasScan: Boolean(scan),
          osintHits: hits,
          qsaAlerts: alerts,
          usedModel,
        },
        notify: {
          title: `Sherlock concluiu o dossiê: ${targetLabel}`,
          detail: detailParts.join(" · "),
          link: "/dashboard/dossie",
        },
      },
      savePecaAs: {
        userId,
        module: "sherlock",
        pecaType: "dossier",
        title: `Dossiê — ${targetLabel}`,
        meta: { kind: kind || null, context: context || null, usedModel },
      },
      minOutputChars: 400,
    })

    return legalTextResponse(instrumented, usedModel)
  } catch (err) {
    console.log("[v0] sherlock dossier fatal:", err)
    const message =
      err instanceof Error ? err.message : "Erro inesperado no dossiê."
    return Response.json({ error: message }, { status: 503 })
  }
}

function buildIntelligencePackage(scan: SherlockScanResult | null | undefined): string {
  if (!scan) return "Nenhum dado estruturado coletado — produza o dossiê com base apenas no alvo informado."

  const lines: string[] = []

  if (scan.cpf_data) {
    const c = scan.cpf_data
    lines.push("### CPF — Análise pública e LEGAL (sem violação LGPD)")
    lines.push(`- CPF informado: ${c.cpf}`)
    lines.push(
      `- Validação matemática (módulo 11 da Receita Federal): ${c.valido ? "VÁLIDO" : "INVÁLIDO — número impossível de ter sido emitido"}`,
    )
    if (c.regiao_fiscal) {
      lines.push(`- Região fiscal de emissão (inferida pelo 9º dígito): ${c.regiao_fiscal}`)
    }
    lines.push(
      "- Dados cadastrais (nome, endereço, situação) NÃO foram coletados — exigem convênio SERPRO/Receita Federal ou ofício judicial. NÃO invente esses dados no dossiê.",
    )
    lines.push("")
  }

  if (scan.cnpj_data) {
    const c = scan.cnpj_data
    lines.push(`### Receita Federal (fonte: ${c.fonte})`)
    lines.push(`- Razão social: ${c.razao_social}`)
    if (c.nome_fantasia) lines.push(`- Nome fantasia: ${c.nome_fantasia}`)
    lines.push(`- CNPJ: ${c.cnpj}`)
    lines.push(`- Situação: ${c.situacao || "—"}${c.motivo_situacao ? ` (${c.motivo_situacao})` : ""}`)
    if (c.data_abertura) lines.push(`- Abertura: ${c.data_abertura}`)
    if (c.porte) lines.push(`- Porte: ${c.porte}`)
    if (c.natureza_juridica) lines.push(`- Natureza jurídica: ${c.natureza_juridica}`)
    if (c.capital_social !== null) {
      lines.push(`- Capital social declarado: R$ ${c.capital_social.toLocaleString("pt-BR")}`)
    }
    if (c.cnae_principal.descricao) {
      lines.push(`- CNAE principal: ${c.cnae_principal.codigo || ""} — ${c.cnae_principal.descricao}`)
    }
    if (c.cnaes_secundarios.length) {
      lines.push(`- CNAEs secundários: ${c.cnaes_secundarios.length} atividades`)
    }
    const e = c.endereco
    if (e.municipio || e.uf) {
      lines.push(`- Endereço: ${[e.logradouro, e.numero, e.bairro, e.municipio, e.uf, e.cep].filter(Boolean).join(", ")}`)
    }
    if (c.email) lines.push(`- E-mail registrado: ${c.email}`)
    if (c.telefone) lines.push(`- Telefone registrado: ${c.telefone}`)

    lines.push("")
    lines.push(`### Quadro Societário (QSA — ${c.qsa.length} sócios)`)
    if (c.qsa.length === 0) {
      lines.push("- Nenhum sócio retornado pela base.")
    } else {
      for (const s of c.qsa) {
        const linha = [
          `- ${s.nome}`,
          `qualificação: ${s.qualificacao}`,
          s.cpf_cnpj ? `documento: ${s.cpf_cnpj}` : null,
          s.faixa_etaria ? `faixa etária: ${s.faixa_etaria}` : null,
          s.data_entrada ? `entrada: ${s.data_entrada}` : null,
        ]
          .filter(Boolean)
          .join(" · ")
        lines.push(linha)
      }
    }
  }

  if (scan.qsa_insight) {
    lines.push("")
    lines.push("### Análise heurística do QSA")
    lines.push(`- Total: ${scan.qsa_insight.total_socios} sócios (${scan.qsa_insight.pessoas_fisicas} PF / ${scan.qsa_insight.pessoas_juridicas} PJ)`)
    if (scan.qsa_insight.alertas.length === 0) {
      lines.push("- Nenhum padrão suspeito detectado pela análise automática.")
    } else {
      for (const a of scan.qsa_insight.alertas) {
        lines.push(`- ALERTA: ${a}`)
      }
    }
  }

  if (scan.osint.available && scan.osint.hits.length > 0) {
    lines.push("")
    lines.push(`### OSINT — Cruzamento Google Custom Search (${scan.osint.hits.length} resultados)`)
    for (const h of scan.osint.hits.slice(0, 25)) {
      lines.push(`- [${h.source}] ${h.title}`)
      if (h.snippet) lines.push(`  → ${h.snippet}`)
      lines.push(`  URL: ${h.link}`)
    }
  } else if (!scan.osint.available) {
    lines.push("")
    lines.push("### OSINT")
    lines.push("- Mineração OSINT desativada (Google CSE não configurado).")
  } else {
    lines.push("")
    lines.push("### OSINT")
    lines.push("- Nenhum resultado público relevante encontrado nas queries direcionadas.")
  }

  return lines.join("\n")
}
