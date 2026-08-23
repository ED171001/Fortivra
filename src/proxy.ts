import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(
  request: NextRequest
) {
  return await updateSession(
    request
  );
}

export const config = {
  matcher: [
    /*
     * Run the proxy on application routes
     * while ignoring Next.js static files,
     * image optimisation and common assets.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};