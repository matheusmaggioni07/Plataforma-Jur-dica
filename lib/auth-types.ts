export type AuthState = {
  ok: boolean
  error: string | null
  values?: {
    email?: string
    name?: string
    oab?: string
  }
}

export const initialAuthState: AuthState = { ok: false, error: null }
