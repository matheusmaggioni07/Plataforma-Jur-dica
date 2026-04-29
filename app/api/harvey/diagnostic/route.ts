/**
 * Harvey — Endpoint de DIAGNÓSTICO dos provedores de busca.
 *
 *  Roda a mesma query de teste em CADA provedor isoladamente e devolve
 *  quantos hits cada um entregou + um exemplo. Útil quando o pipeline
 *  retorna 0 hits — ajuda a identificar qual provedor está quebrado/sob
 *  rate-limit naquele momento.
 *
 *  Uso: GET /api/harvey/diagnostic?q=Marcelo+Muller+TJRS
 *  Sem `q`: usa "site:cnj.jus.br ministro" como teste neutro.
 */

import { diagnoseProviders, isCSEAvailable } from "@/lib/harvey/providers"

export const maxDuration = 30

export async function GET(req: Request) {
  const url = new URL(req.url)
  const query = (url.searchParams.get("q") || 'site:cnj.jus.br "ministro"').slice(0, 200)

  const start = Date.now()
  const results = await diagnoseProviders(query)
  const elapsed = Date.now() - start

  return Response.json(
    {
      query,
      elapsedMs: elapsed,
      cseConfigured: isCSEAvailable(),
      providers: results,
      help: {
        legend: {
          available: "provedor implementado e (no caso do CSE) com chave configurada",
          rateLimited: "provedor temporariamente bloqueado por 429/503 ou cota estourada",
          hits: "hits retornados nessa query de diagnóstico",
        },
        tips: [
          "Se cseConfigured=false: configure GOOGLE_CSE_KEY e GOOGLE_CSE_CX em Vars para ativar a busca premium.",
          "Se TODOS os provedores retornaram 0 hits: rede do servidor pode estar bloqueando egresso para search engines.",
          "Se apenas o google_cse retorna 0: a Custom Search Engine pode estar configurada em modo 'sites específicos' — mude para 'search the entire web' no painel do Google CSE.",
          "Se duckduckgo/ddg_lite retornam 0 mas bing retorna hits: o markup do DDG pode ter mudado novamente.",
        ],
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  )
}
