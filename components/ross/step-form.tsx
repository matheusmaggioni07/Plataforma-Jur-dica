"use client"

import {
  ArrowLeft,
  ArrowRight,
  Check,
  FileUp,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react"
import { useRef, useState } from "react"
import type { Peca, PecaField } from "@/lib/ai/peca-catalog"
import {
  extractStyleProfile,
  extractTextFromFile,
  styleProfileToPrompt,
  type StyleProfile,
} from "@/lib/ai/style-extractor"

/**
 * Configuração extra do formulário (extensão, estilo, jurisprudência
 * automática). Mantida fora de `values` para não poluir o objeto que
 * vai como `values` para a API — esta config tem propósito próprio.
 *
 * `styleSample` e `styleProfile` são preenchidos quando o advogado importa
 * uma peça anterior (ou cola um trecho) para a IA mimetizar a redação.
 */
export interface StepFormConfig {
  extension: "objetivo" | "extensivo"
  /** Texto livre (ex.: "técnico-doutrinário, direto e elegante"). Continua suportado. */
  style: string
  autoJurisprudence: boolean
  /** Trecho da peça de referência (até ~4000 chars) — vai literal para o prompt. */
  styleSample?: string
  /** Resumo estilístico extraído do trecho (cadência, conectores, tom). */
  styleProfile?: string
  /** Nome do arquivo importado, só para feedback visual. */
  styleSourceName?: string
}

interface Props {
  peca: Peca
  values: Record<string, string>
  onValuesChange: (next: Record<string, string>) => void
  config: StepFormConfig
  onConfigChange: (next: StepFormConfig) => void
  onBack: () => void
  onNext: () => void
  /** Quando `true`, o botão de avançar fica desabilitado (campo obrigatório vazio). */
  disabled?: boolean
}

const STYLE_SAMPLE_LIMIT = 4000

export function StepForm({
  peca,
  values,
  onValuesChange,
  config,
  onConfigChange,
  onBack,
  onNext,
  disabled,
}: Props) {
  function setValue(id: string, v: string) {
    onValuesChange({ ...values, [id]: v })
  }

  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <span className="text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
            Etapa 02 · Caso
          </span>
          <span aria-hidden className="h-px flex-1 bg-border" />
          <span className="text-[10px] uppercase tracking-[0.18em] text-foreground/70">
            {peca.label}
          </span>
        </div>
        <h2 className="font-serif text-2xl tracking-tight text-foreground sm:text-3xl">
          Conte ao Ross os fatos do caso.
        </h2>
        <p className="max-w-2xl text-pretty text-sm leading-relaxed text-muted-foreground">
          Quanto mais específico, melhor. Tudo o que está aqui vira fundamento
          concreto na peça — o que faltar, o Ross marca como placeholder
          explícito, sem inventar.
        </p>
      </header>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="glass-card flex flex-col gap-4 rounded-2xl p-5 lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            {peca.fields.map((field) => (
              <DynamicField
                key={field.id}
                field={field}
                value={values[field.id] ?? ""}
                onChange={(v) => setValue(field.id, v)}
              />
            ))}
          </div>
        </div>

        <aside className="glass-card flex flex-col gap-5 rounded-2xl p-5">
          <div className="flex flex-col gap-1.5">
            <h3 className="font-serif text-lg tracking-tight text-foreground">
              Configurações
            </h3>
            <p className="text-[12px] leading-relaxed text-muted-foreground">
              Ajustes finos sobre como o Ross entrega a peça.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
              Extensão da peça
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(["objetivo", "extensivo"] as const).map((ext) => {
                const active = config.extension === ext
                return (
                  <button
                    key={ext}
                    type="button"
                    onClick={() =>
                      onConfigChange({ ...config, extension: ext })
                    }
                    className={[
                      "flex flex-col items-start gap-1 rounded-md border px-3 py-2 text-left transition-colors",
                      active
                        ? "border-foreground bg-foreground/[0.06] text-foreground"
                        : "border-border/80 bg-secondary/40 text-muted-foreground hover:border-foreground/40 hover:text-foreground",
                    ].join(" ")}
                  >
                    <span className="text-[11px] font-medium uppercase tracking-[0.18em]">
                      {ext}
                    </span>
                    <span className="text-[10px] leading-relaxed text-muted-foreground/80">
                      {ext === "objetivo"
                        ? "Direto ao ponto"
                        : "Fundamentação ampla"}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label
              htmlFor="ross-style"
              className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground"
            >
              Tom geral{" "}
              <span className="text-muted-foreground/60">(opcional)</span>
            </label>
            <input
              id="ross-style"
              type="text"
              value={config.style}
              onChange={(e) =>
                onConfigChange({ ...config, style: e.target.value })
              }
              placeholder="Ex.: técnico-doutrinário, direto e elegante…"
              className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-foreground/40"
            />
          </div>

          <StyleImporter config={config} onConfigChange={onConfigChange} />

          <label className="flex cursor-pointer items-start gap-3 rounded-md border border-border/80 bg-secondary/40 px-3 py-2.5 text-left transition-colors hover:border-foreground/40">
            <input
              type="checkbox"
              checked={config.autoJurisprudence}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  autoJurisprudence: e.target.checked,
                })
              }
              className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-foreground"
            />
            <span className="flex flex-col gap-0.5">
              <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-foreground">
                Jurisprudência automática
              </span>
              <span className="text-[11px] leading-relaxed text-muted-foreground">
                Ross busca, na próxima etapa, jurisprudência REAL nos tribunais
                escolhidos e atribui aos tópicos pertinentes.
              </span>
            </span>
          </label>
        </aside>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-10 items-center gap-2 rounded-md border border-border/80 bg-secondary/40 px-4 text-xs uppercase tracking-[0.18em] text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
        >
          <ArrowLeft className="h-3 w-3" />
          Trocar peça
        </button>
        <div className="flex flex-wrap items-center gap-2">
          {disabled ? (
            <p className="text-[11px] text-muted-foreground/80">
              Preencha os campos obrigatórios marcados com{" "}
              <span className="text-destructive-foreground">*</span>.
            </p>
          ) : null}
          <button
            type="button"
            onClick={onNext}
            disabled={disabled}
            className="dark-button inline-flex h-10 items-center gap-2 rounded-md px-4 text-xs font-medium tracking-wide disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Selecionar tribunais
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  )
}

