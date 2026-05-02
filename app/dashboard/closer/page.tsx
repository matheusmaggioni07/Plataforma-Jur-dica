"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Search, X } from "lucide-react"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import { PageHeader } from "@/components/dashboard/page-header"
import { useTextStream } from "@/hooks/use-text-stream"
import { getPecaById, type Peca } from "@/lib/ai/peca-catalog"

import {
  WizardStepper,
  type RossStepId,
} from "@/components/ross/wizard-stepper"
import { RossLoadingScreen } from "@/components/ross/loading-screen"
import { StepCatalog } from "@/components/ross/step-catalog"
import {
  StepForm,
  type StepFormConfig,
} from "@/components/ross/step-form"
import { StepTribunals } from "@/components/ross/step-tribunals"
import { StepQuestions } from "@/components/ross/step-questions"
import {
  StepOutline,
  type JurisHit,
  type OutlineTopic,
} from "@/components/ross/step-outline"
import { StepDocument } from "@/components/ross/step-document"
import type { RossQuestion } from "@/app/api/ross/questions/route"

/**
 * Fases granulares — algumas mapeiam para uma única "etapa" no stepper
 * (ex.: `loading-questions` e `questions` ambas vivem em "questions").
 */
type Phase =
  | "catalog"
  | "form"
  | "tribunals"
  | "loading-questions"
  | "questions"
  | "loading-outline"
  | "outline"
  | "output"

function phaseToStepId(phase: Phase): RossStepId {
  if (phase === "loading-questions") return "questions"
  if (phase === "loading-outline") return "outline"
  return phase
}

const INITIAL_CONFIG: StepFormConfig = {
  extension: "objetivo",
  style: "",
  autoJurisprudence: true,
}

