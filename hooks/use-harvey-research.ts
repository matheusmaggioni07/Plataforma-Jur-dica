"use client"

import { useCallback, useRef, useState } from "react"
import {
  type HarveyDimensionId,
  type HarveyEvent,
  type HarveyResearchResult,
} from "@/lib/harvey/types"
import {
  EMPTY_PIPELINE_STATE,
  type PipelineState,
} from "@/components/harvey/research-pipeline"

interface RunInput {
  judge: string
  court?: string
  matter?: string
}

/**
 * Orquestra a pesquisa profunda do Harvey via SSE.
 *
 *  Consome eventos de /api/harvey/research e atualiza o `PipelineState`
 *  esperado pelo componente <ResearchPipeline /> (active, findings por
 *  dimensão, done, warnings). Quando recebe `result`, expõe o resultado
 *  consolidado para o caller usar no Dashboard de Combate e no refino.
 */
export function useHarveyResearch() {
  const [state, setState] = useState<PipelineState>(() => ({
    ...EMPTY_PIPELINE_STATE,
    findings: { ...EMPTY_PIPELINE_STATE.findings },
    done: [],
    warnings: [],
  }))
  const [result, setResult] = useState<HarveyResearchResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isRunning, setIsRunning] = useState(false)
  const [hasResult, setHasResult] = useState(false)

  const controllerRef = useRef<AbortController | null>(null)

  const reset = useCallback(() => {
    controllerRef.current?.abort()
    controllerRef.current = null
    setState({
      ...EMPTY_PIPELINE_STATE,
      findings: { ...EMPTY_PIPELINE_STATE.findings },
      done: [],
      warnings: [],
    })
    setResult(null)
    setError(null)
    setIsRunning(false)
    setHasResult(false)
  }, [])

  const stop = useCallback(() => {
    controllerRef.current?.abort()
    controllerRef.current = null
    setIsRunning(false)
  }, [])

  const run = useCallback(async ({ judge, court, matter }: RunInput) => {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller

    // Reset estado, mas mantém indicador de que estamos rodando
    setState({
      ...EMPTY_PIPELINE_STATE,
      findings: { ...EMPTY_PIPELINE_STATE.findings },
      done: [],
      warnings: [],
    })
    setResult(null)
    setError(null)
    setHasResult(false)
    setIsRunning(true)

    try {
      const res = await fetch("/api/harvey/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ judge, court, matter }),
        signal: controller.signal,
      })

      if (!res.ok || !res.body) {
        let detail = ""
        try {
          const data = await res.json()
          if (data?.error) detail = String(data.error)
        } catch {
          /* ignore */
        }
        throw new Error(
          detail || `Falha ao iniciar pesquisa (HTTP ${res.status}).`,
        )
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ""

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })

        // SSE: cada evento separado por \n\n, prefixado por "data: "
        let sepIdx: number
        while ((sepIdx = buffer.indexOf("\n\n")) !== -1) {
          const chunk = buffer.slice(0, sepIdx).trim()
          buffer = buffer.slice(sepIdx + 2)
          if (!chunk.startsWith("data:")) continue
          const json = chunk.slice(5).trim()
          if (!json) continue

          let event: HarveyEvent
          try {
            event = JSON.parse(json) as HarveyEvent
          } catch {
            continue
          }

          if (event.type === "stage:start") {
            setState((prev) => ({ ...prev, active: event.dimension }))
          } else if (event.type === "stage:done") {
            const dim: HarveyDimensionId = event.dimension
            setState((prev) => ({
              ...prev,
              active: prev.active === dim ? null : prev.active,
              findings: { ...prev.findings, [dim]: event.hits },
              done: prev.done.includes(dim) ? prev.done : [...prev.done, dim],
            }))
          } else if (event.type === "warning") {
            setState((prev) => ({
              ...prev,
              warnings: [...prev.warnings, event.message],
            }))
          } else if (event.type === "result") {
            setResult(event.result)
            setHasResult(true)
          } else if (event.type === "error") {
            setError(event.message)
          }
        }
      }
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return
      setError(err instanceof Error ? err.message : "Erro inesperado.")
    } finally {
      controllerRef.current = null
      setIsRunning(false)
    }
  }, [])

  return {
    state,
    result,
    error,
    isRunning,
    hasResult,
    run,
    stop,
    reset,
  }
}
