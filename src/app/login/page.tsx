"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const supabase = createClient();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] =
    useState<"success" | "error" | "">("");

  const [loading, setLoading] = useState(false);

  // --------------------------------------------------
  // SIGN UP
  // --------------------------------------------------

  const signUp = async () => {
    setLoading(true);
    setMessage("");
    setMessageType("");

    if (!email || !password) {
      setMessage("Enter an email address and password.");
      setMessageType("error");
      setLoading(false);
      return;
    }

    if (password.length < 8) {
      setMessage(
        "Your password must be at least 8 characters long."
      );
      setMessageType("error");
      setLoading(false);
      return;
    }

    const { error } = await supabase.auth.signUp({
      email,
      password,
    });

    if (error) {
      setMessage(error.message);
      setMessageType("error");
    } else {
      setMessage(
        "Account created. Check your email and verify your account before signing in."
      );
      setMessageType("success");
    }

    setLoading(false);
  };

  // --------------------------------------------------
  // SIGN IN
  // --------------------------------------------------

  const signIn = async () => {
    setLoading(true);
    setMessage("");
    setMessageType("");

    if (!email || !password) {
      setMessage("Enter your email address and password.");
      setMessageType("error");
      setLoading(false);
      return;
    }

    const {
      data: { user },
      error,
    } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !user) {
      setMessage(
        error?.message ?? "Unable to sign in."
      );
      setMessageType("error");
      setLoading(false);
      return;
    }

    const {
      data: business,
      error: businessError,
    } = await supabase
      .from("businesses")
      .select("id")
      .eq("owner_user_id", user.id)
      .maybeSingle();

    if (businessError) {
      setMessage(businessError.message);
      setMessageType("error");
      setLoading(false);
      return;
    }

    if (business) {
      router.push("/dashboard");
    } else {
      router.push("/business-setup");
    }

    router.refresh();
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-black px-6 py-12">
      <div className="w-full max-w-md">

        {/* BRAND */}

        <div className="mb-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white text-lg font-black text-black">
            F
          </div>

          <p className="mt-4 text-xl font-bold tracking-wide">
            FORTIVRA
          </p>

          <p className="mt-1 text-xs uppercase tracking-[0.22em] text-gray-500">
            Cyber Security
          </p>
        </div>

        {/* LOGIN CARD */}

        <div className="rounded-2xl border border-gray-800 bg-gray-950 p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">
            Secure Access
          </p>

          <h1 className="mt-3 text-3xl font-bold">
            Welcome to Fortivra
          </h1>

          <p className="mt-2 text-sm leading-6 text-gray-500">
            Sign in to access your security dashboard or
            create a new account.
          </p>

          {/* FORM */}

          <div className="mt-8 space-y-5">

            {/* EMAIL */}

            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-medium text-gray-300"
              >
                Email address
              </label>

              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) =>
                  setEmail(event.target.value)
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    signIn();
                  }
                }}
                className="w-full rounded-xl border border-gray-800 bg-black px-4 py-3 text-white outline-none transition placeholder:text-gray-700 focus:border-gray-600"
                placeholder="you@example.com"
              />
            </div>

            {/* PASSWORD */}

            <div>
              <div className="mb-2 flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="text-sm font-medium text-gray-300"
                >
                  Password
                </label>

                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-gray-500 transition hover:text-white"
                >
                  Forgot password?
                </Link>
              </div>

              <input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) =>
                  setPassword(event.target.value)
                }
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    signIn();
                  }
                }}
                className="w-full rounded-xl border border-gray-800 bg-black px-4 py-3 text-white outline-none transition placeholder:text-gray-700 focus:border-gray-600"
                placeholder="Enter your password"
              />
            </div>
          </div>

          {/* MESSAGE */}

          {message && (
            <div
              className={`mt-5 rounded-xl border p-4 ${
                messageType === "success"
                  ? "border-green-900/60 bg-green-950/20 text-green-300"
                  : "border-red-900/60 bg-red-950/20 text-red-300"
              }`}
            >
              <p className="text-sm">
                {message}
              </p>
            </div>
          )}

          {/* BUTTONS */}

          <div className="mt-6 grid gap-3">
            <button
              onClick={signIn}
              disabled={loading}
              className="rounded-xl bg-white px-5 py-3 font-semibold text-black transition hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading
                ? "Please wait..."
                : "Sign In"}
            </button>

            <button
              onClick={signUp}
              disabled={loading}
              className="rounded-xl border border-gray-700 px-5 py-3 font-semibold text-gray-300 transition hover:border-gray-500 hover:bg-gray-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Create Account
            </button>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-gray-700">
          Fortivra Cyber Security
        </p>
      </div>
    </main>
  );
}