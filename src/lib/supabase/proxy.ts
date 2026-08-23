import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(
  request: NextRequest
) {
  let response = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },

        setAll(cookiesToSet) {
          cookiesToSet.forEach(
            ({ name, value }) => {
              request.cookies.set(
                name,
                value
              );
            }
          );

          response = NextResponse.next({
            request,
          });

          cookiesToSet.forEach(
            ({
              name,
              value,
              options,
            }) => {
              response.cookies.set(
                name,
                value,
                options
              );
            }
          );
        },
      },
    }
  );

  // Refresh and verify the auth token.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname =
    request.nextUrl.pathname;

  // --------------------------------------------------
  // PUBLIC ROUTES
  // --------------------------------------------------

  const publicRoutes = [
    "/login",
    "/forgot-password",
    "/reset-password",
    "/auth/callback",
  ];

  const isPublicRoute =
    publicRoutes.some(
      (route) =>
        pathname === route ||
        pathname.startsWith(
          `${route}/`
        )
    );

  // --------------------------------------------------
  // PROTECTED ROUTES
  // --------------------------------------------------

  const protectedRoutes = [
    "/",
    "/dashboard",
    "/settings",
    "/business-setup",
  ];

  const isProtectedRoute =
    pathname === "/" ||
    protectedRoutes
      .filter(
        (route) => route !== "/"
      )
      .some(
        (route) =>
          pathname === route ||
          pathname.startsWith(
            `${route}/`
          )
      );

  // Logged-out user trying to access
  // a protected page.
  if (
    !user &&
    isProtectedRoute &&
    !isPublicRoute
  ) {
    const url =
      request.nextUrl.clone();

    url.pathname = "/login";

    url.searchParams.set(
      "next",
      pathname
    );

    return NextResponse.redirect(
      url
    );
  }

  // Logged-in user opening login.
  if (
    user &&
    pathname === "/login"
  ) {
    const url =
      request.nextUrl.clone();

    url.pathname = "/dashboard";

    url.search = "";

    return NextResponse.redirect(
      url
    );
  }

  return response;
}