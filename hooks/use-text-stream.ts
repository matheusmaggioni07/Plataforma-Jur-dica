"use client"

import { useCallback, useRef, useState } from "react"

type RunOptions = {
  endpoint: string
  body: unknown
}

export function useTextStream() {
  const [output, setOutput] = useState("")
  const [isStreaming, setIsStreaming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const controllerRef = useRef<AbortController | null>(null)

  const reset = useCallback(() => {
    setOutput("")
    setError(null)
  }, [])

  const stop = useCallback(() => {
    controllerRef.current?.abort()
    controllerRef.current = null
    setIsStreaming(false)
  }, [])

  const run = useCallback(async ({ endpoint, body }: RunOptions) => {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller

    setOutput("")
    setError(null)
    setIsStreaming(true)

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      })

      if (!res.ok || !res.body) {
        // Tenta extrair erro: primeiro como JSON, depois como texto bruto.
        let detail = ""
        try {
          const cloned = res.clone()
          const data = await cloned.json()
          if (data && typeof data === "object" && "error" in data) {
            detail = String((data as { error?: unknown }).error ?? "")
          }
        } catch {
          try {
            const txt = await res.text()
            detail = txt.slice(0, 240)
          } catch {
            /* ignore */
          }
        }
        const httpInfo = `HTTP ${res.status}`
        const message = detail
          ? detail
          : res.status >= 500
            ? `Servidor sobrecarregado (${httpInfo}). Aguarde alguns segundos e tente novamente.`
            : `Falha ao processar requisição (${httpInfo}).`
        throw new Error(message)
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let acc = ""
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        acc += decoder.decode(value, { stream: true })
        setOutput(acc)
      }
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === "AbortError") return
      setError(err instanceof Error ? err.message : "Erro inesperado.")
    } finally {
      controllerRef.current = null
      setIsStreaming(false)
    }
  }, [])

  return { output, isStreaming, error, run, stop, reset }
}
