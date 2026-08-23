import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Navbar from "@/components/Navbar";

type QuestionData = {
  id: string;
  category: string;
  question: string;
  risk_level: string;
  weight: number;
};

type ResponseRow = {
  id: string;
  answer: string;
  points_awarded: number | null;
  questions: QuestionData | QuestionData[] | null;
};

function getQuestion(
  response: ResponseRow
): QuestionData | null {
  if (!response.questions) {
    return null;
  }

  if (Array.isArray(response.questions)) {
    return response.questions[0] ?? null;
  }

  return response.questions;
}

export default async function ReportPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: business } = await supabase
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

  if (!business) {
    redirect("/business-setup");
  }

  const { data: assessment } = await supabase
    .from("assessments")
    .select(`
      id,
      score,
      risk_level,
      critical_issues,
      high_issues,
      medium_issues,
      unsure_count,
      completed_at
    `)
    .eq("business_id", business.id)
    .order("completed_at", {
      ascending: false,
    })
    .limit(1)
    .maybeSingle();

  if (!assessment) {
    redirect("/");
  }

  const {
    data: responseData,
    error: responseError,
  } = await supabase
    .from("responses")
    .select(`
      id,
      answer,
      points_awarded,
      questions (
        id,
        category,
        question,
        risk_level,
        weight
      )
    `)
    .eq("assessment_id", assessment.id);

  if (responseError) {
    console.error(
      "Unable to load report responses:",
      responseError.message
    );
  }

  const responses =
    (responseData as ResponseRow[] | null) ?? [];

  const failedResponses = responses.filter(
    (response) => response.answer === "no"
  );

  const passedResponses = responses.filter(
    (response) => response.answer === "yes"
  );

  const unsureResponses = responses.filter(
    (response) => response.answer === "unsure"
  );

  const riskOrder: Record<string, number> = {
    critical: 1,
    high: 2,
    medium: 3,
  };

  failedResponses.sort((a, b) => {
    const aQuestion = getQuestion(a);
    const bQuestion = getQuestion(b);

    const aRisk =
      aQuestion?.risk_level ?? "medium";

    const bRisk =
      bQuestion?.risk_level ?? "medium";

    return (
      (riskOrder[aRisk] ?? 99) -
      (riskOrder[bRisk] ?? 99)
    );
  });

  const score = Math.round(
    Number(assessment.score ?? 0)
  );

  const reportDate = assessment.completed_at
    ? new Date(
        assessment.completed_at
      ).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      })
    : "Unknown";

  return (
    <>
      <Navbar />

      <main className="min-h-screen bg-black px-6 py-10">
        <div className="mx-auto max-w-5xl">

          {/* REPORT CONTROLS */}

          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <Link
              href="/dashboard"
              className="text-sm text-gray-400 hover:text-white"
            >
              ← Back to Dashboard
            </Link>

            <a
              href="/api/report"
              className="inline-flex items-center justify-center rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-gray-200"
            >
              Download PDF ↓
            </a>
          </div>

          {/* REPORT */}

          <div className="overflow-hidden rounded-3xl border border-gray-800 bg-gray-950">

            {/* COVER */}

            <section className="border-b border-gray-800 p-8 sm:p-12">
              <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">

                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.25em] text-gray-500">
                    Fortivra
                  </p>

                  <h1 className="mt-5 max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">
                    Cyber Security Assessment Report
                  </h1>

                  <p className="mt-5 text-lg text-gray-400">
                    {business.name}
                  </p>
                </div>

                <div className="rounded-2xl border border-gray-800 bg-black p-5 text-sm">
                  <p className="text-gray-500">
                    Assessment date
                  </p>

                  <p className="mt-1 font-semibold">
                    {reportDate}
                  </p>

                  <p className="mt-4 text-gray-500">
                    Report reference
                  </p>

                  <p className="mt-1 font-mono text-xs text-gray-300">
                    {assessment.id
                      .slice(0, 8)
                      .toUpperCase()}
                  </p>
                </div>
              </div>
            </section>

            {/* EXECUTIVE SUMMARY */}

            <section className="border-b border-gray-800 p-8 sm:p-12">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">
                Executive Summary
              </p>

              <div className="mt-6 grid gap-6 lg:grid-cols-3">

                <div className="rounded-2xl border border-gray-800 bg-black p-6 lg:col-span-1">
                  <p className="text-sm text-gray-500">
                    Overall Security Score
                  </p>

                  <div className="mt-4 flex items-end gap-2">
                    <span className="text-6xl font-bold">
                      {score}
                    </span>

                    <span className="mb-2 text-xl text-gray-600">
                      /100
                    </span>
                  </div>

                  <p className="mt-4 font-semibold">
                    {assessment.risk_level}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4 lg:col-span-2">
                  <SummaryCard
                    label="Critical"
                    value={
                      assessment.critical_issues ?? 0
                    }
                  />

                  <SummaryCard
                    label="High"
                    value={
                      assessment.high_issues ?? 0
                    }
                  />

                  <SummaryCard
                    label="Medium"
                    value={
                      assessment.medium_issues ?? 0
                    }
                  />

                  <SummaryCard
                    label="Not Sure"
                    value={
                      assessment.unsure_count ?? 0
                    }
                  />
                </div>
              </div>

              <div className="mt-8 rounded-2xl border border-gray-800 bg-black p-6">
                <h2 className="text-xl font-semibold">
                  Assessment Overview
                </h2>

                <p className="mt-3 leading-7 text-gray-400">
                  Fortivra assessed the organisation
                  across areas including account
                  security, devices, software,
                  backups, email and phishing,
                  network security, policies and
                  employee practices.
                </p>

                <p className="mt-3 leading-7 text-gray-400">
                  This report highlights identified
                  weaknesses and provides a prioritised
                  action plan intended to help improve
                  the organisation&apos;s cyber security
                  posture.
                </p>
              </div>
            </section>

            {/* BUSINESS PROFILE */}

            <section className="border-b border-gray-800 p-8 sm:p-12">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">
                Organisation Profile
              </p>

              <h2 className="mt-3 text-3xl font-bold">
                {business.name}
              </h2>

              <div className="mt-6 grid gap-4 sm:grid-cols-3">
                <ProfileField
                  label="Industry"
                  value={
                    business.industry ??
                    "Not specified"
                  }
                />

                <ProfileField
                  label="Employees"
                  value={
                    business.employee_count ??
                    "Not specified"
                  }
                />

                <ProfileField
                  label="IT Management"
                  value={
                    business.it_management ??
                    "Not specified"
                  }
                />
              </div>
            </section>

            {/* FINDINGS */}

            <section className="border-b border-gray-800 p-8 sm:p-12">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">
                Security Findings
              </p>

              <h2 className="mt-3 text-3xl font-bold">
                Areas Requiring Improvement
              </h2>

              <p className="mt-3 text-gray-400">
                {failedResponses.length} controls were
                identified as requiring action.
              </p>

              {failedResponses.length === 0 ? (
                <div className="mt-8 rounded-2xl border border-gray-800 bg-black p-6">
                  <p className="font-semibold">
                    No failed controls identified.
                  </p>
                </div>
              ) : (
                <div className="mt-8 space-y-4">
                  {failedResponses.map(
                    (response, index) => {
                      const question =
                        getQuestion(response);

                      if (!question) {
                        return null;
                      }

                      return (
                        <div
                          key={response.id}
                          className="rounded-2xl border border-gray-800 bg-black p-6"
                        >
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="text-sm font-semibold text-gray-600">
                              {String(index + 1).padStart(
                                2,
                                "0"
                              )}
                            </span>

                            <span className="rounded-full border border-gray-700 px-3 py-1 text-xs font-semibold uppercase">
                              {question.risk_level}
                            </span>

                            <span className="text-sm text-gray-500">
                              {question.category}
                            </span>
                          </div>

                          <h3 className="mt-4 text-lg font-semibold">
                            {question.question}
                          </h3>

                          <div className="mt-5 border-t border-gray-800 pt-5">
                            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                              Recommendation
                            </p>

                            <p className="mt-2 leading-7 text-gray-400">
                              {
                                getRecommendation(
                                  question.question,
                                  question.category
                                ).summary
                              }
                            </p>
                          </div>
                        </div>
                      );
                    }
                  )}
                </div>
              )}
            </section>

            {/* POSITIVE CONTROLS */}

            <section className="border-b border-gray-800 p-8 sm:p-12">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">
                Existing Controls
              </p>

              <h2 className="mt-3 text-3xl font-bold">
                Areas Performing Well
              </h2>

              <p className="mt-3 text-gray-400">
                {passedResponses.length} controls were
                confirmed as being in place.
              </p>

              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                {passedResponses
                  .slice(0, 12)
                  .map((response) => {
                    const question =
                      getQuestion(response);

                    if (!question) {
                      return null;
                    }

                    return (
                      <div
                        key={response.id}
                        className="flex gap-3 rounded-xl border border-gray-800 bg-black p-4"
                      >
                        <span className="mt-0.5">
                          ✓
                        </span>

                        <div>
                          <p className="font-medium">
                            {question.question}
                          </p>

                          <p className="mt-1 text-xs text-gray-600">
                            {question.category}
                          </p>
                        </div>
                      </div>
                    );
                  })}
              </div>

              {passedResponses.length > 12 && (
                <p className="mt-5 text-sm text-gray-500">
                  Plus{" "}
                  {passedResponses.length - 12}{" "}
                  additional controls.
                </p>
              )}
            </section>

            {/* UNVERIFIED */}

            {unsureResponses.length > 0 && (
              <section className="border-b border-gray-800 p-8 sm:p-12">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">
                  Verification Required
                </p>

                <h2 className="mt-3 text-3xl font-bold">
                  Controls Marked Not Sure
                </h2>

                <p className="mt-3 text-gray-400">
                  These controls should be checked
                  internally before the organisation
                  assumes they are in place.
                </p>

                <div className="mt-8 space-y-3">
                  {unsureResponses.map(
                    (response) => {
                      const question =
                        getQuestion(response);

                      if (!question) {
                        return null;
                      }

                      return (
                        <div
                          key={response.id}
                          className="rounded-xl border border-gray-800 bg-black p-4"
                        >
                          <p className="font-medium">
                            {question.question}
                          </p>

                          <p className="mt-1 text-xs text-gray-600">
                            {question.category}
                          </p>
                        </div>
                      );
                    }
                  )}
                </div>
              </section>
            )}

            {/* DISCLAIMER */}

            <section className="p-8 sm:p-12">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">
                Important Information
              </p>

              <p className="mt-4 text-sm leading-7 text-gray-500">
                This Fortivra assessment is intended
                to help organisations identify
                potential areas for cyber security
                improvement. It does not constitute a
                penetration test, formal security
                audit, Cyber Essentials certification,
                legal advice, regulatory advice or a
                guarantee that all cyber security
                weaknesses have been identified.
              </p>

              <div className="mt-8 border-t border-gray-800 pt-6">
                <p className="text-sm font-semibold">
                  Fortivra Cyber Security
                </p>

                <p className="mt-1 text-xs text-gray-600">
                  Report generated from assessment{" "}
                  {assessment.id
                    .slice(0, 8)
                    .toUpperCase()}
                </p>
              </div>
            </section>
          </div>
        </div>
      </main>
    </>
  );
}

