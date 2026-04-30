import {
  analisarCpf,
  analyzeQsa,
  isCnpj,
  isCpf,
  lookupCnpj,
  type SherlockCnpjData,
  type SherlockCpfData,
} from "@/lib/sherlock/brasilapi"
import { mineOsintForTarget } from "@/lib/sherlock/osint"
import type { SherlockScanResult } from "@/lib/sherlock/types"

export const maxDuration = 60

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, string>
    const target = (body.target || "").trim()

    if (!target) {
      return Response.json(
        { error: "Informe o alvo (CNPJ, CPF ou nome)." },
        { status: 400 },
      )
    }

    const kind: "cnpj" | "cpf" | "nome" = isCnpj(target)
      ? "cnpj"
      : isCpf(target)
        ? "cpf"
        : "nome"

    const warnings: string[] = []

    // 1) BrasilAPI — só faz sentido para CNPJ.
    let cnpjData: SherlockCnpjData | null = null
    if (kind === "cnpj") {
      cnpjData = await lookupCnpj(target)
      if (!cnpjData) {
        warnings.push(
          "BrasilAPI e ReceitaWS indisponíveis no momento; algumas seções podem ficar vazias.",
        )
      }
    }

    // 1b) CPF — validação matemática + inferência da região fiscal.
    //     Não há consulta a dados pessoais (Lei 9.454/97 + LGPD).
    let cpfData: SherlockCpfData | null = null
    if (kind === "cpf") {
      cpfData = analisarCpf(target)
      if (!cpfData.valido) {
        warnings.push(
          `O CPF informado (${cpfData.cpf}) é matematicamente inválido — falha no algoritmo de dígitos verificadores da Receita Federal. Confira a digitação. Nenhuma consulta a base oficial é possível para CPFs inválidos.`,
        )
      } else {
        warnings.push(
          "Dados cadastrais vinculados a CPF (nome, endereço, vínculos) não são acessíveis por API pública — exigem convênio SERPRO/Receita Federal ou ofício judicial. O Sherlock entrega apenas o que é legalmente coletável: validação matemática, região fiscal de origem e menções públicas OSINT.",
        )
      }
    }

    // 2) Análise heurística do QSA (detecta padrões de laranja).
    const qsaInsight = cnpjData ? analyzeQsa(cnpjData.qsa) : null

    // 3) OSINT via Google CSE (paralelo, tolerante a falha).
    //    Para CPF inválido, pulamos OSINT — não faz sentido buscar
    //    um número que matematicamente não pode ter sido emitido.
    const skipOsint = kind === "cpf" && cpfData != null && !cpfData.valido
    const osint = skipOsint
      ? { hits: [], queries: [], available: false }
      : await mineOsintForTarget(target, kind)

    if (!osint.available && !skipOsint) {
      warnings.push(
        "Mineração OSINT desativada — configure GOOGLE_CSE_KEY e GOOGLE_CSE_CX em Vars para habilitar busca em editais, juntas comerciais, Jusbrasil e Escavador.",
      )
    }

    const result: SherlockScanResult = {
      target,
      kind,
      cnpj_data: cnpjData,
      cpf_data: cpfData,
      qsa_insight: qsaInsight,
      osint,
      warnings,
    }

    return Response.json(result)
  } catch (err) {
    console.log("[v0] sherlock scan fatal:", err)
    const message =
      err instanceof Error ? err.message : "Erro inesperado na varredura."
    return Response.json({ error: message }, { status: 500 })
  }
}
