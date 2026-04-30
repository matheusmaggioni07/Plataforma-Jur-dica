import type { QsaInsight, SherlockCnpjData, SherlockCpfData } from "./brasilapi"
import type { OsintHit } from "./osint"

/**
 * Resultado completo da varredura do Sherlock.
 * Vive em `lib/sherlock/types.ts` (e não dentro do route handler) para
 * que o tipo possa ser importado pelo client sem arrastar o código de
 * servidor pelo bundle.
 */
export interface SherlockScanResult {
  target: string
  kind: "cnpj" | "cpf" | "nome"
  cnpj_data: SherlockCnpjData | null
  cpf_data: SherlockCpfData | null
  qsa_insight: QsaInsight | null
  osint: {
    hits: OsintHit[]
    queries: string[]
    available: boolean
  }
  warnings: string[]
}