export default function CloserPage() {
  const router = useRouter()

  const [phase, setPhase] = useState<Phase>("catalog")
  const [peca, setPeca] = useState<Peca | null>(null)

  // Os campos da peça e a configuração ficam separados para casarem com
  // o contrato real do `StepForm` (`values` × `config`).
  const [values, setValues] = useState<Record<string, string>>({})
  const [config, setConfig] = useState<StepFormConfig>(INITIAL_CONFIG)

  const [tribunals, setTribunals] = useState<string[]>([])

  const [questions, setQuestions] = useState<RossQuestion[]>([])
  const [questionAnswers, setQuestionAnswers] = useState<Record<string, string>>(
    {},
  )

  const [topics, setTopics] = useState<OutlineTopic[]>([])

  // Briefing recebido do Sherlock — exibido em banner persistente.
  const [sherlockIntel, setSherlockIntel] = useState<{
    target: string
    context: string
  } | null>(null)
  const [showIntel, setShowIntel] = useState(false)

  const { output, isStreaming, error, run, stop, reset } = useTextStream()

  /* ----------------------- Persistência da peça ------------------------ */
  //
  // O backend (`/api/closer` + `instrumentTextStream`) já salva a peça em
  // `peca_documents` quando o stream do Ross termina — mas o stream só
  // carrega TEXTO, não devolve o id da row criada. Para que as edições
  // posteriores do advogado (texto inline + jurisprudência inserida via
  // modal) sejam persistidas, descobrimos o id consultando a rota
  // `/api/peca-documents/latest?peca_type=...` logo após o stream fechar.
  //
  // Em seguida, qualquer mudança no texto (capturada pelo evento global
  // `specter:peca-edited` que o `<StepDocument>` dispara a cada `onInput`
  // do contentEditable) é persistida via PATCH com debounce de 1.2s.
  // Mesmo se o advogado fechar a aba, as edições ficam salvas no banco.
  const [pecaDocId, setPecaDocId] = useState<string | null>(null)
  const lastSavedRef = useRef<string>("")
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const editedRef = useRef<string>("")

  // Quando o stream termina (deixa de ser streaming e há output), buscamos
  // o id da peça mais recente daquele tipo. Tentamos por até 6s com backoff
  // — em casos raros o flush do `instrumentTextStream` ainda não persistiu
  // quando o cliente já fechou o stream.
  useEffect(() => {
    if (isStreaming) return
    if (!peca) return
    if (!output.trim()) return
    if (pecaDocId) return // já temos id, não buscar de novo

    let cancelled = false
    const attempts = [400, 800, 1500, 3000] // ms

    async function tryFetchId(idx = 0): Promise<void> {
      if (cancelled) return
      try {
        const r = await fetch(
          `/api/peca-documents/latest?peca_type=${encodeURIComponent(peca!.id)}`,
          { cache: "no-store" },
        )
        if (r.ok) {
          const j = (await r.json()) as {
            peca?: { id: string; content?: string } | null
          }
          if (j.peca?.id && !cancelled) {
            setPecaDocId(j.peca.id)
            // Inicializa baseline para evitar PATCH desnecessário logo
            // após carregar (o conteúdo do banco já é o stream completo).
            lastSavedRef.current = j.peca.content ?? output
            return
          }
        }
      } catch (e) {
        console.log(
          "[v0] closer.fetchPecaId erro (tentativa", idx + 1, "):",
          e instanceof Error ? e.message : String(e),
        )
      }
      if (idx + 1 < attempts.length && !cancelled) {
        setTimeout(() => tryFetchId(idx + 1), attempts[idx]!)
      }
    }
    setTimeout(() => tryFetchId(0), attempts[0]!)
    return () => {
      cancelled = true
    }
  }, [isStreaming, output, peca, pecaDocId])

  // Escuta edições inline + inserção de jurisprudência. O `<StepDocument>`
  // emite `specter:peca-edited` em cada onInput do contentEditable e em
  // cada `attachJurisToDoc`. Aqui fazemos PATCH com debounce de 1.2s.
  useEffect(() => {
    if (!pecaDocId) return

    function handleEdited(e: Event) {
      const detail = (e as CustomEvent<{ text: string; pecaId?: string }>)
        .detail
      if (!detail?.text) return
      editedRef.current = detail.text

      if (saveTimer.current) clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(async () => {
        const next = editedRef.current
        if (next === lastSavedRef.current) return
        try {
          const res = await fetch(`/api/peca-documents/${pecaDocId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ content: next }),
          })
          if (res.ok) {
            lastSavedRef.current = next
          } else {
            console.log("[v0] closer.autoSave HTTP", res.status)
          }
        } catch (err) {
          console.log(
            "[v0] closer.autoSave erro:",
            err instanceof Error ? err.message : String(err),
          )
        }
      }, 1200)
    }

    window.addEventListener(
      "specter:peca-edited",
      handleEdited as EventListener,
    )
    return () => {
      window.removeEventListener(
        "specter:peca-edited",
        handleEdited as EventListener,
      )
      if (saveTimer.current) clearTimeout(saveTimer.current)
    }
  }, [pecaDocId])

  // Resetar id quando o usuário inicia uma nova peça (selectPeca/backToCatalog).
  // Isso evita que edições de uma peça nova sejam salvas no doc da anterior.
  useEffect(() => {
    if (phase === "catalog") {
      setPecaDocId(null)
      lastSavedRef.current = ""
      editedRef.current = ""
    }
  }, [phase])

  /* --------------------- Handoff Sherlock → Ross --------------------- */
  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      const raw = sessionStorage.getItem("bca:ross:handoff")
      if (!raw) return
      const parsed = JSON.parse(raw) as {
        source?: string
        target?: string
        context?: string
      }
      if (parsed.source === "sherlock" && parsed.context && parsed.target) {
        setSherlockIntel({ target: parsed.target, context: parsed.context })
        sessionStorage.removeItem("bca:ross:handoff")
      }
    } catch {
      /* ignore */
    }
  }, [])

  /* --------------------- Handoff Ross → Harvey --------------------- */
  function sendToHarvey() {
    if (!output.trim() || !peca) return
    try {
      sessionStorage.setItem(
        "bca:harvey:handoff",
        JSON.stringify({
          peca: output,
          pecaLabel: peca.label,
          pecaId: peca.id,
          stamp: Date.now(),
        }),
      )
    } catch {
      /* ignore */
    }
    router.push("/dashboard/julgador")
  }

  /* ------------------------- Navegação --------------------------- */

  function selectPeca(pecaId: string) {
    const found = getPecaById(pecaId)
    if (!found) {
      console.error("[v0] Ross.selectPeca: peca não encontrada para id:", pecaId)
      return
    }
    setPeca(found)
    setValues({})
    setConfig(INITIAL_CONFIG)
    setTribunals([])
    setQuestions([])
    setQuestionAnswers({})
    setTopics([])
    reset()
    setPhase("form")
  }

  function backToCatalog() {
    stop()
    reset()
    setPeca(null)
    setPhase("catalog")
  }

  // Campos obrigatórios preenchidos? Usado para habilitar o "Continuar"
  // do StepForm e o jump pelo stepper.
  const requiredOk = useMemo(() => {
    if (!peca) return false
    return !peca.fields.some(
      (f) => f.required && !(values[f.id] ?? "").trim(),
    )
  }, [peca, values])

  async function fromTribunalsToQuestions() {
    if (!peca) return
    setPhase("loading-questions")

    // Salvaguarda última: se até a rota cair (rede off, bug),
    // o advogado vê pelo menos as perguntas universais — nunca tela vazia.
    const universalFallback: RossQuestion[] = [
      {
        id: "documentos-comprobatorios",
        label: "Quais documentos comprovam os fatos narrados?",
        hint: "Ross cita nominalmente como provas pré-constituídas e antecipa juntada na inicial.",
        placeholder: "Ex.: contrato assinado em 12/03/2024 (doc 03); e-mail de cobrança de 02/04/2024 (doc 05).",
      },
      {
        id: "expectativa-cliente",
        label: "Qual a expectativa concreta do cliente quanto ao resultado?",
        hint: "Resultado em valores, prazos ou conduta — Ross calibra os pedidos.",
        placeholder: "Ex.: rescisão + devolução integral + dano moral em valor médio + honorários.",
      },
      {
        id: "ponto-fragil",
        label: "Há algum ponto frágil que a parte contrária pode atacar?",
        hint: "Ross prepara contra-argumentação preventiva no Direito.",
        placeholder: "Ex.: ausência de notificação prévia formalizada por escrito.",
      },
      {
        id: "testemunhas",
        label: "Há testemunhas que possam corroborar a tese?",
        hint: "Nome e relação com os fatos — Ross pede oitiva no rol de provas.",
        placeholder: "Ex.: Sr. João, vizinho que presenciou o fato em 15/02/2024.",
      },
    ]

    try {
      const r = await fetch("/api/ross/questions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          pecaId: peca.id,
          values,
          sherlockIntel: sherlockIntel?.context ?? null,
        }),
      })

      let list: RossQuestion[] = []
      if (r.ok) {
        const j = await r.json().catch(() => ({}))
        if (Array.isArray(j?.questions)) list = j.questions as RossQuestion[]
      } else {
        console.error(
          "[v0] Ross.fromTribunalsToQuestions http",
          r.status,
          r.statusText,
        )
      }

      setQuestions(list.length > 0 ? list : universalFallback)
      setQuestionAnswers({})
      setPhase("questions")
    } catch (e) {
      console.error("[v0] Ross.fromTribunalsToQuestions error:", e)
      setQuestions(universalFallback)
      setQuestionAnswers({})
      setPhase("questions")
    }
  }

  /**
   * Fallback determinístico client-side: se a rota /api/ross/outline cair
   * por completo (rede off, função morta), o advogado ainda vê uma estrutura
   * canônica baseada em peca.spec.estrutura — nunca lista vazia.
   */
  function buildClientFallbackOutline(p: Peca): OutlineTopic[] {
    const base =
      p.spec.estrutura.length > 0
        ? p.spec.estrutura
        : [
            "Endereçamento e qualificação das partes",
            "I — Dos Fatos",
            "II — Do Direito",
            "III — Dos Pedidos",
            "IV — Das Provas",
            "Fecho com pedido de deferimento",
          ]
    return base.slice(0, 10).map((raw, i) => {
      const title = raw
        .replace(/^[IVX]+\s*[—-]\s*/i, "")
        .replace(/^\d+\s*[—-]\s*/i, "")
        .replace(/^[A-Z]\)\s*/i, "")
        .trim()
        .toUpperCase()
      return {
        id: `fb_${i + 1}_${Math.random().toString(36).slice(2, 7)}`,
        number: String(i + 1),
        title,
        strategy:
          "Estrutura canônica para esta peça. Edite a redação a partir dos dados do caso quando o serviço de IA voltar.",
        content:
          "[O serviço de IA do Ross está temporariamente indisponível. Edite este bloco com o conteúdo manual do tópico — ele será levado verbatim para a peça final.]",
        jurisprudence: [],
        subtopics: [],
      }
    })
  }

  async function fromQuestionsToOutline() {
    if (!peca) return
    setPhase("loading-outline")
    try {
      const r = await fetch("/api/ross/outline", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          pecaId: peca.id,
          values,
          tribunals,
          questionAnswers,
          sherlockIntel: sherlockIntel?.context ?? null,
          extension: config.extension,
          style: config.style || null,
        }),
      })

      let list: OutlineTopic[] = []
      if (r.ok) {
        const j = await r.json().catch(() => ({}))
        if (Array.isArray(j?.topics)) {
          list = (j.topics as OutlineTopic[]).map((t) => ({
            ...t,
            jurisprudence: t.jurisprudence ?? [],
            subtopics: (t.subtopics ?? []).map((s) => ({
              ...s,
              jurisprudence: s.jurisprudence ?? [],
            })),
          }))
        }
      } else {
        console.error(
          "[v0] Ross.fromQuestionsToOutline http",
          r.status,
          r.statusText,
        )
      }

      // Salvaguarda última: se a rota voltou vazio, usa o fallback canônico
      // do cliente para o advogado nunca ver tela em branco.
      setTopics(list.length > 0 ? list : buildClientFallbackOutline(peca))
      setPhase("outline")
    } catch (e) {
      console.error("[v0] Ross.fromQuestionsToOutline error:", e)
      setTopics(buildClientFallbackOutline(peca))
      setPhase("outline")
    }
  }

  /**
   * Pré-busca de jurisprudência ao entrar na Etapa 5 quando o advogado deixou
   * "Jurisprudência automática" ligada. Cobre TODOS os capítulos e subtópicos
   * que tratam de matéria de direito (DIREITO / MÉRITO / FUNDAMENTOS / TESE /
   * APLICAÇÃO / RESPONSABILIDADE / DANOS / PRECEDENTES), com até 2 hits cada.
   * O advogado ainda pode buscar mais hits manualmente por tópico ou remover
   * os automáticos.
   */
  const autoJurisRunRef = useRef<string | null>(null)
  useEffect(() => {
    if (phase !== "outline") return
    if (!peca) return
    if (!config.autoJurisprudence) return
    if (topics.length === 0) return

    // chave única do "run" — evita disparar múltiplas vezes se topics
    // mudarem por edição manual.
    const runKey = `${peca.id}:${topics.length}`
    if (autoJurisRunRef.current === runKey) return
    autoJurisRunRef.current = runKey

    const matchesLegal = (title: string) =>
      /direito|m[ée]rito|fundament|tese|aplica[çc][ãa]o|responsabilid|dano|precedent|cdc|c[óo]digo|teoria|inadimpl|consumo|nulidade|revis|preced|culpa|dolo/i.test(
        title,
      )

    type AutoTarget =
      | { kind: "topic"; topicId: string; query: string }
      | { kind: "sub"; topicId: string; subId: string; query: string }

    const targets: AutoTarget[] = []

    for (const t of topics) {
      // Capítulo principal
      if (matchesLegal(t.title) && (t.jurisprudence ?? []).length === 0) {
        targets.push({
          kind: "topic",
          topicId: t.id,
          query: `${peca.label} ${t.title}`,
        })
      }
      // Subtópicos
      for (const s of t.subtopics ?? []) {
        if (matchesLegal(s.title) && (s.jurisprudence ?? []).length === 0) {
          targets.push({
            kind: "sub",
            topicId: t.id,
            subId: s.id,
            query: `${peca.label} ${s.title}`,
          })
        }
      }
    }

    // Cap defensivo (8 buscas paralelas no máximo) para não estourar quota
    const capped = targets.slice(0, 8)
    if (capped.length === 0) return

    let cancelled = false

    Promise.all(
      capped.map(async (tg) => {
        try {
          const r = await fetch("/api/ross/jurisprudence", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              query: tg.query,
              tribunals,
              max: 2,
            }),
          })
          if (!r.ok) return { tg, hits: [] as JurisHit[] }
          const j = await r.json().catch(() => ({}))
          const hits: JurisHit[] = Array.isArray(j?.hits)
            ? (j.hits as JurisHit[]).slice(0, 2)
            : []
          return { tg, hits }
        } catch (e) {
          console.error("[v0] Ross.autoJurisprudence error:", e)
          return { tg, hits: [] as JurisHit[] }
        }
      }),
    ).then((results) => {
      if (cancelled) return
      const usable = results.filter((r) => r.hits.length > 0)
      if (usable.length === 0) return

      setTopics((prev) =>
        prev.map((t) => {
          // Hits para o capítulo principal
          const topicHits = usable
            .filter((r) => r.tg.kind === "topic" && r.tg.topicId === t.id)
            .flatMap((r) => r.hits)

          // Hits para subtópicos do capítulo
          const subUpdates = (t.subtopics ?? []).map((s) => {
            const subHits = usable
              .filter(
                (r) =>
                  r.tg.kind === "sub" &&
                  r.tg.topicId === t.id &&
                  r.tg.subId === s.id,
              )
              .flatMap((r) => r.hits)
            if (subHits.length === 0) return s
            // dedup por link
            const existing = new Set((s.jurisprudence ?? []).map((j) => j.link))
            const fresh = subHits.filter((h) => !existing.has(h.link))
            return {
              ...s,
              jurisprudence: [...(s.jurisprudence ?? []), ...fresh],
            }
          })

          if (topicHits.length === 0 && subUpdates === t.subtopics) return t

          const existingTopic = new Set(
            (t.jurisprudence ?? []).map((j) => j.link),
          )
          const freshTopic = topicHits.filter(
            (h) => !existingTopic.has(h.link),
          )

          return {
            ...t,
            jurisprudence: [...(t.jurisprudence ?? []), ...freshTopic],
            subtopics: subUpdates,
          }
        }),
      )
    })

    return () => {
      cancelled = true
    }
  }, [phase, peca, topics, config.autoJurisprudence, tribunals])

  async function searchJurisprudence(query: string): Promise<JurisHit[]> {
    try {
      const r = await fetch("/api/ross/jurisprudence", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query, tribunals, limit: 8 }),
      })
      const j = await r.json()
      return Array.isArray(j.hits) ? j.hits : []
    } catch (e) {
      console.error("[v0] Ross.searchJurisprudence error:", e)
      return []
    }
  }

  function generateFinal() {
    if (!peca) return
    setPhase("output")
    run({
      endpoint: "/api/closer",
      body: {
        pecaId: peca.id,
        values,
        sherlockIntel: sherlockIntel?.context ?? null,
        refinement: {
          tribunals,
          questionAnswers,
          outline: topics.map((t) => ({
            number: t.number,
            title: t.title,
            strategy: t.strategy,
            content: t.content,
            jurisprudence: t.jurisprudence,
            subtopics: t.subtopics.map((s) => ({
              number: s.number,
              title: s.title,
              strategy: s.strategy,
              content: s.content,
              jurisprudence: s.jurisprudence,
            })),
          })),
          extension: config.extension,
          style: config.style || null,
          // Mimetização de estilo: importada da Etapa 02 quando o advogado
          // colou ou subiu uma peça de exemplo.
          styleSample: config.styleSample ?? null,
          styleProfile: config.styleProfile ?? null,
          autoJurisprudence: config.autoJurisprudence,
        },
      },
    })
  }

  /* ------------------------ Stepper jump ------------------------ */

  const reachable = useMemo<RossStepId[]>(() => {
    const list: RossStepId[] = ["catalog"]
    if (peca) list.push("form")
    if (requiredOk) list.push("tribunals")
    if (requiredOk) list.push("questions")
    if (topics.length > 0) list.push("outline")
    if (output.trim()) list.push("output")
    return list
  }, [peca, requiredOk, topics.length, output])

  function jumpTo(id: RossStepId) {
    if (id === "catalog") return backToCatalog()
    setPhase(id as Phase)
  }

  /* ----------------------------- Render ---------------------------- */

  const pecaLabel = peca?.label ?? ""

  return (
    <>
      <DashboardTopbar subtitle="Módulo I · Ross — Redator forense" />
      <PageHeader
        index="I"
        eyebrow="Ross"
        title={
          <>
            A peça perfeita,{" "}
            <span className="font-serif italic text-foreground">
              do jeito que o expert escreveria
            </span>
            .
          </>
        }
        description="Cinco etapas até a peça pronta: escolha a peça, traga os fatos, defina os tribunais alvo, responda às perguntas que a IA faz para entender o caso e revise a estrutura proposta — com jurisprudência real e clicável de fontes oficiais."
      />

      <div className="px-6 py-8 lg:px-8">
        {/* Briefing Sherlock — banner persistente */}
        {sherlockIntel && phase !== "output" ? (
          <div className="glass-card mb-5 flex flex-col gap-3 rounded-2xl border border-asset-green/40 bg-asset-green/[0.04] p-4">
            <div className="flex items-start gap-3 sm:items-center">
              <span
                aria-hidden
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-asset-green/40 bg-asset-green/10 text-asset-green"
              >
                <Search className="h-4 w-4" strokeWidth={1.6} />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="text-[10px] uppercase tracking-[0.22em] text-asset-green">
                  Briefing recebido do Sherlock
                </p>
                <p className="text-sm text-foreground">
                  Inteligência sobre{" "}
                  <span className="font-mono">{sherlockIntel.target}</span> será
                  usada como contexto técnico na peça.
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => setShowIntel((v) => !v)}
                  className="rounded-md border border-asset-green/40 bg-asset-green/10 px-2.5 py-1 text-[10px] uppercase tracking-[0.18em] text-asset-green transition-colors hover:bg-asset-green/15"
                >
                  {showIntel ? "Ocultar" : "Ver briefing"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSherlockIntel(null)
                    setShowIntel(false)
                  }}
                  className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground"
                  aria-label="Remover briefing do Sherlock"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            {showIntel ? (
              <pre className="mt-1 max-h-72 overflow-auto rounded-md border border-asset-green/30 bg-background/60 p-3 font-mono text-[11px] leading-relaxed text-muted-foreground">
                {sherlockIntel.context}
              </pre>
            ) : null}
          </div>
        ) : null}

        {/* Stepper */}
        {phase !== "catalog" ? (
          <div className="mb-8">
            <WizardStepper
              currentId={phaseToStepId(phase)}
              reachable={reachable}
              onJumpTo={jumpTo}
            />
          </div>
        ) : null}

        {/* === PHASES === */}

        {phase === "catalog" && <StepCatalog onSelect={selectPeca} />}

        {phase === "form" && peca && (
          <StepForm
            peca={peca}
            values={values}
            onValuesChange={setValues}
            config={config}
            onConfigChange={setConfig}
            onBack={backToCatalog}
            onNext={() => setPhase("tribunals")}
            disabled={!requiredOk}
          />
        )}

        {phase === "tribunals" && peca && (
          <StepTribunals
            selected={tribunals}
            onChange={setTribunals}
            onBack={() => setPhase("form")}
            onNext={fromTribunalsToQuestions}
          />
        )}

        {phase === "loading-questions" && (
          <RossLoadingScreen
            title="Gerando perguntas personalizadas..."
            description="Isso pode levar até alguns segundos. Por favor, não feche essa janela."
            steps={[
              "Analisando os fatos do caso",
              "Identificando lacunas",
              "Calibrando perguntas para a peça escolhida",
              "Filtrando o que é essencial",
            ]}
          />
        )}

        {phase === "questions" && peca && (
          <StepQuestions
            pecaLabel={pecaLabel}
            questions={questions}
            answers={questionAnswers}
            onAnswerChange={setQuestionAnswers}
            onBack={() => setPhase("tribunals")}
            onNext={fromQuestionsToOutline}
            onSkip={fromQuestionsToOutline}
          />
        )}

        {phase === "loading-outline" && (
          <RossLoadingScreen
            title="Preparando a estrutura da peça..."
            description="Tempo estimado: até 1 minuto. Por favor, não feche essa janela."
            steps={[
              "Mapeando teses centrais",
              "Distribuindo fundamentos por tópico",
              "Buscando jurisprudência nos tribunais selecionados",
              "Numerando subtópicos",
            ]}
          />
        )}

        {phase === "outline" && peca && (
          <StepOutline
            pecaLabel={pecaLabel}
            topics={topics}
            onChange={setTopics}
            searchJurisprudence={searchJurisprudence}
            onBack={() => setPhase("questions")}
            onGenerate={generateFinal}
          />
        )}

        {phase === "output" && peca && (
          <StepDocument
            output={output}
            isStreaming={isStreaming}
            error={error}
            pecaLabel={peca.label}
            pecaId={peca.id}
            onStop={stop}
            onBack={() => {
              stop()
              reset()
              setPhase("outline")
            }}
            onNewPeca={backToCatalog}
            onSendToHarvey={sendToHarvey}
            searchJurisprudence={async (query, tribunalsArg) => {
              try {
                const r = await fetch("/api/ross/jurisprudence", {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({
                    query,
                    tribunals: tribunalsArg ?? tribunals,
                    limit: 8,
                  }),
                })
                const j = await r.json()
                return Array.isArray(j.hits) ? j.hits : []
              } catch (e) {
                console.error("[v0] StepDocument.searchJurisprudence:", e)
                return []
              }
            }}
          />
        )}
      </div>
    </>
  )
}
