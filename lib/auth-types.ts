export type AuthState = {
  ok: boolean
  error: string | null
  /**
   * Campo opcional usado pelo signup para reportar qual input
   * causou o erro — permite que a UI destaque o campo certo.
   */
  errorField?: "name" | "email" | "oab" | "password" | null
  values?: {
    email?: string
    name?: string
    oabUf?: string
    oabNumber?: string
  }
}

export const initialAuthState: AuthState = { ok: false, error: null }
