import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/") {
    const code = request.nextUrl.searchParams.get("code") ?? request.nextUrl.searchParams.get("invite");
    if (code) {
      const joinUrl = new URL("/join", request.url);
      joinUrl.searchParams.set("code", code);
      return NextResponse.redirect(joinUrl);
    }
    return NextResponse.next();
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    if (process.env.NEXT_PUBLIC_DEMO_MODE !== "true" && request.nextUrl.pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "The class database is not configured." }, { status: 503 });
    }
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(
        cookiesToSet: Array<{
          name: string;
          value: string;
          options: CookieOptions;
        }>
      ) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const { data: { user } } = await supabase.auth.getUser();
  const protectedRoute = /^\/(dashboard|admin|settings|join)(\/|$)/.test(request.nextUrl.pathname);
  if (!user && protectedRoute && process.env.NEXT_PUBLIC_DEMO_MODE !== "true") {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
    const redirect = NextResponse.redirect(loginUrl);
    response.cookies.getAll().forEach(cookie => redirect.cookies.set(cookie));
    return redirect;
  }
  return response;
}

export const config = {
  matcher: [
    "/",
    "/dashboard/:path*",
    "/admin/:path*",
    "/settings/:path*",
    "/join/:path*",
  ],
};
