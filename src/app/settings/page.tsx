import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import Navbar from "@/components/Navbar";
import ChangePasswordForm from "@/components/ChangePasswordForm";
import { createClient } from "@/lib/supabase/server";

// --------------------------------------------------
// UPDATE BUSINESS SETTINGS
// --------------------------------------------------

async function updateBusiness(formData: FormData) {
  "use server";

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const businessName = formData
    .get("name")
    ?.toString()
    .trim();

  const industry = formData
    .get("industry")
    ?.toString()
    .trim();

  const employeeCount = formData
    .get("employee_count")
    ?.toString()
    .trim();

  const itManagement = formData
    .get("it_management")
    ?.toString()
    .trim();

  if (!businessName) {
    redirect("/settings?error=business-name");
  }

  const { error } = await supabase
    .from("businesses")
    .update({
      name: businessName,
      industry: industry || null,
      employee_count: employeeCount || null,
      it_management: itManagement || null,
    })
    .eq("owner_user_id", user.id);

  if (error) {
    console.error(
      "Unable to update business settings:",
      error.message
    );

    redirect("/settings?error=save");
  }

  revalidatePath("/dashboard");
  revalidatePath("/settings");
  revalidatePath("/dashboard/report");

  redirect("/settings?saved=true");
}

// --------------------------------------------------
// SETTINGS PAGE
// --------------------------------------------------

type SettingsPageProps = {
  searchParams: Promise<{
    saved?: string;
    error?: string;
  }>;
};

