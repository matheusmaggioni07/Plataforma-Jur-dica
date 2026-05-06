"use client"

import { useActionState, useState } from "react"
import Link from "next/link"
import { useFormStatus } from "react-dom"
import { Eye, EyeOff, Loader2 } from "lucide-react"
import { signupAction } from "@/lib/auth-actions"
import { initialAuthState } from "@/lib/auth-types"

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      className="dark-button mt-2 inline-flex h-12 items-center justify-center gap-2 rounded-md text-[13.5px] font-medium tracking-[0.005em] disabled:cursor-not-allowed disabled:opacity-70"
    >
      {pending ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          Validando OAB…
        </>
      ) : (
        <>Reivindicar acesso</>
      )}
    </button>
  )
}

const FIELD_INPUT =
  "h-12 rounded-md border border-border bg-card px-4 text-[14px] text-foreground placeholder:text-muted-foreground/55 outline-none transition-all focus:border-foreground/40 focus:ring-2 focus:ring-foreground/10"
const LABEL =
  "text-[10.5px] uppercase tracking-[0.24em] text-muted-foreground"
const HINT =
  "text-[10.5px] uppercase tracking-[0.24em] text-muted-foreground/65"

/**
 * Seccionais da OAB (27 UFs do Brasil). Mantido como const local
 * para o select — a fonte de verdade da validação é
 * `lib/oab/validate.ts`.
 */
const OAB_UFS = [
  "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA",
  "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN",
  "RO", "RR", "RS", "SC", "SE", "SP", "TO",
]

export function SignupForm() {
  const [state, formAction] = useActionState(signupAction, initialAuthState)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")

  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword
  const passwordsMismatch =
    confirmPassword.length > 0 && password !== confirmPassword

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      {/* Nome */}
      <div className="flex flex-col gap-2">
        <label htmlFor="name" className={LABEL}>
          Nome completo
        </label>
        <input
          id="name"
          name="name"
          type="text"
          autoComplete="name"
          placeholder="Seu nome"
          defaultValue={state?.values?.name ?? ""}
          className={FIELD_INPUT}
          required
        />
      </div>

      {/* E-mail */}
      <div className="flex flex-col gap-2">
        <label htmlFor="email" className={LABEL}>
          E-mail profissional
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="advogado@escritorio.adv.br"
          defaultValue={state?.values?.email ?? ""}
          className={FIELD_INPUT}
          required
        />
      </div>

      {/* OAB obrigatória — UF + número, validados contra o CNA */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <label htmlFor="oabNumber" className={LABEL}>
            Inscrição na OAB
          </label>
          <span className={HINT}>Obrigatório</span>
        </div>
        <div className="grid grid-cols-[110px_1fr] gap-2">
          <select
            id="oabUf"
            name="oabUf"
            defaultValue={state?.values?.oabUf ?? ""}
            className={
              FIELD_INPUT +
              " appearance-none bg-[length:14px] bg-[right_12px_center] bg-no-repeat pr-9"
            }
            style={{
              backgroundImage:
                "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%23999' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><polyline points='6 9 12 15 18 9'/></svg>\")",
            }}
            required
            aria-label="Seccional da OAB"
          >
            <option value="" disabled>
              UF
            </option>
            {OAB_UFS.map((uf) => (
              <option key={uf} value={uf}>
                {uf}
              </option>
            ))}
          </select>
          <input
            id="oabNumber"
            name="oabNumber"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="Ex.: 123456"
            defaultValue={state?.values?.oabNumber ?? ""}
            className={FIELD_INPUT}
            required
            pattern="[0-9]{1,7}"
            maxLength={7}
            aria-label="Número da OAB"
          />
        </div>
        <p className="text-[11px] leading-relaxed text-muted-foreground/85">
          Validamos sua inscrição no Cadastro Nacional dos Advogados.
        </p>
      </div>

      {/* Senha */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <label htmlFor="password" className={LABEL}>
            Senha
          </label>
          <span className={HINT}>Mín. 6 caracteres</span>
        </div>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="••••••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={FIELD_INPUT + " w-full pr-12"}
            required
            minLength={6}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute inset-y-0 right-0 z-20 flex items-center justify-center px-3 text-muted-foreground transition-colors hover:text-foreground focus:text-foreground focus:outline-none"
            aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
            aria-pressed={showPassword}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Confirmar senha */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <label htmlFor="confirmPassword" className={LABEL}>
            Confirmar senha
          </label>
          {confirmPassword.length > 0 && (
            <span
              className={
                "text-[10.5px] uppercase tracking-[0.24em] " +
                (passwordsMatch
                  ? "text-emerald-700/80"
                  : "text-destructive/85")
              }
            >
              {passwordsMatch ? "Coincide" : "Não coincide"}
            </span>
          )}
        </div>
        <div className="relative">
          <input
            id="confirmPassword"
            name="confirmPassword"
            type={showConfirm ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Repita a senha"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className={
              "h-12 w-full rounded-md border bg-card px-4 pr-12 text-[14px] text-foreground placeholder:text-muted-foreground/55 outline-none transition-all focus:ring-2 " +
              (passwordsMismatch
                ? "border-destructive/55 focus:border-destructive focus:ring-destructive/15"
                : "border-border focus:border-foreground/40 focus:ring-foreground/10")
            }
            required
            minLength={6}
          />
          <button
            type="button"
            onClick={() => setShowConfirm((v) => !v)}
            className="absolute inset-y-0 right-0 z-20 flex items-center justify-center px-3 text-muted-foreground transition-colors hover:text-foreground focus:text-foreground focus:outline-none"
            aria-label={
              showConfirm ? "Ocultar confirmação" : "Mostrar confirmação"
            }
            aria-pressed={showConfirm}
          >
            {showConfirm ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Erro vindo da server action */}
      {state?.error && (
        <div
          role="alert"
          className="rounded-md border border-destructive/35 bg-destructive/[0.06] px-3.5 py-2.5 text-[12.5px] leading-snug text-destructive"
        >
          {state.error}
        </div>
      )}

      <SubmitButton />

      <p className="mt-1 text-[12.5px] text-muted-foreground">
        Já tem conta?{" "}
        <Link
          href="/login"
          className="font-medium text-foreground underline-offset-4 transition-colors hover:underline"
        >
          Entrar
        </Link>
      </p>

      <p className="text-[11px] leading-relaxed text-muted-foreground/85">
        Ao solicitar acesso, você concorda com os Termos de Uso e a
        Política de Privacidade.
      </p>
    </form>
  )
}
