import { updateSession } from "@/lib/supabase/proxy"
import type { NextRequest } from "next/server"

export async function proxy(request: NextRequest) {
  return await updateSession(request)
}

export const config = {
  matcher: [
    // Match every path except static assets and binary media.
    //
    // CRÍTICO: precisamos excluir vídeos/áudios/fontes além das
    // imagens. Browsers fazem Range Requests (HTTP 206) para
    // streaming de vídeo (`<video src=...>`); se passar pelo
    // middleware do Supabase (`updateSession`), a response é
    // reescrita e o Range Request quebra — o `<video>` não
    // carrega e `loadeddata` nunca dispara. Isso quebrava o
    // backdrop do hero (videos/hero.mp4).
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|mp4|webm|mov|m4v|ogv|mp3|wav|ogg|m4a|woff|woff2|ttf|otf|eot)$).*)",
  ],
}
