"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);

    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Logout error:", error.message);
      setLoggingOut(false);
      return;
    }

    router.push("/login");
    router.refresh();
  };

  const isDashboard =
    pathname === "/dashboard" ||
    pathname.startsWith("/dashboard/tasks") ||
    pathname.startsWith("/dashboard/report");

  const isAssessment = pathname === "/";

  const isSettings = pathname === "/settings";

  return (
    <nav className="sticky top-0 z-50 border-b border-gray-800 bg-black/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">

        {/* BRAND */}

        <Link
          href="/dashboard"
          className="flex items-center gap-3"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-700 bg-white text-sm font-black text-black">
            F
          </div>

          <div>
            <p className="text-lg font-bold tracking-wide">
              FORTIVRA
            </p>

            <p className="text-[10px] uppercase tracking-[0.22em] text-gray-500">
              Cyber Security
            </p>
          </div>
        </Link>

        {/* NAVIGATION */}

        <div className="flex items-center gap-2">
          <Link
            href="/dashboard"
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              isDashboard
                ? "bg-gray-900 text-white"
                : "text-gray-400 hover:bg-gray-900 hover:text-white"
            }`}
          >
            Dashboard
          </Link>

          <Link
            href="/"
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              isAssessment
                ? "bg-white text-black"
                : "bg-white text-black hover:bg-gray-200"
            }`}
          >
            New Assessment
          </Link>

          <Link
            href="/settings"
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              isSettings
                ? "bg-gray-900 text-white"
                : "text-gray-400 hover:bg-gray-900 hover:text-white"
            }`}
          >
            Settings
          </Link>

          <button
            onClick={handleLogout}
            disabled={loggingOut}
            className="ml-2 rounded-lg border border-gray-700 px-4 py-2 text-sm font-medium text-gray-300 transition hover:border-gray-500 hover:text-white disabled:opacity-50"
          >
            {loggingOut ? "Logging out..." : "Log Out"}
          </button>
        </div>
      </div>
    </nav>
  );
}