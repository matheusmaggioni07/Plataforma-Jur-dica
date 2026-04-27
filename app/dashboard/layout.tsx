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
      {/* Background ambience */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 opacity-[0.10]"
        style={{
          backgroundImage:
            "linear-gradient(oklch(0.18 0 0) 1px, transparent 1px), linear-gradient(90deg, oklch(0.18 0 0) 1px, transparent 1px)",
          backgroundSize: "64px 64px",
          maskImage:
            "radial-gradient(ellipse 100% 80% at 50% 0%, black 30%, transparent 80%)",
          WebkitBackdropFilter: "none",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none fixed -left-40 top-20 h-[400px] w-[400px] rounded-full bg-[radial-gradient(circle,oklch(0.62_0.25_295_/_0.10)_0%,transparent_70%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none fixed right-0 top-1/2 h-[400px] w-[400px] -translate-y-1/2 rounded-full bg-[radial-gradient(circle,oklch(0.78_0.13_85_/_0.06)_0%,transparent_70%)]"
      />

      <DashboardSidebar userName={userName} userEmail={userEmail} />

      <div className="relative md:pl-72">{children}</div>
    </div>
  )
}
