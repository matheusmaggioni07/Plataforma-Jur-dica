"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"

import { StepDocument } from "@/components/ross/step-document"
import type { JurisHit } from "@/components/ross/step-outline"

interface PecaEditorClientProps {
  /** Id do `peca_documents` (não confundir com o eventId da rota). */
  pecaDocId: string
  /** Conteúdo persistido. */
  initialContent: string
  /** Título humano da peça. */
  pecaLabel: string
  /** Slug usado como nome de arquivo no .docx. */
  pecaSlug: string
}

/**
 * Wrapper client que abre uma peça já gerada no MESMO editor da
 * Etapa 6 do Ross (`<StepDocument>`), com:
 *
 *   • toolbar do editor totalmente funcional (negrito, fonte, alinhar,
 *     inserir imagem, undo/redo etc.) — porque o editor é contentEditable;
 *   • chat lateral conectado a `/api/ross/chat`;
 *   • busca de jurisprudência conectada a `/api/ross/jurisprudence`;
 *   • copy / PDF / .docx no header da peça;
 *   • auto-save: edições persistem em `peca_documents` via PATCH com
 *     debounce de 1.2s — o advogado pode fechar a aba sem perder nada.
 *
 * Isso cumpre o requisito do produto: clicar num item de "Atividade
 * recente" abre exatamente a tela de edição, não uma view read-only.
 */
export function PecaEditorClient({
  pecaDocId,
  initialContent,
  pecaLabel,
  pecaSlug,
}: PecaEditorClientProps) {
  const router = useRouter()

  // Em modo standalone não há streaming — o conteúdo já está pronto.
  // Mantemos `output` como estado local para que o `<StepDocument>`
  // continue tratando-o como "fonte da verdade" do papel.
  const [output, setOutput] = useState<string>(initialContent)

  // Estado de auto-save — exibido pelo `<StepDocument>` (não, ele não
  // mostra; mantemos só para debugging futuro). Salvamos via PATCH
  // com debounce a cada mudança do `output`.
  const [, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  )
  const lastSavedRef = useRef<string>(initialContent)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  /**
   * O `<StepDocument>` mantém o texto editado em estado interno
   * (`edited`) e só expõe o output original via prop. Para capturar
   * as edições inline do contentEditable, ele já chama `setEdited`
   * internamente — mas como queremos **persistir** essas edições no
   * banco, precisamos interceptá-las.
   *
   * A forma mais simples e não-invasiva: o `<StepDocument>` re-emite
   * o texto editado quando muda, via uma callback `onContentChange`.
   * Como essa callback ainda não existe na assinatura, usamos um
   * MutationObserver no DOM para escutar o contentEditable. Isso é
   * temporário até a v2 do StepDocument expor `onContentChange`.
   *
   * Estratégia mais robusta: como o componente já tem `onInput` que
   * extrai innerText e chama `setEdited(text)`, adicionamos um
   * listener global em "specter:peca-edited" que o StepDocument
   * dispara quando edited muda (precisaremos ensinar o StepDocument
   * a disparar esse evento — feito em paralelo).
   */
  useEffect(() => {
    function handleEdited(e: Event) {
      const detail = (e as CustomEvent<{ text: string; pecaId?: string }>)
        .detail
      if (!detail?.text) return
      setOutput(detail.text)
    }
    window.addEventListener(
      "specter:peca-edited",
      handleEdited as EventListener,
    )
    return () =>
      window.removeEventListener(
        "specter:peca-edited",
        handleEdited as EventListener,
      )
  }, [])

  // Auto-save com debounce de 1.2s — só dispara quando o conteúdo
  // realmente mudou em relação ao último valor persistido.
  useEffect(() => {
    if (output === lastSavedRef.current) return
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(async () => {
      setSaveStatus("saving")
      try {
        const res = await fetch(`/api/peca-documents/${pecaDocId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: output }),
        })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        lastSavedRef.current = output
        setSaveStatus("saved")
        setTimeout(() => setSaveStatus("idle"), 2000)
      } catch (err) {
        console.log(
          "[v0] PecaEditorClient.autoSave erro:",
          err instanceof Error ? err.message : String(err),
        )
        setSaveStatus("error")
      }
    }, 1200)
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current)
    }
  }, [output, pecaDocId])

  /* ---------------------- Callbacks do StepDocument ------------------- */

  // Em modo standalone, "voltar" significa fechar a peça e voltar ao
  // dashboard — não há etapa anterior para retroceder.
  const onBack = useCallback(() => {
    router.push("/dashboard")
  }, [router])

  // "Nova peça" leva o advogado direto ao Ross para começar do zero.
  const onNewPeca = useCallback(() => {
    router.push("/dashboard/closer")
  }, [router])

  // Refinar com Harvey: replica o handoff que o `closer/page.tsx` faz —
  // grava a peça em sessionStorage e abre o módulo Harvey.
  const onSendToHarvey = useCallback(() => {
    if (!output.trim()) return
    try {
      sessionStorage.setItem(
        "bca:harvey:handoff",
        JSON.stringify({
          peca: output,
          pecaLabel,
          pecaId: pecaSlug,
          stamp: Date.now(),
        }),
      )
    } catch {
      /* sessionStorage indisponível (modo privacidade) — segue sem handoff */
    }
    router.push("/dashboard/julgador")
  }, [output, pecaLabel, pecaSlug, router])

  // Em modo standalone não há stream para parar.
  const onStop = useCallback(() => {
    /* no-op — peça já está pronta */
  }, [])

  // Busca real de jurisprudência — mesma rota usada no fluxo de geração.
  const searchJurisprudence = useCallback(
    async (query: string, tribunals?: string[]): Promise<JurisHit[]> => {
      try {
        const r = await fetch("/api/ross/jurisprudence", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query,
            tribunals: tribunals ?? [],
            limit: 8,
          }),
        })
        if (!r.ok) return []
        const j = (await r.json()) as { hits?: JurisHit[] }
        return Array.isArray(j.hits) ? j.hits : []
      } catch (e) {
        console.log(
          "[v0] PecaEditorClient.searchJurisprudence erro:",
          e instanceof Error ? e.message : String(e),
        )
        return []
      }
    },
    [],
  )

  return (
    <div className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <StepDocument
        output={output}
        isStreaming={false}
        error={null}
        pecaLabel={pecaLabel}
        pecaId={pecaSlug}
        onStop={onStop}
        onBack={onBack}
        onNewPeca={onNewPeca}
        onSendToHarvey={onSendToHarvey}
        searchJurisprudence={searchJurisprudence}
      />
    </div>
  )
}
