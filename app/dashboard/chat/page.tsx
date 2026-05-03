import { ChatRoom } from "@/components/dashboard/chat-room"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import { createClient } from "@/lib/supabase/server"
import { firstNameFromUser } from "@/lib/user-display"

export const metadata = {
  title: "Conselho IA — Specter",
}

/**
 * /dashboard/chat — Conselho IA
 * ---------------------------------------------------------------
 * Layout estilo harvey.ai: topbar fino com breadcrumb + canvas
 * inteiramente devotado ao prompt. O wordmark serif "Conselho" e
 * todo o contexto agora vivem dentro do <ChatRoom> empty state,
 * por isso não usamos o <PageHeader> aqui — o canvas precisa
 * respirar como em harvey.ai/ask.
 */
export default async function ChatPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const firstName = firstNameFromUser(user)

  return (
    <>
      <DashboardTopbar subtitle="Módulo VII · Conselho IA" />
      <ChatRoom userName={firstName} />
    </>
  )
}
