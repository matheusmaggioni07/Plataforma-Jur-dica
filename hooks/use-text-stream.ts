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
        const data = await res.json().catch(() => ({}))
        throw new Error(data?.error || "Falha ao processar requisição.")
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