/* ----------------------------------------------------------------- */
/* Importador de estilo do advogado                                   */
/* ----------------------------------------------------------------- */

function StyleImporter({
  config,
  onConfigChange,
}: {
  config: StepFormConfig
  onConfigChange: (next: StepFormConfig) => void
}) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [pasteOpen, setPasteOpen] = useState(false)
  const [pasteValue, setPasteValue] = useState("")

  const hasSample = Boolean((config.styleSample ?? "").trim().length)
  const profile: StyleProfile | null = hasSample
    ? extractStyleProfile(config.styleSample ?? "")
    : null

  function applySample(text: string, sourceName?: string) {
    const trimmed = text.trim().slice(0, STYLE_SAMPLE_LIMIT)
    if (!trimmed) {
      setErr("O arquivo está vazio ou não contém texto extraível.")
      return
    }
    const prof = extractStyleProfile(trimmed)
    onConfigChange({
      ...config,
      styleSample: trimmed,
      styleProfile: styleProfileToPrompt(prof),
      styleSourceName: sourceName,
    })
    setErr(null)
  }

  function clearSample() {
    onConfigChange({
      ...config,
      styleSample: undefined,
      styleProfile: undefined,
      styleSourceName: undefined,
    })
    setErr(null)
    setPasteValue("")
    setPasteOpen(false)
  }

  async function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = "" // permite re-importar o mesmo arquivo
    if (!file) return
    setBusy(true)
    setErr(null)
    try {
      const text = await extractTextFromFile(file)
      applySample(text, file.name)
    } catch (caught) {
      const message =
        caught instanceof Error
          ? caught.message
          : "Não consegui ler este arquivo."
      setErr(message)
    } finally {
      setBusy(false)
    }
  }

  function applyPaste() {
    if (!pasteValue.trim()) {
      setErr("Cole um trecho da peça antes de salvar.")
      return
    }
    applySample(pasteValue, "Trecho colado manualmente")
    setPasteOpen(false)
    setPasteValue("")
  }

  return (
    <div className="flex flex-col gap-2 rounded-md border border-border/80 bg-secondary/40 p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-foreground">
            Estilo do advogado
          </span>
          <span className="text-[11px] leading-relaxed text-muted-foreground">
            Suba uma peça anterior (.txt ou .docx) ou cole um trecho — o Ross
            absorve cadência, vocabulário e tom para escrever no seu jeito.
          </span>
        </div>
        {hasSample ? (
          <button
            type="button"
            onClick={clearSample}
            className="rounded-md border border-border bg-background/40 p-1.5 text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground"
            aria-label="Remover estilo importado"
            title="Remover estilo importado"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        ) : null}
      </div>

      {hasSample && profile ? (
        <div className="flex flex-col gap-2 rounded-md border border-asset-green/40 bg-asset-green/10 p-2.5">
          <div className="flex items-center gap-2 text-asset-green">
            <Check className="h-3.5 w-3.5" />
            <span className="text-[11px] font-medium uppercase tracking-[0.18em]">
              Estilo importado
            </span>
          </div>
          {config.styleSourceName ? (
            <p className="truncate text-[11px] text-foreground">
              {config.styleSourceName}
            </p>
          ) : null}
          <ul className="flex flex-col gap-0.5 text-[11px] leading-relaxed text-muted-foreground">
            <li>
              Tom: <span className="text-foreground">{profile.tone.replace(/-/g, " ")}</span>
            </li>
            <li>
              Cadência:{" "}
              <span className="text-foreground">
                {profile.avgParagraphWords} palavras/parágrafo
              </span>
            </li>
            <li>
              Capítulos:{" "}
              <span className="text-foreground">
                {profile.chapterStyle === "roman"
                  ? "I, II, III"
                  : profile.chapterStyle === "decimal"
                    ? "1., 2., 3."
                    : "narrativo"}
              </span>
            </li>
            {profile.signaturePhrases.length > 0 ? (
              <li className="line-clamp-2">
                Conectores:{" "}
                <span className="text-foreground">
                  {profile.signaturePhrases.slice(0, 6).join(", ")}
                </span>
              </li>
            ) : null}
          </ul>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="inline-flex items-center justify-center gap-2 rounded-md border border-border bg-background/60 px-3 py-2 text-[11px] font-medium uppercase tracking-[0.16em] text-foreground transition-colors hover:border-foreground/40 disabled:opacity-60"
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileUp className="h-3.5 w-3.5" />
            )}
            Importar peça
          </button>
          <button
            type="button"
            onClick={() => setPasteOpen((v) => !v)}
            className="text-[11px] text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {pasteOpen ? "Cancelar colagem" : "ou colar trecho manualmente"}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept=".txt,.docx,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            onChange={onFileChange}
          />
        </div>
      )}

      {pasteOpen && !hasSample ? (
        <div className="flex flex-col gap-2">
          <textarea
            value={pasteValue}
            onChange={(e) => setPasteValue(e.target.value)}
            rows={5}
            placeholder="Cole aqui um trecho de uma peça anterior sua (até 4.000 caracteres). Ross usará apenas a cadência e o vocabulário, sem reaproveitar conteúdo."
            className="resize-none rounded-md border border-border/80 bg-background/60 px-3 py-2.5 text-[12px] leading-relaxed text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-foreground/40"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] text-muted-foreground/80">
              {pasteValue.length}/{STYLE_SAMPLE_LIMIT}
            </span>
            <button
              type="button"
              onClick={applyPaste}
              className="dark-button inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[10px] uppercase tracking-[0.18em]"
            >
              Salvar trecho
            </button>
          </div>
        </div>
      ) : null}

      {err ? (
        <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-2 text-[11px] text-destructive-foreground">
          <X className="mt-0.5 h-3 w-3 shrink-0" />
          <span>{err}</span>
        </div>
      ) : null}
    </div>
  )
}

