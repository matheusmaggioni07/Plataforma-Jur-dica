import { NextResponse } from "next/server"
import { computeStats } from "@/lib/activity/logger"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET() {
  const stats = await computeStats()
  return NextResponse.json(stats, {
    headers: { "Cache-Control": "no-store" },
  })
}