function SummaryCard({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-2xl border border-gray-800 bg-black p-5">
      <p className="text-sm text-gray-500">
        {label}
      </p>

      <p className="mt-3 text-3xl font-bold">
        {value}
      </p>
    </div>
  );
}

function ProfileField({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="rounded-xl border border-gray-800 bg-black p-5">
      <p className="text-xs uppercase tracking-wide text-gray-600">
        {label}
      </p>

      <p className="mt-2 font-semibold">
        {value}
      </p>
    </div>
  );
}

function getRecommendation(
  question: string,
  category: string
) {
  const text = question.toLowerCase();

  if (
    text.includes("multi-factor") ||
    text.includes("multifactor") ||
    text.includes("mfa")
  ) {
    return {
      summary:
        "Enable multi-factor authentication on important business accounts, prioritising administrator, email and cloud accounts.",
    };
  }

  if (
    text.includes("backup") ||
    text.includes("backed up")
  ) {
    return {
      summary:
        "Create regular backups of important business information, keep backups protected from normal user access and test restoration periodically.",
    };
  }

  if (text.includes("password")) {
    return {
      summary:
        "Require strong and unique passwords for business accounts and consider using a password manager to reduce password reuse.",
    };
  }

  if (
    text.includes("phishing") ||
    text.includes("email")
  ) {
    return {
      summary:
        "Improve email security and staff awareness so suspicious emails, links and payment requests can be identified and reported quickly.",
    };
  }

  if (
    text.includes("incident response") ||
    text.includes("cyber incident") ||
    text.includes("data breach")
  ) {
    return {
      summary:
        "Create a documented cyber incident response plan covering responsibilities, escalation, containment, recovery and important contacts.",
    };
  }

  return {
    summary: `Review this ${category} control and implement an appropriate documented security measure to address the weakness identified.`,
  };
}