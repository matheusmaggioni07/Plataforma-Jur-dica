import { cookies } from "next/headers"

export type Session = {
  oab: string
  name: string
  issuedAt: number
}

export async function getSession(): Promise<Session | null> {
  const cookieStore = await cookies()
  const raw = cookieStore.get("bca_session")?.value
  if (!raw) return null
  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64").toString("utf8"))
    if (
      typeof parsed?.oab === "string" &&
      typeof parsed?.name === "string" &&
      typeof parsed?.issuedAt === "number"
    ) {
      return parsed as Session
    }
    return null
  } catch {
    return null
  }
}
