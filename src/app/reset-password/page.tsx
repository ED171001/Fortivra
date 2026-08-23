"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const supabase = createClient();
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [
    confirmPassword,
    setConfirmPassword,
  ] = useState("");

  const [loading, setLoading] = useState(false);

  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setSuccess("");
    setError("");

    if (password.length < 8) {
      setError(
        "Your password must be at least 8 characters long."
      );
      return;
    }

    if (password !== confirmPassword) {
      setError(
        "The passwords do not match."
      );
      return;
    }

    setLoading(true);

    const { error: updateError } =
      await supabase.auth.updateUser({
        password,
      });

    if (updateError) {
      setError(updateError.message);
      setLoading(false);
      return;
    }

    setPassword("");
    setConfirmPassword("");

    setSuccess(
      "Your password has been reset successfully."
    );

    setLoading(false);

    // Give the success message a moment to appear.
    setTimeout(() => {
      router.push("/login");
      router.refresh();
    }, 1500);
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
            Choose a new password
          </h1>

          <p className="mt-3 text-sm leading-6 text-gray-500">
            Enter a new password for your Fortivra
            account.
          </p>

          {success && (
            <div className="mt-6 rounded-xl border border-green-900/60 bg-green-950/20 p-4">
              <p className="text-sm text-green-300">
                {success}
              </p>

              <p className="mt-1 text-xs text-green-400/70">
                Returning you to sign in...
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

          {!success && (
            <form
              onSubmit={handleSubmit}
              className="mt-7 space-y-5"
            >
              <div>
                <label
                  htmlFor="new-password"
                  className="block text-sm font-medium text-gray-300"
                >
                  New password
                </label>

                <input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(event) =>
                    setPassword(
                      event.target.value
                    )
                  }
                  placeholder="Enter your new password"
                  className="mt-2 w-full rounded-xl border border-gray-800 bg-black px-4 py-3 text-white outline-none transition placeholder:text-gray-700 focus:border-gray-600"
                />
              </div>

              <div>
                <label
                  htmlFor="confirm-password"
                  className="block text-sm font-medium text-gray-300"
                >
                  Confirm new password
                </label>

                <input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(event) =>
                    setConfirmPassword(
                      event.target.value
                    )
                  }
                  placeholder="Enter your new password again"
                  className="mt-2 w-full rounded-xl border border-gray-800 bg-black px-4 py-3 text-white outline-none transition placeholder:text-gray-700 focus:border-gray-600"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-white px-5 py-3 font-semibold text-black transition hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading
                  ? "Updating Password..."
                  : "Reset Password"}
              </button>
            </form>
          )}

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