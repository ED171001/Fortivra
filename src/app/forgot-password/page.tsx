"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const supabase = createClient();

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setMessage("");
    setError("");

    if (!email.trim()) {
      setError("Enter your email address.");
      return;
    }

    setLoading(true);

    const origin = window.location.origin;

    const { error: resetError } =
      await supabase.auth.resetPasswordForEmail(
        email.trim(),
        {
          redirectTo: `${origin}/auth/callback?next=/reset-password`,
        }
      );

    if (resetError) {
      setError(resetError.message);
      setLoading(false);
      return;
    }

    setMessage(
      "If an account exists for this email address, a password reset link has been sent. Check your inbox and spam folder."
    );

    setLoading(false);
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

        <div className="rounded-2xl border border-gray-800 bg-gray-950 p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">
            Account Recovery
          </p>

          <h1 className="mt-3 text-3xl font-bold">
            Reset your password
          </h1>

          <p className="mt-3 text-sm leading-6 text-gray-500">
            Enter the email address associated with your
            Fortivra account. We&apos;ll send you a secure
            password reset link.
          </p>

          {message && (
            <div className="mt-6 rounded-xl border border-green-900/60 bg-green-950/20 p-4">
              <p className="text-sm leading-6 text-green-300">
                {message}
              </p>
            </div>
          )}

          {error && (
            <div className="mt-6 rounded-xl border border-red-900/60 bg-red-950/20 p-4">
              <p className="text-sm text-red-300">
                {error}
              </p>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="mt-7"
          >
            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-gray-300"
              >
                Email address
              </label>

              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) =>
                  setEmail(event.target.value)
                }
                placeholder="you@example.com"
                className="mt-2 w-full rounded-xl border border-gray-800 bg-black px-4 py-3 text-white outline-none transition placeholder:text-gray-700 focus:border-gray-600"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-5 w-full rounded-xl bg-white px-5 py-3 font-semibold text-black transition hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading
                ? "Sending..."
                : "Send Reset Link"}
            </button>
          </form>

          <Link
            href="/login"
            className="mt-6 block text-center text-sm text-gray-500 transition hover:text-white"
          >
            ← Back to Sign In
          </Link>
        </div>
      </div>
    </main>
  );
}