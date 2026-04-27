import { NextResponse, type NextRequest } from "next/server"

const SESSION_COOKIE = "bca_session"

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const session = request.cookies.get(SESSION_COOKIE)?.value

  // Protect dashboard routes
  if (pathname.startsWith("/dashboard")) {
    if (!session) {
      const url = request.nextUrl.clone()
      url.pathname = "/login"
      url.searchParams.set("from", pathname)
      return NextResponse.redirect(url)
    }
  }

  // Redirect logged-in users away from /login
  if (pathname === "/login" && session) {
    const url = request.nextUrl.clone()
    url.pathname = "/dashboard"
    url.search = ""
    return NextResponse.redirect(url)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/dashboard/:path*", "/login"],
}
