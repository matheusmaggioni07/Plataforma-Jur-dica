import { cookies } from "next/headers"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  const { oab, password } = await request.json().catch(() => ({}))

  if (!oab || !password) {
    return NextResponse.json(
      { error: "Informe OAB e senha." },
      { status: 400 },
    )
  }

  const oabValue = String(oab).trim()
  const passwordValue = String(password)

  // Demo credentials accept any non-trivial input.
  if (oabValue.length < 3 || passwordValue.length < 3) {
    return NextResponse.json(
      { error: "Credenciais insuficientes." },
      { status: 401 },
    )
  }

  const session = Buffer.from(
    JSON.stringify({
      oab: oabValue,
      name: "Dr. Saul Goodman",
      issuedAt: Date.now(),
    }),
  ).toString("base64")

  const cookieStore = await cookies()
  cookieStore.set("bca_session", session, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 7,
  })

  return NextResponse.json({ ok: true })
}
