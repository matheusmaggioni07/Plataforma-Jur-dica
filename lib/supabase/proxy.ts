import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          )
        },
      },
    },
  )

  // IMPORTANT: do not run code between createServerClient and getUser
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl

  // ------------------------------------------------------------------
  // Acesso ao Terminal só com e-mail CONFIRMADO.
  //
  // Mesmo com "Confirm email" ativo no Supabase, é prudente revalidar
  // aqui no edge: se o usuário tem sessão mas `email_confirmed_at` for
  // nulo (por exemplo, fluxo legado, link mágico antigo, alteração de
  // configuração do projeto), barramos o /dashboard e o devolvemos
  // para uma página neutra explicando o motivo.
  // ------------------------------------------------------------------
  const isEmailConfirmed = Boolean(
    user?.email_confirmed_at ?? user?.confirmed_at,
  )

  // Protect dashboard
  if (pathname.startsWith("/dashboard")) {
    if (!user) {
      const url = request.nextUrl.clone()
      url.pathname = "/login"
      url.searchParams.set("from", pathname)
      return NextResponse.redirect(url)
    }
    if (!isEmailConfirmed) {
      const url = request.nextUrl.clone()
      url.pathname = "/signup/success"
      url.search = ""
      return NextResponse.redirect(url)
    }
  }

  // Redirect logged-in & confirmed users away from auth pages.
  // Usuários com sessão mas sem e-mail confirmado podem permanecer
  // em /login para entrar de novo após confirmar.
  if (
    (pathname === "/login" || pathname === "/signup") &&
    user &&
    isEmailConfirmed
  ) {
    const url = request.nextUrl.clone()
    url.pathname = "/dashboard"
    url.search = ""
    return NextResponse.redirect(url)
  }

  // IMPORTANT: must return supabaseResponse to keep cookies in sync
  return supabaseResponse
}
