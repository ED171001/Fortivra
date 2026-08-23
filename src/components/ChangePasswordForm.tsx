"use client";

import { FormEvent, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function ChangePasswordForm() {
  const supabase = createClient();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (password.length < 8) {
      setError(
        "Your new password must be at least 8 characters long."
      );
      return;
    }

    if (password !== confirmPassword) {
      setError("The passwords do not match.");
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
      "Your password has been changed successfully."
    );

    setLoading(false);
  };

  return (
    <div className="mt-8 border-t border-gray-800 pt-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">
          Security
        </p>

        <h3 className="mt-2 text-xl font-bold">
          Change Password
        </h3>

        <p className="mt-2 text-sm text-gray-500">
          Choose a strong password that you do not use
          for another account.
        </p>
      </div>

      {success && (
        <div className="mt-6 rounded-xl border border-green-900/60 bg-green-950/20 p-4">
          <p className="text-sm font-medium text-green-300">
            {success}
          </p>
        </div>
      )}

      {error && (
        <div className="mt-6 rounded-xl border border-red-900/60 bg-red-950/20 p-4">
          <p className="text-sm font-medium text-red-300">
            {error}
          </p>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="mt-6 space-y-5"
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
            value={password}
            onChange={(event) =>
              setPassword(event.target.value)
            }
            required
            minLength={8}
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
            value={confirmPassword}
            onChange={(event) =>
              setConfirmPassword(event.target.value)
            }
            required
            minLength={8}
            placeholder="Enter your new password again"
            className="mt-2 w-full rounded-xl border border-gray-800 bg-black px-4 py-3 text-white outline-none transition placeholder:text-gray-700 focus:border-gray-600"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="rounded-xl border border-gray-700 px-5 py-3 font-semibold text-gray-200 transition hover:border-gray-500 hover:bg-gray-900 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading
            ? "Changing Password..."
            : "Change Password"}
        </button>
      </form>
    </div>
  );
}