import { ChatRoom } from "@/components/dashboard/chat-room"
import { DashboardTopbar } from "@/components/dashboard/topbar"
import { PageHeader } from "@/components/dashboard/page-header"
import { createClient } from "@/lib/supabase/server"
import { firstNameFromUser } from "@/lib/user-display"

export const metadata = {
  title: "Conselho IA — Specter",
}

export default async function ChatPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const firstName = firstNameFromUser(user)

  return (
    <>
      <DashboardTopbar subtitle="Módulo VII · Conselho IA" />
      <PageHeader
        index="VII"
        eyebrow="Conselho IA"
        title={
          <>
            Um <span className="font-serif italic text-foreground">consigliere</span> jurídico em
            tempo real.
          </>
        }
        description={`Pergunte qualquer coisa, Dr(a). ${firstName}: teses, prazos, recursos cabíveis, súmulas. O Conselho IA responde com técnica brasileira e direciona para o módulo certo da plataforma Specter.`}
      />

      <div className="px-6 py-8 lg:px-8">
        <ChatRoom userName={firstName} />
      </div>
    </>
  )
}
