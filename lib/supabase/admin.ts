/**
 * Service-role Supabase client.
 *
 * Use APENAS no servidor para escrita confiável que não pode depender do
 * request scope (cookies). Por exemplo: callbacks de logging que rodam após
 * a Response (flush de TransformStream) ou em `after()` do Next.
 *
 * NÃO importar este módulo em código que possa ser empacotado para o
 * cliente. SUPABASE_SERVICE_ROLE_KEY tem privilégio total e bypassa RLS.
 */

import { createClient as createSbClient, type SupabaseClient } from "@supabase/supabase-js"

let cached: SupabaseClient | null = null

export function createAdminClient(): SupabaseClient | null {
  if (cached) return cached

  const url =
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !key) {
    // Deixe explícito no log — facilita diagnóstico, mas nunca quebra a request.
    if (typeof console !== "undefined") {
      console.log(
        "[v0] supabase admin client indisponível: SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY ausente",
      )
    }
    return null
  }

  cached = createSbClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: { headers: { "X-Client-Info": "specter-admin/1.0" } },
  })

  return cached
}
