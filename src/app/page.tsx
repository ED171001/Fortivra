import { redirect } from "next/navigation";
import Assessment from "@/components/Assessment";
import Navbar from "@/components/Navbar";
import { createClient } from "@/lib/supabase/server";

export default async function Home() {
  const supabase = await createClient();

  // Check logged-in user
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Check business profile
  const { data: business } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_user_id", user.id)
    .maybeSingle();

  if (!business) {
    redirect("/business-setup");
  }

  // Load assessment questions
  const { data: questions, error } = await supabase
    .from("questions")
    .select(
      `
      id,
      code,
      category,
      question,
      risk_level,
      weight,
      display_order
      `
    )
    .order("display_order", {
      ascending: true,
    });

  if (error) {
    return (
      <>
        <Navbar />

        <main className="p-10">
          <h1 className="text-2xl font-bold">
            Database Error
          </h1>

          <p className="mt-4 text-gray-400">
            {error.message}
          </p>
        </main>
      </>
    );
  }

  return (
    <>
      <Navbar />

      <main className="min-h-screen px-6 py-12">
        <div className="mx-auto max-w-4xl">
          <div className="mb-10">
            <p className="text-sm uppercase tracking-[0.2em] text-gray-500">
              Fortivra
            </p>

            <h1 className="mt-2 text-4xl font-bold">
              Cyber Security Assessment
            </h1>

            <p className="mt-3 text-gray-400">
              Answer 30 questions to identify your
              business&apos;s cyber security risks.
            </p>
          </div>

          <Assessment
            questions={questions ?? []}
          />
        </div>
      </main>
    </>
  );
}