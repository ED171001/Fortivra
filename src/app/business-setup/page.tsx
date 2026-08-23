"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function BusinessSetupPage() {
  const router = useRouter();
  const supabase = createClient();

  const [businessName, setBusinessName] = useState("");
  const [industry, setIndustry] = useState("");
  const [employeeCount, setEmployeeCount] = useState("");
  const [itManagement, setItManagement] = useState("");

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setLoading(true);
    setMessage("");

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setMessage("You must be signed in.");
      setLoading(false);
      return;
    }

    if (!businessName.trim()) {
      setMessage("Please enter your business name.");
      setLoading(false);
      return;
    }

    if (!industry.trim()) {
      setMessage("Please enter your industry.");
      setLoading(false);
      return;
    }

    if (!employeeCount || Number(employeeCount) < 1) {
      setMessage("Please enter a valid number of employees.");
      setLoading(false);
      return;
    }

    if (!itManagement) {
      setMessage("Please select who manages your IT.");
      setLoading(false);
      return;
    }

    const { error } = await supabase.from("businesses").insert({
      owner_user_id: user.id,
      name: businessName.trim(),
      industry: industry.trim(),
      employee_count: employeeCount,
      it_management: itManagement,
      subscription_plan: "free",
    });

    if (error) {
      setMessage(error.message);
      setLoading(false);
      return;
    }

    router.push("/");
    router.refresh();
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-12">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-xl rounded-2xl border border-gray-700 p-8"
      >
        <h1 className="text-3xl font-bold">Set Up Your Business</h1>

        <p className="mt-2 text-gray-400">
          Tell us a little about your business before starting your assessment.
        </p>

        <div className="mt-8 space-y-5">
          <div>
            <label className="mb-2 block text-sm text-gray-400">
              Business name
            </label>

            <input
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full rounded-lg border border-gray-700 bg-transparent p-3"
              placeholder="Example Ltd"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-gray-400">
              Industry
            </label>

            <input
              required
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              className="w-full rounded-lg border border-gray-700 bg-transparent p-3"
              placeholder="Hospitality"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-gray-400">
              Number of employees
            </label>

            <input
              required
              type="number"
              min="1"
              value={employeeCount}
              onChange={(e) => setEmployeeCount(e.target.value)}
              className="w-full rounded-lg border border-gray-700 bg-transparent p-3"
              placeholder="25"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-gray-400">
              Who manages your IT?
            </label>

            <select
              required
              value={itManagement}
              onChange={(e) => setItManagement(e.target.value)}
              className="w-full rounded-lg border border-gray-700 bg-black p-3"
            >
              <option value="">Select an option</option>
              <option value="internal">Internal IT staff</option>
              <option value="external">External IT provider</option>
              <option value="owner">Owner / manager</option>
              <option value="other">Someone else</option>
              <option value="none">Nobody currently</option>
            </select>
          </div>
        </div>

        {message && (
          <p className="mt-5 text-sm text-gray-400">
            {message}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="mt-8 w-full rounded-lg bg-white px-5 py-3 font-semibold text-black disabled:opacity-50"
        >
          {loading ? "Saving..." : "Continue to Assessment →"}
        </button>
      </form>
    </main>
  );
}