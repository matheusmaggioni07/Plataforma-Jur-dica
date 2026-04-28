import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { DashboardSidebar } from "@/components/dashboard/sidebar"
import { displayNameFromUser } from "@/lib/user-display"

export const metadata = {
  title: "Terminal — Better Call AI",
  description: "Centro de operações jurídicas Better Call AI.",
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login")
  }

  const userName = displayNameFromUser(user)
  const userEmail = user.email ?? ""

  return (
    <div className="relative min-h-svh w-full bg-background text-foreground">
      {/* Background grid — barely-there, gives the cream surface texture */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            "linear-gradient(oklch(0.18 0.005 80) 1px, transparent 1px), linear-gradient(90deg, oklch(0.18 0.005 80) 1px, transparent 1px)",
          backgroundSize: "72px 72px",
          maskImage:
            "radial-gradient(ellipse 100% 80% at 50% 0%, black 30%, transparent 80%)",
          WebkitBackdropFilter: "none",
        }}
      />

      <DashboardSidebar userName={userName} userEmail={userEmail} />

      <div className="relative overflow-x-clip md:pl-72">{children}</div>
    </div>
  )
}
