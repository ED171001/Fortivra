import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);

  const code = requestUrl.searchParams.get("code");

  const next =
    requestUrl.searchParams.get("next") ??
    "/dashboard";

  if (code) {
    const supabase = await createClient();

    const { error } =
      await supabase.auth.exchangeCodeForSession(
        code
      );

    if (error) {
      console.error(
        "Auth callback error:",
        error.message
      );

      return NextResponse.redirect(
        new URL(
          "/login?error=auth-callback",
          requestUrl.origin
        )
      );
    }
  }

  // Prevent a malicious external redirect.
  const safeNext = next.startsWith("/")
    ? next
    : "/dashboard";

  return NextResponse.redirect(
    new URL(
      safeNext,
      requestUrl.origin
    )
  );
}