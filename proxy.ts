import { updateSession } from "@/lib/supabase/proxy"
import type { NextRequest } from "next/server"

export async function proxy(request: NextRequest) {
  return await updateSession(request)
}

export const config = {
  matcher: [
    // Match every path EXCEPT:
    //  - assets internos do Next (`_next/static`, `_next/image`)
    //  - favicons / manifest / robots / sitemap (rotas-arquivo geradas
    //    por `app/icon.png`, `app/apple-icon.png`, `app/manifest.ts`,
    //    `app/robots.ts`, `app/sitemap.ts`)
    //  - mídia binária (vídeos, áudios, fontes, imagens)
    //
    // CRÍTICO #1: vídeos/áudios/fontes precisam ficar fora porque
    // browsers fazem Range Requests (HTTP 206) para streaming
    // (`<video src=...>`). Se passar pelo middleware do Supabase
    // (`updateSession`), a response é reescrita e o Range Request
    // quebra — o `<video>` não carrega e `loadeddata` nunca dispara.
    //
    // CRÍTICO #2: `sitemap.xml`, `robots.txt` e `manifest.webmanifest`
    // PRECISAM ficar fora também. O Googlebot acessa
    // `https://specter.ia.br/sitemap.xml` sem cookies; se passar pelo
    // `updateSession` ele recebe HTML/redirect em vez do XML e o
    // Search Console mostra "Não foi possível buscar o sitemap".
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|manifest.webmanifest|apple-icon|icon|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|mp4|webm|mov|m4v|ogv|mp3|wav|ogg|m4a|woff|woff2|ttf|otf|eot|xml|txt|webmanifest)$).*)",
  ],
}
