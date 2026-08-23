import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import Navbar from "@/components/Navbar";

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

type QuestionData = {
  id: string;
  category: string;
  question: string;
  risk_level: string;
  weight: number;
};

export default async function TaskPage({ params }: PageProps) {
  const { id } = await params;

  const supabase = await createClient();

  // Get logged-in user
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // Get user's business
  const { data: business, error: businessError } = await supabase
    .from("businesses")
    .select("id, name")
    .eq("owner_user_id", user.id)
    .maybeSingle();

  if (businessError) {
    console.error(
      "Business loading error:",
      businessError.message
    );
  }

  if (!business) {
    redirect("/business-setup");
  }

  // Get this security task
  const { data: task, error: taskError } = await supabase
    .from("security_tasks")
    .select(`
      id,
      status,
      created_at,
      completed_at,
      question_id,
      questions (
        id,
        category,
        question,
        risk_level,
        weight
      )
    `)
    .eq("id", id)
    .eq("business_id", business.id)
    .maybeSingle();

  if (taskError) {
    console.error(
      "Task loading error:",
      taskError.message
    );
  }

  if (!task) {
    notFound();
  }

  // Supabase relationships can sometimes be typed as
  // either an object or an array, so handle both.
  const question: QuestionData | null = Array.isArray(
    task.questions
  )
    ? (task.questions[0] as QuestionData | undefined) ?? null
    : (task.questions as QuestionData | null);

  if (!question) {
    notFound();
  }

  const guidance = getGuidance(
    question.category,
    question.question
  );

  // --------------------------------------------------
  // MARK COMPLETE
  // --------------------------------------------------

  async function markComplete() {
    "use server";

    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      redirect("/login");
    }

    const { data: userBusiness } = await supabase
      .from("businesses")
      .select("id")
      .eq("owner_user_id", user.id)
      .maybeSingle();

    if (!userBusiness) {
      redirect("/business-setup");
    }

    const { error } = await supabase
      .from("security_tasks")
      .update({
        status: "completed",
        completed_at: new Date().toISOString(),
      })
      .eq("id", id)
      .eq("business_id", userBusiness.id);

    if (error) {
      console.error(
        "Task update error:",
        error.message
      );
      return;
    }

    revalidatePath("/dashboard");
    redirect("/dashboard");
  }

  return (
    <>
      <Navbar />

      <main className="min-h-screen px-6 py-10">
        <div className="mx-auto max-w-4xl">

          {/* BACK */}

          <Link
            href="/dashboard"
            className="text-sm text-gray-400 hover:text-white"
          >
            ← Back to Dashboard
          </Link>

          {/* HEADER */}

          <div className="mt-8 border-b border-gray-800 pb-8">
            <p className="text-sm uppercase tracking-[0.2em] text-gray-500">
              Fortivra Security Action
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <span className="rounded-full border border-gray-700 px-3 py-1 text-xs font-semibold uppercase">
                {question.risk_level} Priority
              </span>

              <span className="text-sm text-gray-500">
                {question.category}
              </span>
            </div>

            <h1 className="mt-6 text-3xl font-bold sm:text-4xl">
              {guidance.title}
            </h1>

            <p className="mt-4 text-lg text-gray-400">
              {business.name}
            </p>
          </div>

          {/* IDENTIFIED ISSUE */}

          <section className="mt-8 rounded-2xl border border-gray-800 p-6">
            <p className="text-sm uppercase tracking-wide text-gray-500">
              Identified Issue
            </p>

            <h2 className="mt-3 text-xl font-semibold">
              {question.question}
            </h2>
          </section>

          {/* WHY */}

          <section className="mt-6 rounded-2xl border border-gray-800 p-6">
            <p className="text-sm uppercase tracking-wide text-gray-500">
              Why This Matters
            </p>

            <h2 className="mt-3 text-2xl font-bold">
              Understand the Risk
            </h2>

            <p className="mt-4 leading-7 text-gray-400">
              {guidance.why}
            </p>
          </section>

          {/* STEPS */}

          <section className="mt-6 rounded-2xl border border-gray-800 p-6">
            <p className="text-sm uppercase tracking-wide text-gray-500">
              Recommended Action
            </p>

            <h2 className="mt-3 text-2xl font-bold">
              What You Should Do
            </h2>

            <div className="mt-6 space-y-4">
              {guidance.steps.map((step, index) => (
                <div
                  key={`${index}-${step}`}
                  className="flex gap-4 rounded-xl border border-gray-800 p-4"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white font-bold text-black">
                    {index + 1}
                  </div>

                  <p className="pt-1 leading-6 text-gray-300">
                    {step}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* EVIDENCE */}

          <section className="mt-6 rounded-2xl border border-gray-800 p-6">
            <p className="text-sm uppercase tracking-wide text-gray-500">
              Evidence
            </p>

            <h2 className="mt-3 text-2xl font-bold">
              How To Know It&apos;s Done
            </h2>

            <p className="mt-4 leading-7 text-gray-400">
              {guidance.evidence}
            </p>
          </section>

          {/* STATUS */}

          <section className="mt-6 rounded-2xl border border-gray-800 p-6">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm uppercase tracking-wide text-gray-500">
                  Action Status
                </p>

                <h2 className="mt-2 text-2xl font-bold">
                  {task.status === "completed"
                    ? "Completed ✓"
                    : "To Do"}
                </h2>

                {task.status === "completed" &&
                  task.completed_at && (
                    <p className="mt-2 text-sm text-gray-500">
                      Completed on{" "}
                      {new Date(
                        task.completed_at
                      ).toLocaleDateString("en-GB")}
                    </p>
                  )}
              </div>

              {task.status !== "completed" ? (
                <form action={markComplete}>
                  <button
                    type="submit"
                    className="rounded-lg bg-white px-6 py-3 font-semibold text-black"
                  >
                    Mark This Action Complete ✓
                  </button>
                </form>
              ) : (
                <Link
                  href="/dashboard"
                  className="rounded-lg border border-gray-700 px-6 py-3 font-semibold"
                >
                  Return to Dashboard
                </Link>
              )}
            </div>
          </section>
        </div>
      </main>
    </>
  );
}

// --------------------------------------------------
// GUIDANCE
// --------------------------------------------------

function getGuidance(
  category: string,
  question: string
) {
  const categoryLower = category.toLowerCase();
  const questionLower = question.toLowerCase();

  // MFA
  if (
    questionLower.includes("multi-factor") ||
    questionLower.includes("multifactor") ||
    questionLower.includes("mfa")
  ) {
    return {
      title: "Enable Multi-Factor Authentication",

      why:
        "Passwords can be stolen through phishing, malware, password reuse or data breaches. Multi-factor authentication adds another layer of protection so that a stolen password alone is not enough to access a business account.",

      steps: [
        "Identify important business accounts such as email, Microsoft 365, Google Workspace, banking, cloud services and administrator accounts.",
        "Enable multi-factor authentication on these accounts.",
        "Prefer an authenticator app, security key or passkey where available.",
        "Require employees to use multi-factor authentication on business accounts.",
        "Check that administrator and other high-privilege accounts are protected.",
      ],

      evidence:
        "Check the security or account settings for your business services and confirm that multi-factor authentication is enabled for the appropriate users.",
    };
  }

  // BACKUPS
  if (
    questionLower.includes("backup") ||
    questionLower.includes("backed up") ||
    categoryLower.includes("backup")
  ) {
    return {
      title: "Improve Business Backups",

      why:
        "Backups help a business recover important information after ransomware, hardware failure, accidental deletion or another cyber incident.",

      steps: [
        "Identify the files and systems that are essential to the business.",
        "Create regular automatic backups of important information.",
        "Keep at least one backup separate from the main systems or devices.",
        "Restrict access to backups so they cannot easily be deleted or encrypted by an attacker.",
        "Regularly test restoring files from backup.",
      ],

      evidence:
        "Confirm that recent backups exist and perform a test restoration to verify that important information can be recovered.",
    };
  }

  // PASSWORDS
  if (questionLower.includes("password")) {
    return {
      title: "Improve Password Security",

      why:
        "Weak or reused passwords make it easier for attackers to gain access to business accounts.",

      steps: [
        "Require strong and unique passwords for business accounts.",
        "Avoid reusing passwords across different services.",
        "Use a reputable password manager where appropriate.",
        "Enable multi-factor authentication wherever possible.",
        "Remove accounts that are no longer required.",
      ],

      evidence:
        "Review account settings and confirm that appropriate password and authentication requirements are being followed.",
    };
  }

  // EMAIL / PHISHING
  if (
    questionLower.includes("phishing") ||
    questionLower.includes("email") ||
    questionLower.includes("payment") ||
    categoryLower.includes("email")
  ) {
    return {
      title: "Improve Email & Phishing Protection",

      why:
        "Phishing attacks can trick employees into revealing passwords, opening malicious files or making fraudulent payments.",

      steps: [
        "Train employees to recognise suspicious emails and messages.",
        "Verify unusual payment requests using another trusted communication method.",
        "Do not rely only on contact details contained in a suspicious message.",
        "Enable MFA on business email accounts.",
        "Create a process for employees to report suspicious messages.",
      ],

      evidence:
        "Confirm employees know how to report suspicious messages and that unusual payment requests are independently verified.",
    };
  }

  // DEVICES
  if (
    questionLower.includes("device") ||
    questionLower.includes("computer") ||
    questionLower.includes("laptop") ||
    categoryLower.includes("device")
  ) {
    return {
      title: "Improve Device Security",

      why:
        "Business devices can contain sensitive information and provide access to important systems.",

      steps: [
        "Maintain an inventory of devices used for business.",
        "Install security updates promptly.",
        "Use malware protection where appropriate.",
        "Require secure authentication on devices.",
        "Securely erase business information before disposing of equipment.",
      ],

      evidence:
        "Review business devices and confirm that supported software, security updates and appropriate access controls are in place.",
    };
  }

  // INCIDENT RESPONSE
  if (
    questionLower.includes("incident response") ||
    questionLower.includes("cyber incident") ||
    questionLower.includes("data breach")
  ) {
    return {
      title: "Create an Incident Response Plan",

      why:
        "A documented response plan helps the business react quickly and consistently when a cyber incident occurs.",

      steps: [
        "Identify who is responsible for managing cyber incidents.",
        "Document how staff should report suspected incidents.",
        "Define how affected systems or accounts should be isolated.",
        "Record important IT and support contacts.",
        "Document how systems and data will be recovered.",
      ],

      evidence:
        "Keep a current written incident response plan and review it periodically.",
    };
  }

  // DEFAULT
  return {
    title: `Improve ${category || "Cyber Security"}`,

    why:
      "This security weakness was identified during the assessment and may increase the likelihood or impact of a cyber incident.",

    steps: [
      "Review the security weakness identified.",
      "Determine which systems, information or staff are affected.",
      "Introduce an appropriate security control.",
      "Document the change and communicate it to relevant staff.",
      "Review the control periodically to ensure it remains effective.",
    ],

    evidence:
      "Keep appropriate documentation or screenshots showing that the recommended security control has been implemented.",
  };
}