import type { User } from "@supabase/supabase-js"

/**
 * Best-effort display name for a Supabase user:
 * 1. user_metadata.full_name
 * 2. user_metadata.name
 * 3. local-part of email, prettified
 * 4. fallback "Conselheiro"
 */
export function displayNameFromUser(user: User | null | undefined): string {
  if (!user) return "Conselheiro"
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>
  const fullName =
    typeof meta.full_name === "string" && meta.full_name.trim()
      ? (meta.full_name as string).trim()
      : typeof meta.name === "string" && meta.name.trim()
        ? (meta.name as string).trim()
        : ""
  if (fullName) return fullName

  const email = user.email ?? ""
  if (email) {
    const local = email.split("@")[0]
    return local
      .split(/[._-]+/)
      .filter(Boolean)
      .map((p) => p[0].toUpperCase() + p.slice(1))
      .join(" ")
  }
  return "Conselheiro"
}

export function firstNameFromUser(user: User | null | undefined): string {
  const full = displayNameFromUser(user)
  return full.split(" ")[0] || "Conselheiro"
}