export default async function SettingsPage({
  searchParams,
}: SettingsPageProps) {
  const params = await searchParams;

  const supabase = await createClient();

  // --------------------------------------------------
  // USER
  // --------------------------------------------------

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // --------------------------------------------------
  // BUSINESS
  // --------------------------------------------------

  const {
    data: business,
    error: businessError,
  } = await supabase
    .from("businesses")
    .select(`
      id,
      name,
      industry,
      employee_count,
      it_management
    `)
    .eq("owner_user_id", user.id)
    .maybeSingle();

  if (businessError) {
    console.error(
      "Unable to load business settings:",
      businessError.message
    );
  }

  if (!business) {
    redirect("/business-setup");
  }

  const saved = params.saved === "true";
  const error = params.error;

  return (
    <>
      <Navbar />

      <main className="min-h-screen bg-black px-6 py-10">
        <div className="mx-auto max-w-4xl">

          {/* PAGE HEADER */}

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gray-500">
              Account Settings
            </p>

            <h1 className="mt-3 text-4xl font-bold tracking-tight">
              Business Settings
            </h1>

            <p className="mt-3 max-w-2xl text-gray-400">
              Manage the business information used
              across your Fortivra dashboard,
              assessments and security reports.
            </p>
          </div>

          {/* SUCCESS MESSAGE */}

          {saved && (
            <div className="mt-8 rounded-xl border border-green-900/60 bg-green-950/20 p-4">
              <p className="font-medium text-green-300">
                Business settings updated successfully.
              </p>
            </div>
          )}

          {/* BUSINESS NAME ERROR */}

          {error === "business-name" && (
            <div className="mt-8 rounded-xl border border-red-900/60 bg-red-950/20 p-4">
              <p className="font-medium text-red-300">
                Business name cannot be empty.
              </p>
            </div>
          )}

          {/* SAVE ERROR */}

          {error === "save" && (
            <div className="mt-8 rounded-xl border border-red-900/60 bg-red-950/20 p-4">
              <p className="font-medium text-red-300">
                Unable to save your settings. Please try
                again.
              </p>
            </div>
          )}

          {/* BUSINESS SETTINGS FORM */}

          <form
            action={updateBusiness}
            className="mt-8 rounded-2xl border border-gray-800 bg-gray-950 p-6 sm:p-8"
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">
                Organisation Profile
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                Business Information
              </h2>

              <p className="mt-2 text-sm text-gray-500">
                This information appears on your
                dashboard and generated security reports.
              </p>
            </div>

            <div className="mt-8 space-y-6">

              {/* BUSINESS NAME */}

              <div>
                <label
                  htmlFor="name"
                  className="block text-sm font-medium text-gray-300"
                >
                  Business name
                </label>

                <input
                  id="name"
                  name="name"
                  type="text"
                  required
                  defaultValue={business.name ?? ""}
                  className="mt-2 w-full rounded-xl border border-gray-800 bg-black px-4 py-3 text-white outline-none transition placeholder:text-gray-700 focus:border-gray-600"
                />
              </div>

              {/* INDUSTRY */}

              <div>
                <label
                  htmlFor="industry"
                  className="block text-sm font-medium text-gray-300"
                >
                  Industry
                </label>

                <input
                  id="industry"
                  name="industry"
                  type="text"
                  defaultValue={business.industry ?? ""}
                  placeholder="e.g. Hospitality"
                  className="mt-2 w-full rounded-xl border border-gray-800 bg-black px-4 py-3 text-white outline-none transition placeholder:text-gray-700 focus:border-gray-600"
                />
              </div>

              {/* EMPLOYEE COUNT */}

              <div>
                <label
                  htmlFor="employee_count"
                  className="block text-sm font-medium text-gray-300"
                >
                  Number of employees
                </label>

                <input
                  id="employee_count"
                  name="employee_count"
                  type="number"
                  min="1"
                  defaultValue={
                    business.employee_count ?? ""
                  }
                  placeholder="e.g. 25"
                  className="mt-2 w-full rounded-xl border border-gray-800 bg-black px-4 py-3 text-white outline-none transition placeholder:text-gray-700 focus:border-gray-600"
                />
              </div>

              {/* IT MANAGEMENT */}

              <div>
                <label
                  htmlFor="it_management"
                  className="block text-sm font-medium text-gray-300"
                >
                  Who manages your IT?
                </label>

                <select
                  id="it_management"
                  name="it_management"
                  defaultValue={
                    business.it_management ?? ""
                  }
                  className="mt-2 w-full rounded-xl border border-gray-800 bg-black px-4 py-3 text-white outline-none transition focus:border-gray-600"
                >
                  <option value="">
                    Select an option
                  </option>

                  <option value="owner">
                    Business owner
                  </option>

                  <option value="internal">
                    Internal IT staff
                  </option>

                  <option value="external">
                    External IT provider
                  </option>

                  <option value="mixed">
                    Mix of internal and external
                  </option>

                  <option value="none">
                    Nobody currently manages IT
                  </option>
                </select>
              </div>
            </div>

            {/* SAVE BUTTON */}

            <div className="mt-8 flex flex-col gap-3 border-t border-gray-800 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-gray-600">
                Changes will update your Fortivra
                business profile.
              </p>

              <button
                type="submit"
                className="rounded-xl bg-white px-6 py-3 font-semibold text-black transition hover:bg-gray-200"
              >
                Save Changes
              </button>
            </div>
          </form>

          {/* ACCOUNT SETTINGS */}

          <section className="mt-6 rounded-2xl border border-gray-800 bg-gray-950 p-6 sm:p-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">
                Account
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                Login Information
              </h2>

              <p className="mt-2 text-sm text-gray-500">
                Manage the login credentials associated
                with your Fortivra account.
              </p>
            </div>

            {/* EMAIL */}

            <div className="mt-6 rounded-xl border border-gray-800 bg-black p-5">
              <p className="text-xs uppercase tracking-wide text-gray-600">
                Email address
              </p>

              <p className="mt-2 font-medium text-gray-300">
                {user.email ?? "Unknown"}
              </p>
            </div>

            {/* CHANGE PASSWORD */}

            <ChangePasswordForm />
          </section>

          {/* FOOTER */}

          <footer className="mt-12 border-t border-gray-900 py-8 text-center text-xs text-gray-600">
            Fortivra Cyber Security
          </footer>
        </div>
      </main>
    </>
  );
}