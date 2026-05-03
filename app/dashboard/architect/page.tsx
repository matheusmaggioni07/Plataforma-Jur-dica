"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { toast } from "sonner"
import {
  ArrowLeft,
  Cloud,
  CloudOff,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
} from "lucide-react"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import { PageHeader } from "@/components/dashboard/page-header"
import { TEMPLATES, type TemplateId, type ArchitectInput } from "@/lib/architect/templates"
import { TemplateCard } from "@/components/architect/template-card"
import { SitePreview } from "@/components/architect/site-preview"
import { MySitesPanel } from "@/components/architect/my-sites-panel"
import { AiEditPanel } from "@/components/architect/ai-edit-panel"
import { sanitizeContent } from "@/lib/architect/sanitize"
import { renderSite } from "@/lib/architect/skeletons"

const TONES = [
  "Sóbrio e premium",
  "Combativo e direto",
  "Acadêmico e técnico",
  "Próximo e humanizado",
] as const

export default function ArchitectPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  // Site solicitado via query string (?siteId=...). Disparado por:
  //  - clique em "Atividade recente" no dashboard (módulo Architect)
  //  - link de notificação
  //  - share de URL entre membros do mesmo escritório
  const requestedSiteId = searchParams.get("siteId")

  const [firmName, setFirmName] = useState("")
  const [areas, setAreas] = useState("")
  const [tone, setTone] = useState<string>(TONES[0])
  const [audience, setAudience] = useState("")
  const [edge, setEdge] = useState("")
  const [templateId, setTemplateId] = useState<TemplateId>("boutique-classic")
  const [includeTeam, setIncludeTeam] = useState(false)
  const [includeTestimonials, setIncludeTestimonials] = useState(true)
  const [contactEmail, setContactEmail] = useState("")
  const [contactPhone, setContactPhone] = useState("")
  const [contactCity, setContactCity] = useState("")

  const [html, setHtml] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /* ---------------- Persistência server-side ---------------- */
  // Quando o usuário gera um site (logado), criamos um row em
  // `published_sites` com is_published=false. Mantemos o id para todos os
  // auto-saves subsequentes (edição manual no painel Código + edição via IA).
  const [siteId, setSiteId] = useState<string | null>(null)
  const [ownerToken, setOwnerToken] = useState<string | null>(null)
  // saveStatus comunica visualmente o estado do auto-save: "idle" (nada
  // pendente), "pending" (debounce contando), "saving" (POST em voo),
  // "saved" (último save ok), "error" (último save falhou).
  const [saveStatus, setSaveStatus] = useState<
    "idle" | "pending" | "saving" | "saved" | "error"
  >("idle")
  // Incrementa para forçar a `MySitesPanel` a recarregar a lista
  // (após criar/atualizar/excluir).
  const [sitesReloadKey, setSitesReloadKey] = useState(0)
  // Guarda último payload salvo para evitar PATCHs sem mudança real.
  const lastSavedRef = useRef<{ html: string; firmName: string } | null>(null)
  // ID transitório do save em curso para descartar respostas atrasadas.
  const saveCounterRef = useRef(0)

  /**
   * Cria um rascunho persistido em `published_sites` com is_published=false.
   * Se o usuário não estiver logado, o endpoint inserts com user_id=null e
   * autoriza via owner_token (que guardamos em estado, não em localStorage).
   *
   * Falha silenciosa: persistência é "best-effort" — se o backend cair,
   * o usuário continua editando localmente. O HTML não some.
   */
  const persistDraft = useCallback(
    async (htmlValue: string, firmNameValue: string) => {
      if (!htmlValue || htmlValue.length < 200) return
      try {
        const res = await fetch("/api/architect/sites", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            html: htmlValue,
            firmName: firmNameValue,
            templateId,
            input: {
              firmName: firmNameValue,
              areas,
              tone,
              audience,
              edge,
              templateId,
              includeTeam,
              includeTestimonials,
              contactEmail,
              contactPhone,
              contactCity,
            },
          }),
        })
        const data = await res.json().catch(() => null)
        if (!res.ok || !data?.id) return
        setSiteId(data.id as string)
        setOwnerToken(
          typeof data.ownerToken === "string" ? data.ownerToken : null,
        )
        lastSavedRef.current = { html: htmlValue, firmName: firmNameValue }
        setSaveStatus("saved")
        setSitesReloadKey((k) => k + 1)
      } catch (err) {
        console.log(
          "[v0] persistDraft error:",
          err instanceof Error ? err.message : String(err),
        )
      }
    },
    [
      templateId,
      areas,
      tone,
      audience,
      edge,
      includeTeam,
      includeTestimonials,
      contactEmail,
      contactPhone,
      contactCity,
    ],
  )

  /**
   * Auto-save com debounce de 1.2s. Roda APÓS termos um siteId
   * (ou seja, após o draft inicial ter sido criado por persistDraft).
   * Compara com `lastSavedRef` para evitar PATCHs sem mudança.
   */
  useEffect(() => {
    if (!siteId) return
    if (!html || html.length < 200) return
    const last = lastSavedRef.current
    if (last && last.html === html && last.firmName === firmName) return

    setSaveStatus("pending")
    const timeout = setTimeout(async () => {
      const counter = ++saveCounterRef.current
      setSaveStatus("saving")
      try {
        const res = await fetch("/api/architect/sites", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: siteId,
            html,
            firmName: firmName || undefined,
            ownerToken: ownerToken ?? undefined,
          }),
        })
        if (!res.ok) {
          if (counter === saveCounterRef.current) setSaveStatus("error")
          return
        }
        // ignora respostas atrasadas (race condition em edição rápida)
        if (counter !== saveCounterRef.current) return
        lastSavedRef.current = { html, firmName }
        setSaveStatus("saved")
        setSitesReloadKey((k) => k + 1)
      } catch {
        if (counter === saveCounterRef.current) setSaveStatus("error")
      }
    }, 1200)

    return () => clearTimeout(timeout)
  }, [html, firmName, siteId, ownerToken])

  /**
   * Carrega um site existente da lista (clique em MySitesPanel).
   * Popula form + html. Se o site tiver `input` salvo, restaura todos
   * os campos do form para que edições via form continuem coerentes.
   */
  const handleLoadSite = useCallback(async (id: string) => {
    try {
      const res = await fetch(
        `/api/architect/sites?id=${encodeURIComponent(id)}`,
        { cache: "no-store" },
      )
      const data = await res.json().catch(() => null)
      if (!res.ok || !data?.site) {
        throw new Error(data?.error || "Site não encontrado.")
      }
      const s = data.site as {
        id: string
        firmName: string
        ownerToken: string
        html: string
        templateId: string | null
        input: ArchitectInput | null
      }
      setSiteId(s.id)
      setOwnerToken(s.ownerToken)
      setHtml(s.html)
      setFirmName(s.firmName || "")
      if (s.templateId && TEMPLATES.some((t) => t.id === s.templateId)) {
        setTemplateId(s.templateId as TemplateId)
      }
      if (s.input) {
        if (typeof s.input.areas === "string") setAreas(s.input.areas)
        if (typeof s.input.tone === "string") setTone(s.input.tone)
        if (typeof s.input.audience === "string") setAudience(s.input.audience)
        if (typeof s.input.edge === "string") setEdge(s.input.edge)
        if (typeof s.input.includeTeam === "boolean")
          setIncludeTeam(s.input.includeTeam)
        if (typeof s.input.includeTestimonials === "boolean")
          setIncludeTestimonials(s.input.includeTestimonials)
        if (typeof s.input.contactEmail === "string")
          setContactEmail(s.input.contactEmail)
        if (typeof s.input.contactPhone === "string")
          setContactPhone(s.input.contactPhone)
        if (typeof s.input.contactCity === "string")
          setContactCity(s.input.contactCity)
      }
      lastSavedRef.current = { html: s.html, firmName: s.firmName || "" }
      setSaveStatus("saved")
      setError(null)
      // Espelha o siteId carregado na URL para que: (a) o link seja
      // partilhável, (b) F5 mantenha o site aberto, (c) o useEffect de
      // auto-load não tente carregar de novo.
      router.replace(`/dashboard/architect?siteId=${s.id}`, { scroll: false })
      toast.success("Site carregado para edição.")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao carregar.")
    }
  }, [router])

  /**
   * Aplica novo HTML vindo da edição via IA. O auto-save dispara
   * automaticamente porque `html` mudou.
   */
  const handleAiEdit = useCallback((newHtml: string) => {
    setHtml(newHtml)
  }, [])

  /**
   * Auto-carrega site quando ?siteId=... está na URL. Disparado por:
   *  - clique em "Atividade recente" no dashboard (módulo Architect)
   *  - link de notificação
   *  - share de URL entre membros
   *
   * O ref `loadedFromUrlRef` evita refetch quando o usuário navega
   * dentro da própria ferramenta (e.g. clica em outro site na lista
   * "Meus sites" enquanto o siteId da URL ainda é o anterior).
   */
  const loadedFromUrlRef = useRef<string | null>(null)
  useEffect(() => {
    if (!requestedSiteId) return
    if (loadedFromUrlRef.current === requestedSiteId) return
    if (siteId === requestedSiteId) return // já carregado por outro caminho
    loadedFromUrlRef.current = requestedSiteId
    void handleLoadSite(requestedSiteId)
  }, [requestedSiteId, siteId, handleLoadSite])

  /**
   * Fallback client-side: monta o site direto no browser usando os mesmos
   * helpers puros do server (`sanitizeContent` + `renderSite`). Garante que
   * o usuário SEMPRE receba um site renderizável, mesmo que a IA esteja fora,
   * o backend caia, ou a network quebre. A copy é extraída dos campos do
   * próprio form — depois ele edita à vontade no painel "Código".
   */
  function buildLocallyFromForm(): string {
    const input: ArchitectInput = {
      firmName,
      areas,
      tone,
      audience,
      edge,
      templateId,
      includeTeam,
      includeTestimonials,
      contactEmail,
      contactPhone,
      contactCity,
    }
    const safe = sanitizeContent({}, input)
    return renderSite(templateId, safe)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!firmName.trim()) return

    setLoading(true)
    setError(null)
    setHtml("")

    try {
      const res = await fetch("/api/architect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firmName,
          areas,
          tone,
          audience,
          edge,
          templateId,
          includeTeam,
          includeTestimonials,
          contactEmail,
          contactPhone,
          contactCity,
        }),
      })

      const data = await res.json().catch(() => null)

      // Cada nova geração é um SITE NOVO — limpamos o vínculo com o draft
      // anterior antes de salvar, senão o auto-save sobrescreveria o site
      // antigo.
      setSiteId(null)
      setOwnerToken(null)
      lastSavedRef.current = null
      setSaveStatus("idle")

      // Caminho feliz: server entregou HTML válido (com IA ou fallback do server).
      if (res.ok && data?.html) {
        setHtml(data.html)
        if (data.usedFallback) {
          toast.info("Site gerado em modo local.", {
            description:
              "A IA está indisponível no momento — entregamos o site com a copy padrão. Edite à vontade no painel Código.",
          })
        }

        // O endpoint /api/architect agora persiste o site SINCRONAMENTE
        // antes da Response. Se trouxe siteId, amarra o editor direto
        // sem precisar do persistDraft (que é o caminho legado).
        if (typeof data.siteId === "string" && data.siteId) {
          setSiteId(data.siteId)
          setOwnerToken(
            typeof data.ownerToken === "string" ? data.ownerToken : null,
          )
          lastSavedRef.current = { html: data.html, firmName }
          setSaveStatus("saved")
          // Recarrega a lista "Meus sites" para mostrar o recém-criado.
          setSitesReloadKey((k) => k + 1)
          // Atualiza a URL com o siteId para que o link seja partilhável e
          // o reload da página mantenha o site aberto (sem submeter de novo).
          router.replace(`/dashboard/architect?siteId=${data.siteId}`, {
            scroll: false,
          })
        } else {
          // Fallback: rota antiga / persistência server falhou. Tenta persistir
          // do client mesmo — assim o usuário não perde o site gerado.
          void persistDraft(data.html, firmName)
        }
        return
      }

      // Caminho de degradação: server falhou (rede, 503, payload inválido).
      // Tentamos montar o site localmente no navegador para que o usuário
      // NUNCA fique travado com "ERRO AO CONSTRUIR".
      console.log("[v0] architect server falhou, fallback client-side", {
        status: res.status,
        body: data,
      })
      const localHtml = buildLocallyFromForm()
      setHtml(localHtml)
      toast.warning("IA temporariamente indisponível.", {
        description:
          "Geramos o site localmente com a copy padrão. Edite no painel Código e publique normalmente.",
      })
      void persistDraft(localHtml, firmName)
    } catch (err) {
      // Exceção de rede / parse — ainda assim entregamos o site local.
      console.log(
        "[v0] architect fetch fatal, fallback client-side:",
        err instanceof Error ? err.message : String(err),
      )
      try {
        const localHtml = buildLocallyFromForm()
        setHtml(localHtml)
        toast.warning("Sem conexão com a IA.", {
          description:
            "Site montado localmente com a copy padrão. Edite no painel Código e publique normalmente.",
        })
        void persistDraft(localHtml, firmName)
      } catch (innerErr) {
        // Se ATÉ o render local falhar, aí sim mostramos erro real.
        const msg =
          innerErr instanceof Error ? innerErr.message : String(innerErr)
        setError(msg)
      }
    } finally {
      setLoading(false)
    }
  }

  function handleReset() {
    setHtml("")
    setError(null)
    setFirmName("")
    setAreas("")
    setAudience("")
    setEdge("")
    setContactEmail("")
    setContactPhone("")
    setContactCity("")
    // Desfaz vínculo com o site persistido — próximo "Construir" cria draft novo.
    setSiteId(null)
    setOwnerToken(null)
    setSaveStatus("idle")
    lastSavedRef.current = null
  }

  /**
   * Sai do modo edição (site carregado) e volta à tela de criação de
   * site novo. Não destrói o site persistido — apenas desvincula o
   * editor para que o próximo "Construir" gere um draft novo.
   * Também limpa o ?siteId da URL para que recarregar a página não
   * traga o site de volta.
   */
  function handleNewSite() {
    handleReset()
    loadedFromUrlRef.current = null
    router.replace("/dashboard/architect", { scroll: false })
  }

  /**
   * Modo do editor: "create" mostra o form completo de geração (cenário
   * inicial / sem site carregado). "edit" mostra apenas o preview + IA
   * de edição (site recém-gerado ou carregado da lista).
   */
  const mode: "create" | "edit" = siteId || html ? "edit" : "create"

  return (
    <>
      <DashboardTopbar subtitle="Módulo VI · Architect" />
      <PageHeader
        index="VI"
        eyebrow="Architect"
        title={
          <>
            Sites institucionais de{" "}
            <span className="font-serif italic text-foreground">elite jurídica</span>.
          </>
        }
        description="Escolha um template profissional, descreva a banca e o Architect compila um site institucional completo, autocontido e pronto para deploy. Layouts esculpidos por designers — copy editorial gerada pela IA."
      />

      {/* ===================== Meus sites — picker ===================== */}
      <div className="px-4 sm:px-6 lg:px-8">
        <MySitesPanel
          reloadKey={sitesReloadKey}
          activeSiteId={siteId}
          onLoadSite={handleLoadSite}
        />
      </div>

      <div
        className={
          "px-4 py-6 sm:px-6 sm:py-8 lg:px-8 " +
          (mode === "create" ? "grid gap-5 lg:grid-cols-12" : "flex flex-col gap-5")
        }
      >
        {/* ===================== Coluna esquerda — Form (apenas modo "create") ===================== */}
        {mode === "create" ? (
        <form
          onSubmit={handleSubmit}
          className="glass-card flex min-w-0 flex-col gap-6 rounded-2xl p-5 sm:p-6 lg:col-span-5 xl:col-span-4"
        >
          {/* Header do form */}
          <div className="flex items-center gap-3 border-b border-border/60 pb-4">
            <span
              aria-hidden
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-foreground/25 bg-foreground/[0.06] text-foreground"
            >
              <Sparkles className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="font-serif text-base text-foreground">
                Geração de site
              </p>
              <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                Skeleton premium · Copy editorial IA
              </p>
            </div>
          </div>

          {/* ====================== Template selector ====================== */}
          <fieldset className="flex flex-col gap-3">
            <legend className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              [01] Template visual
            </legend>
            <div className="grid grid-cols-2 gap-2.5">
              {TEMPLATES.map((t) => (
                <TemplateCard
                  key={t.id}
                  template={t}
                  selected={templateId === t.id}
                  onSelect={() => setTemplateId(t.id)}
                />
              ))}
            </div>
          </fieldset>

          {/* ===================== Identidade da banca ===================== */}
          <div className="flex flex-col gap-4">
            <Field label="[02] Nome do escritório">
              <input
                type="text"
                value={firmName}
                onChange={(e) => setFirmName(e.target.value)}
                placeholder="Ex.: Maggioni Advogados Associados"
                required
                className={inputCls}
              />
            </Field>

            <Field label="[03] Áreas de atuação">
              <input
                type="text"
                value={areas}
                onChange={(e) => setAreas(e.target.value)}
                placeholder="Ex.: Empresarial, Tributário, Trabalhista"
                className={inputCls}
              />
            </Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="[04] Tom de voz">
                <select
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  className={inputCls}
                >
                  {TONES.map((t) => (
                    <option key={t} value={t} className="bg-background">
                      {t}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="[05] Cidade-sede">
                <input
                  type="text"
                  value={contactCity}
                  onChange={(e) => setContactCity(e.target.value)}
                  placeholder="Ex.: São Paulo"
                  className={inputCls}
                />
              </Field>
            </div>

            <Field label="[06] Público-alvo">
              <input
                type="text"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                placeholder="Ex.: C-level de empresas mid-market"
                className={inputCls}
              />
            </Field>

            <Field label="[07] Diferencial / posicionamento">
              <textarea
                value={edge}
                onChange={(e) => setEdge(e.target.value)}
                rows={4}
                placeholder="Ex.: Banca boutique que combina litígio agressivo com consultivo preventivo orientado a dados"
                className={`${inputCls} resize-none py-2.5 leading-relaxed`}
              />
            </Field>
          </div>

          {/* ============= Toggles de seções ============= */}
          <fieldset className="flex flex-col gap-2 rounded-lg border border-border/60 bg-background/30 p-3.5">
            <legend className="px-1 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              [08] Seções extras
            </legend>
            <Toggle
              label="Equipe / sócios"
              hint="3-4 sócios com bios curtas e LinkedIn"
              checked={includeTeam}
              onChange={setIncludeTeam}
            />
            <Toggle
              label="Depoimentos de clientes"
              hint="2-3 depoimentos verossímeis (sem nomes reais)"
              checked={includeTestimonials}
              onChange={setIncludeTestimonials}
            />
          </fieldset>

          {/* ============= Contato ============= */}
          <fieldset className="flex flex-col gap-3">
            <legend className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              [09] Contato (opcional)
            </legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="contato@banca.com.br"
                className={inputCls}
              />
              <input
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="(11) 3000-0000"
                className={inputCls}
              />
            </div>
          </fieldset>

          {/* ============= Actions ============= */}
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={loading || !firmName}
              className="dark-button inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-md px-4 text-xs font-medium tracking-wide disabled:opacity-60 sm:flex-none"
            >
              {loading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Construindo…
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Construir site
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={loading}
              className="inline-flex h-11 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-4 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground disabled:opacity-60"
            >
              <RotateCcw className="h-3 w-3" /> Limpar
            </button>
          </div>
        </form>
        ) : null}

        {/* ===================== Coluna direita — Preview + IA =====================
            Em modo "create": ocupa 7-8 colunas ao lado do form.
            Em modo "edit"  : ocupa toda a largura (sem form ao lado). */}
        <div
          className={
            "flex min-w-0 flex-col gap-4 " +
            (mode === "create" ? "lg:col-span-7 xl:col-span-8" : "")
          }
        >
          {/* Header do modo edição: nome do site + sair para a lista. */}
          {mode === "edit" ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-secondary/30 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={handleNewSite}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border/70 bg-background/60 px-2.5 text-[11px] uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
                  aria-label="Voltar e criar um novo site"
                >
                  <ArrowLeft className="h-3 w-3" /> Lista
                </button>
                <div className="min-w-0">
                  <p className="truncate font-serif text-sm text-foreground">
                    {firmName || "Site sem nome"}
                  </p>
                  <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                    Editando · {siteId ? "vinculado" : "sem persistência"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleNewSite}
                className="dark-button inline-flex h-9 items-center justify-center gap-1.5 rounded-md px-3 text-[11px] uppercase tracking-[0.16em]"
              >
                <Plus className="h-3 w-3" /> Novo site
              </button>
            </div>
          ) : null}

          {/* Indicador discreto de auto-save — só aparece quando há draft */}
          {siteId ? (
            <div className="flex flex-wrap items-center gap-3 rounded-md border border-border/60 bg-background/40 px-3 py-2 text-[11px] text-muted-foreground">
              <SaveBadge status={saveStatus} />
              <span className="text-muted-foreground/70">
                Rascunho salvo automaticamente — vinculado a este site.
              </span>
            </div>
          ) : null}

          {/* Edição via IA — só aparece quando há um site para editar.
              siteId+ownerToken habilitam persistência SÍNCRONA no endpoint:
              o HTML editado é salvo no banco ANTES da response chegar. */}
          {mode === "edit" ? (
            <AiEditPanel
              html={html}
              firmName={firmName}
              onApply={handleAiEdit}
              disabled={loading}
              siteId={siteId}
              ownerToken={ownerToken}
              onPersisted={(savedHtml) => {
                // O endpoint já salvou no banco — marca como salvo no
                // ref para o useEffect de auto-save NÃO disparar PATCH
                // duplicado pelo mesmo conteúdo. Usamos `savedHtml`
                // (vindo do response) e não o `html` do closure, porque
                // setHtml é assíncrono e ainda contém o valor antigo.
                lastSavedRef.current = { html: savedHtml, firmName }
                setSaveStatus("saved")
                setSitesReloadKey((k) => k + 1)
              }}
            />
          ) : null}

          <SitePreview
            html={html}
            onHtmlChange={setHtml}
            loading={loading}
            error={error}
            firmName={firmName}
          />
        </div>
      </div>
    </>
  )
}

/* ============================== Save badge ============================== */

function SaveBadge({
  status,
}: {
  status: "idle" | "pending" | "saving" | "saved" | "error"
}) {
  if (status === "saving" || status === "pending") {
    return (
      <span className="inline-flex items-center gap-1.5 text-foreground">
        <Loader2 className="h-3 w-3 animate-spin" />
        Salvando…
      </span>
    )
  }
  if (status === "error") {
    return (
      <span className="inline-flex items-center gap-1.5 text-destructive">
        <CloudOff className="h-3 w-3" />
        Erro ao salvar
      </span>
    )
  }
  if (status === "saved") {
    return (
      <span className="inline-flex items-center gap-1.5 text-foreground">
        <Cloud className="h-3 w-3" />
        Salvo
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-muted-foreground/70">
      <Cloud className="h-3 w-3" />
      Aguardando
    </span>
  )
}

/* ============================== Bits ============================== */

const inputCls =
  "h-10 w-full rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-foreground/40"

function Field({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  )
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string
  hint: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="group flex items-center justify-between gap-3 rounded-md px-1.5 py-2 text-left transition-colors hover:bg-background/60"
    >
      <span className="flex min-w-0 flex-col">
        <span className="text-sm text-foreground">{label}</span>
        <span className="text-[11px] leading-tight text-muted-foreground">
          {hint}
        </span>
      </span>
      <span
        aria-hidden
        className={
          "relative h-5 w-9 shrink-0 rounded-full transition-colors " +
          (checked ? "bg-foreground" : "bg-secondary")
        }
      >
        <span
          className={
            "absolute top-0.5 h-4 w-4 rounded-full bg-background shadow-sm transition-all " +
            (checked ? "left-[18px]" : "left-0.5")
          }
        />
      </span>
    </button>
  )
}
