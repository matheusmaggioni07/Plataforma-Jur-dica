import {
  analyzeQsa,
  isCnpj,
  isCpf,
  lookupCnpj,
  type QsaInsight,
  type SherlockCnpjData,
} from "@/lib/sherlock/brasilapi"
import { mineOsintForTarget, type OsintHit } from "@/lib/sherlock/osint"

export const maxDuration = 60

export interface SherlockScanResult {
  target: string
  kind: "cnpj" | "cpf" | "nome"
  cnpj_data: SherlockCnpjData | null
  qsa_insight: QsaInsight | null
  osint: {
    hits: OsintHit[]
    queries: string[]
    available: boolean
  }
  warnings: string[]
}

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

    // 2) Análise heurística do QSA (detecta padrões de laranja).
    const qsaInsight = cnpjData ? analyzeQsa(cnpjData.qsa) : null

    // 3) OSINT via Google CSE (paralelo, tolerante a falha).
    const osint = await mineOsintForTarget(target, kind)
    if (!osint.available) {
      warnings.push(
        "Mineração OSINT desativada — configure GOOGLE_CSE_KEY e GOOGLE_CSE_CX em Vars para habilitar busca em editais, juntas comerciais, Jusbrasil e Escavador.",
      )
    }

    const result: SherlockScanResult = {
      target,
      kind,
      cnpj_data: cnpjData,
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