/* ----------------------------------------------------------------- */
/* Campo dinâmico (mantido)                                           */
/* ----------------------------------------------------------------- */

function DynamicField({
  field,
  value,
  onChange,
}: {
  field: PecaField
  value: string
  onChange: (v: string) => void
}) {
  const labelEl = (
    <div className="flex items-center justify-between">
      <label
        htmlFor={field.id}
        className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground"
      >
        {field.label}
        {field.required ? (
          <span className="ml-1 text-destructive-foreground">*</span>
        ) : null}
      </label>
      {!field.required ? (
        <span className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground/60">
          opcional
        </span>
      ) : null}
    </div>
  )

  const wrapperClass =
    field.span === 2
      ? "flex flex-col gap-2 sm:col-span-2"
      : "flex flex-col gap-2"

  if (field.type === "textarea") {
    return (
      <div className={wrapperClass}>
        {labelEl}
        <textarea
          id={field.id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
          rows={field.rows ?? 4}
          className="resize-none rounded-md border border-border/80 bg-background/60 px-3 py-2.5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-foreground/40"
        />
        {field.hint ? (
          <p className="text-[11px] leading-relaxed text-muted-foreground/70">
            {field.hint}
          </p>
        ) : null}
      </div>
    )
  }

  if (field.type === "select") {
    return (
      <div className={wrapperClass}>
        {labelEl}
        <select
          id={field.id}
          value={value || (field.options?.[0]?.value ?? "")}
          onChange={(e) => onChange(e.target.value)}
          className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground outline-none transition-colors focus:border-foreground/40"
        >
          {(field.options ?? []).map((opt) => (
            <option
              key={opt.value}
              value={opt.value}
              className="bg-background text-foreground"
            >
              {opt.label}
            </option>
          ))}
        </select>
        {field.hint ? (
          <p className="text-[11px] leading-relaxed text-muted-foreground/70">
            {field.hint}
          </p>
        ) : null}
      </div>
    )
  }

  return (
    <div className={wrapperClass}>
      {labelEl}
      <input
        id={field.id}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={field.placeholder}
        className="h-10 rounded-md border border-border/80 bg-background/60 px-3 text-sm text-foreground placeholder:text-muted-foreground/60 outline-none transition-colors focus:border-foreground/40"
      />
      {field.hint ? (
        <p className="text-[11px] leading-relaxed text-muted-foreground/70">
          {field.hint}
        </p>
      ) : null}
    </div>
  )
}
