import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import Navbar from "@/components/Navbar";

// --------------------------------------------------
// TYPES
// --------------------------------------------------

type QuestionData = {
  id: string;
  category: string;
  question: string;
  risk_level: string;
  weight: number;
};

type SecurityTask = {
  id: string;
  status: string;
  created_at: string | null;
  completed_at: string | null;
  question_id: string;
  questions: QuestionData | QuestionData[] | null;
};

type AssessmentData = {
  id: string;
  score: number | string | null;
  risk_level: string | null;
  critical_issues: number | null;
  high_issues: number | null;
  medium_issues: number | null;
  unsure_count: number | null;
  completed_at: string | null;
};

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function getQuestion(
  task: SecurityTask
): QuestionData | null {
  if (!task.questions) {
    return null;
  }

  if (Array.isArray(task.questions)) {
    return task.questions[0] ?? null;
  }

  return task.questions;
}

function getRiskBadgeClasses(
  riskLevel: string | null | undefined
) {
  const risk = riskLevel?.toLowerCase();

  if (risk === "critical") {
    return "border-red-900/60 bg-red-950/30 text-red-300";
  }

  if (risk === "high") {
    return "border-orange-900/60 bg-orange-950/30 text-orange-300";
  }

  if (risk === "medium") {
    return "border-yellow-900/60 bg-yellow-950/30 text-yellow-300";
  }

  if (risk === "low") {
    return "border-green-900/60 bg-green-950/30 text-green-300";
  }

  return "border-gray-700 bg-gray-900 text-gray-300";
}

function formatChange(value: number) {
  if (value > 0) {
    return `+${value}`;
  }

  return String(value);
}

// --------------------------------------------------
// MARK SECURITY TASK COMPLETE
// --------------------------------------------------

async function markTaskComplete(formData: FormData) {
  "use server";

  const taskId = formData.get("task_id");

  if (!taskId || typeof taskId !== "string") {
    return;
  }

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: business } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_user_id", user.id)
    .maybeSingle();

  if (!business) {
    redirect("/business-setup");
  }

  const { error } = await supabase
    .from("security_tasks")
    .update({
      status: "completed",
      completed_at: new Date().toISOString(),
    })
    .eq("id", taskId)
    .eq("business_id", business.id);

  if (error) {
    console.error(
      "Unable to complete task:",
      error.message
    );
    return;
  }

  revalidatePath("/dashboard");
}

// --------------------------------------------------
// DASHBOARD
// --------------------------------------------------

export default async function DashboardPage() {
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

  // --------------------------------------------------
  // ASSESSMENTS
  // --------------------------------------------------

  const { data: assessmentData } = await supabase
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
    });

  const assessments =
    (assessmentData as AssessmentData[] | null) ?? [];

  const latestAssessment =
    assessments.length > 0
      ? assessments[0]
      : null;

  const previousAssessment =
    assessments.length > 1
      ? assessments[1]
      : null;

  // --------------------------------------------------
  // SECURITY TASKS
  // --------------------------------------------------

  let securityTasks: SecurityTask[] = [];

  if (latestAssessment) {
    const {
      data: tasks,
      error: tasksError,
    } = await supabase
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
      .eq("business_id", business.id)
      .eq(
        "assessment_id",
        latestAssessment.id
      );

    if (tasksError) {
      console.error(
        "Unable to load security tasks:",
        tasksError.message
      );
    }

    securityTasks =
      (tasks as SecurityTask[] | null) ?? [];
  }

  // --------------------------------------------------
  // SORT TASKS
  // --------------------------------------------------

  const riskOrder: Record<string, number> = {
    critical: 1,
    high: 2,
    medium: 3,
    low: 4,
  };

  securityTasks.sort((a, b) => {
    const aQuestion = getQuestion(a);
    const bQuestion = getQuestion(b);

    const aRisk =
      aQuestion?.risk_level?.toLowerCase() ??
      "medium";

    const bRisk =
      bQuestion?.risk_level?.toLowerCase() ??
      "medium";

    return (
      (riskOrder[aRisk] ?? 99) -
      (riskOrder[bRisk] ?? 99)
    );
  });

  const openTasks = securityTasks.filter(
    (task) => task.status !== "completed"
  );

  const completedTasks = securityTasks.filter(
    (task) => task.status === "completed"
  );

  const totalTasks = securityTasks.length;

  const completionPercentage =
    totalTasks > 0
      ? Math.round(
          (completedTasks.length / totalTasks) * 100
        )
      : 0;

  // --------------------------------------------------
  // TREND CALCULATIONS
  // --------------------------------------------------

  const score = Math.round(
    Number(latestAssessment?.score ?? 0)
  );

  const previousScore = previousAssessment
    ? Math.round(
        Number(previousAssessment.score ?? 0)
      )
    : null;

  const scoreChange =
    previousScore !== null
      ? score - previousScore
      : null;

  const criticalChange =
    latestAssessment && previousAssessment
      ? (latestAssessment.critical_issues ?? 0) -
        (previousAssessment.critical_issues ?? 0)
      : null;

  const highChange =
    latestAssessment && previousAssessment
      ? (latestAssessment.high_issues ?? 0) -
        (previousAssessment.high_issues ?? 0)
      : null;

  const chartAssessments = [...assessments]
    .reverse()
    .slice(-8);

  // --------------------------------------------------
  // PAGE
  // --------------------------------------------------

  return (
    <>
      <Navbar />

      <main className="min-h-screen bg-black px-6 py-10">
        <div className="mx-auto max-w-7xl">

          {/* PAGE HEADER */}

          <header className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-gray-500">
                Security Overview
              </p>

              <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">
                Security Dashboard
              </h1>

              <p className="mt-3 text-gray-400">
                Monitor and improve the cyber security
                posture of{" "}
                <span className="font-medium text-gray-200">
                  {business.name}
                </span>
                .
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              {latestAssessment && (
                <Link
                  href="/dashboard/report"
                  className="inline-flex items-center justify-center rounded-xl border border-gray-700 px-5 py-3 font-semibold text-gray-200 transition hover:border-gray-500 hover:bg-gray-900"
                >
                  View Security Report
                </Link>
              )}

              <Link
                href="/"
                className="inline-flex items-center justify-center rounded-xl bg-white px-5 py-3 font-semibold text-black transition hover:bg-gray-200"
              >
                + New Assessment
              </Link>
            </div>
          </header>

          {/* TOP DASHBOARD */}

          <section className="mt-10 grid gap-5 lg:grid-cols-12">

            {/* SCORE */}

            <div className="rounded-2xl border border-gray-800 bg-gray-950 p-7 lg:col-span-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">
                    Cyber Security Score
                  </p>

                  <p className="mt-2 text-sm text-gray-400">
                    Latest assessment
                  </p>
                </div>

                {latestAssessment && (
                  <span
                    className={`rounded-full border px-3 py-1 text-xs font-semibold uppercase ${getRiskBadgeClasses(
                      latestAssessment.risk_level
                    )}`}
                  >
                    {latestAssessment.risk_level ??
                      "Unknown"}{" "}
                    Risk
                  </span>
                )}
              </div>

              {latestAssessment ? (
                <>
                  <div className="mt-8 flex items-end gap-3">
                    <span className="text-7xl font-bold tracking-tight sm:text-8xl">
                      {score}
                    </span>

                    <span className="mb-3 text-2xl font-medium text-gray-600">
                      /100
                    </span>
                  </div>

                  {scoreChange !== null && (
                    <div className="mt-3">
                      <span
                        className={`text-sm font-semibold ${
                          scoreChange > 0
                            ? "text-green-400"
                            : scoreChange < 0
                            ? "text-red-400"
                            : "text-gray-400"
                        }`}
                      >
                        {scoreChange > 0
                          ? "↑"
                          : scoreChange < 0
                          ? "↓"
                          : "→"}{" "}
                        {Math.abs(scoreChange)} points
                      </span>

                      <span className="ml-2 text-sm text-gray-600">
                        since previous assessment
                      </span>
                    </div>
                  )}

                  <div className="mt-7">
                    <div className="mb-2 flex items-center justify-between text-xs text-gray-500">
                      <span>
                        Security posture
                      </span>

                      <span>{score}%</span>
                    </div>

                    <div className="h-2 overflow-hidden rounded-full bg-gray-800">
                      <div
                        className="h-full rounded-full bg-white"
                        style={{
                          width: `${Math.min(
                            Math.max(score, 0),
                            100
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  <p className="mt-5 text-sm leading-6 text-gray-500">
                    Complete the recommended security
                    actions below to improve your
                    organisation&apos;s cyber security
                    posture.
                  </p>
                </>
              ) : (
                <div className="mt-8">
                  <h2 className="text-2xl font-semibold">
                    No assessment yet
                  </h2>

                  <p className="mt-3 text-gray-400">
                    Complete your first assessment to
                    generate a security score.
                  </p>

                  <Link
                    href="/"
                    className="mt-6 inline-block rounded-lg bg-white px-5 py-3 font-semibold text-black"
                  >
                    Start Assessment
                  </Link>
                </div>
              )}
            </div>

            {/* RIGHT SIDE */}

            <div className="grid gap-5 sm:grid-cols-2 lg:col-span-7">

              <div className="rounded-2xl border border-gray-800 bg-gray-950 p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">
                  Actions Remaining
                </p>

                <p className="mt-5 text-5xl font-bold">
                  {openTasks.length}
                </p>

                <p className="mt-2 text-sm text-gray-500">
                  security improvements left
                </p>
              </div>

              <div className="rounded-2xl border border-gray-800 bg-gray-950 p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">
                  Action Progress
                </p>

                <p className="mt-5 text-5xl font-bold">
                  {completionPercentage}
                  <span className="text-2xl text-gray-600">
                    %
                  </span>
                </p>

                <p className="mt-2 text-sm text-gray-500">
                  {completedTasks.length} of{" "}
                  {totalTasks} completed
                </p>
              </div>

              <div className="rounded-2xl border border-gray-800 bg-gray-950 p-6 sm:col-span-2">
                <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">
                      Business Profile
                    </p>

                    <h2 className="mt-3 text-2xl font-semibold">
                      {business.name}
                    </h2>
                  </div>

                  <div className="grid gap-4 text-sm sm:grid-cols-3">
                    <BusinessDetail
                      label="Industry"
                      value={
                        business.industry ||
                        "Not specified"
                      }
                    />

                    <BusinessDetail
                      label="Employees"
                      value={
                        business.employee_count ||
                        "Not specified"
                      }
                    />

                    <BusinessDetail
                      label="IT Management"
                      value={
                        business.it_management ||
                        "Not specified"
                      }
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* RISK SUMMARY */}

          {latestAssessment && (
            <section className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
              <MetricCard
                label="Critical"
                value={
                  latestAssessment.critical_issues ?? 0
                }
                description="Immediate attention"
              />

              <MetricCard
                label="High"
                value={
                  latestAssessment.high_issues ?? 0
                }
                description="High priority"
              />

              <MetricCard
                label="Medium"
                value={
                  latestAssessment.medium_issues ?? 0
                }
                description="Needs improvement"
              />

              <MetricCard
                label="Not Sure"
                value={
                  latestAssessment.unsure_count ?? 0
                }
                description="Needs verification"
              />
            </section>
          )}

          {/* SECURITY PROGRESS */}

          {latestAssessment && (
            <section className="mt-10 rounded-2xl border border-gray-800 bg-gray-950 p-6 sm:p-8">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">
                    Security Progress
                  </p>

                  <h2 className="mt-2 text-3xl font-bold">
                    Assessment Trends
                  </h2>

                  <p className="mt-2 text-gray-400">
                    Track how your security posture
                    changes between assessments.
                  </p>
                </div>

                <div className="rounded-full border border-gray-800 px-4 py-2 text-sm text-gray-400">
                  {assessments.length}{" "}
                  {assessments.length === 1
                    ? "assessment"
                    : "assessments"}
                </div>
              </div>

              {previousAssessment ? (
                <>
                  {/* COMPARISON CARDS */}

                  <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <TrendCard
                      label="Security Score"
                      current={score}
                      previous={previousScore ?? 0}
                      change={scoreChange ?? 0}
                      higherIsBetter
                      suffix="/100"
                    />

                    <TrendCard
                      label="Critical Issues"
                      current={
                        latestAssessment.critical_issues ??
                        0
                      }
                      previous={
                        previousAssessment.critical_issues ??
                        0
                      }
                      change={criticalChange ?? 0}
                      higherIsBetter={false}
                    />

                    <TrendCard
                      label="High Issues"
                      current={
                        latestAssessment.high_issues ??
                        0
                      }
                      previous={
                        previousAssessment.high_issues ??
                        0
                      }
                      change={highChange ?? 0}
                      higherIsBetter={false}
                    />

                    <div className="rounded-xl border border-gray-800 bg-black p-5">
                      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                        Previous Score
                      </p>

                      <p className="mt-4 text-3xl font-bold">
                        {previousScore}
                        <span className="text-base text-gray-600">
                          /100
                        </span>
                      </p>

                      <p className="mt-2 text-xs text-gray-600">
                        {previousAssessment.completed_at
                          ? new Date(
                              previousAssessment.completed_at
                            ).toLocaleDateString(
                              "en-GB"
                            )
                          : "Previous assessment"}
                      </p>
                    </div>
                  </div>

                  {/* SCORE HISTORY */}

                  <div className="mt-8 rounded-2xl border border-gray-800 bg-black p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-semibold">
                          Score History
                        </h3>

                        <p className="mt-1 text-xs text-gray-600">
                          Latest{" "}
                          {chartAssessments.length}{" "}
                          assessments
                        </p>
                      </div>

                      <span className="text-sm text-gray-500">
                        Score /100
                      </span>
                    </div>

                    <div className="mt-8 flex h-56 items-end gap-3">
                      {chartAssessments.map(
                        (assessment, index) => {
                          const assessmentScore =
                            Math.round(
                              Number(
                                assessment.score ?? 0
                              )
                            );

                          return (
                            <div
                              key={assessment.id}
                              className="flex h-full flex-1 flex-col justify-end"
                            >
                              <div className="mb-2 text-center text-xs font-semibold text-gray-400">
                                {assessmentScore}
                              </div>

                              <div className="flex h-40 items-end rounded-lg bg-gray-900">
                                <div
                                  className="w-full rounded-lg bg-white transition-all"
                                  style={{
                                    height: `${Math.max(
                                      assessmentScore,
                                      4
                                    )}%`,
                                  }}
                                />
                              </div>

                              <p className="mt-3 truncate text-center text-[10px] text-gray-600">
                                {assessment.completed_at
                                  ? new Date(
                                      assessment.completed_at
                                    ).toLocaleDateString(
                                      "en-GB",
                                      {
                                        day: "2-digit",
                                        month: "2-digit",
                                      }
                                    )
                                  : `#${index + 1}`}
                              </p>
                            </div>
                          );
                        }
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <div className="mt-8 rounded-xl border border-gray-800 bg-black p-6">
                  <h3 className="text-lg font-semibold">
                    Complete another assessment to
                    unlock trends
                  </h3>

                  <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-500">
                    Once you complete a second
                    assessment, Fortivra will compare
                    your scores and issue counts so you
                    can see whether your cyber security
                    posture is improving.
                  </p>

                  <Link
                    href="/"
                    className="mt-5 inline-flex rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-black"
                  >
                    Start Another Assessment
                  </Link>
                </div>
              )}
            </section>
          )}

          {/* ACTION PLAN */}

          {latestAssessment && (
            <section className="mt-10">
              <div className="flex flex-col gap-5 border-b border-gray-800 pb-6 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">
                    Security Action Plan
                  </p>

                  <h2 className="mt-2 text-3xl font-bold">
                    Recommended Actions
                  </h2>

                  <p className="mt-2 text-gray-400">
                    Prioritised improvements from your
                    latest assessment.
                  </p>
                </div>

                {totalTasks > 0 && (
                  <div className="min-w-[220px]">
                    <div className="mb-2 flex justify-between text-xs text-gray-500">
                      <span>
                        Overall progress
                      </span>

                      <span>
                        {completionPercentage}%
                      </span>
                    </div>

                    <div className="h-2 overflow-hidden rounded-full bg-gray-800">
                      <div
                        className="h-full rounded-full bg-white transition-all"
                        style={{
                          width: `${completionPercentage}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {totalTasks === 0 && (
                <div className="mt-6 rounded-2xl border border-gray-800 bg-gray-950 p-8">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border border-gray-700 text-xl">
                    ✓
                  </div>

                  <h3 className="mt-5 text-xl font-semibold">
                    No security actions required
                  </h3>

                  <p className="mt-2 max-w-xl text-gray-400">
                    Your latest assessment did not
                    identify any controls requiring
                    additional action.
                  </p>
                </div>
              )}

              {openTasks.length > 0 && (
                <div className="mt-6">
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="text-lg font-semibold">
                      To Do
                    </h3>

                    <span className="rounded-full border border-gray-800 px-3 py-1 text-xs text-gray-500">
                      {openTasks.length} remaining
                    </span>
                  </div>

                  <div className="space-y-3">
                    {openTasks.map(
                      (task, index) => {
                        const question =
                          getQuestion(task);

                        return (
                          <div
                            key={task.id}
                            className="group rounded-2xl border border-gray-800 bg-gray-950 p-5 transition hover:border-gray-700"
                          >
                            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                              <div className="flex gap-4">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gray-800 bg-black text-sm font-semibold text-gray-500">
                                  {String(
                                    index + 1
                                  ).padStart(
                                    2,
                                    "0"
                                  )}
                                </div>

                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span
                                      className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase ${getRiskBadgeClasses(
                                        question?.risk_level
                                      )}`}
                                    >
                                      {question?.risk_level ??
                                        "Unknown"}
                                    </span>

                                    <span className="text-xs text-gray-500">
                                      {question?.category ??
                                        "Security"}
                                    </span>
                                  </div>

                                  <h4 className="mt-3 max-w-3xl font-semibold leading-6 text-gray-100">
                                    {question?.question ??
                                      "Security action"}
                                  </h4>
                                </div>
                              </div>

                              <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                                <Link
                                  href={`/dashboard/tasks/${task.id}`}
                                  className="rounded-lg bg-white px-4 py-2.5 text-center text-sm font-semibold text-black transition hover:bg-gray-200"
                                >
                                  View Guidance
                                </Link>

                                <form
                                  action={
                                    markTaskComplete
                                  }
                                >
                                  <input
                                    type="hidden"
                                    name="task_id"
                                    value={task.id}
                                  />

                                  <button
                                    type="submit"
                                    className="w-full rounded-lg border border-gray-700 px-4 py-2.5 text-sm font-semibold text-gray-300 transition hover:border-gray-500 hover:text-white"
                                  >
                                    Mark Complete
                                  </button>
                                </form>
                              </div>
                            </div>
                          </div>
                        );
                      }
                    )}
                  </div>
                </div>
              )}

              {completedTasks.length > 0 && (
                <div className="mt-10">
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="text-lg font-semibold">
                      Completed
                    </h3>

                    <span className="text-xs text-gray-500">
                      {completedTasks.length} actions
                    </span>
                  </div>

                  <div className="space-y-3">
                    {completedTasks.map(
                      (task) => {
                        const question =
                          getQuestion(task);

                        return (
                          <div
                            key={task.id}
                            className="rounded-2xl border border-gray-900 bg-gray-950/50 p-5"
                          >
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                              <div className="flex items-start gap-4">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-gray-800 text-sm text-gray-400">
                                  ✓
                                </div>

                                <div>
                                  <p className="font-medium text-gray-400">
                                    {question?.question ??
                                      "Security action"}
                                  </p>

                                  <p className="mt-1 text-xs text-gray-600">
                                    Completed
                                    {task.completed_at
                                      ? ` on ${new Date(
                                          task.completed_at
                                        ).toLocaleDateString(
                                          "en-GB"
                                        )}`
                                      : ""}
                                  </p>
                                </div>
                              </div>

                              <Link
                                href={`/dashboard/tasks/${task.id}`}
                                className="text-sm font-medium text-gray-500 transition hover:text-white"
                              >
                                View Guidance →
                              </Link>
                            </div>
                          </div>
                        );
                      }
                    )}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* ASSESSMENT HISTORY */}

          <section className="mt-12 border-t border-gray-800 pt-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gray-500">
                Assessment History
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                Previous Assessments
              </h2>

              <p className="mt-2 text-sm text-gray-500">
                Track changes in your security posture
                over time.
              </p>
            </div>

            {assessments.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-gray-800 bg-gray-950 p-6">
                <p className="text-gray-400">
                  No previous assessments yet.
                </p>
              </div>
            ) : (
              <div className="mt-6 overflow-hidden rounded-2xl border border-gray-800">
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-gray-950">
                      <tr className="border-b border-gray-800 text-xs uppercase tracking-wide text-gray-500">
                        <th className="px-5 py-4 font-medium">
                          Date
                        </th>

                        <th className="px-5 py-4 font-medium">
                          Score
                        </th>

                        <th className="px-5 py-4 font-medium">
                          Change
                        </th>

                        <th className="px-5 py-4 font-medium">
                          Risk
                        </th>

                        <th className="px-5 py-4 font-medium">
                          Critical
                        </th>

                        <th className="px-5 py-4 font-medium">
                          High
                        </th>

                        <th className="px-5 py-4 font-medium">
                          Medium
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {assessments.map(
                        (
                          assessment,
                          index
                        ) => {
                          const olderAssessment =
                            assessments[
                              index + 1
                            ];

                          const currentScore =
                            Math.round(
                              Number(
                                assessment.score ??
                                  0
                              )
                            );

                          const tableChange =
                            olderAssessment
                              ? currentScore -
                                Math.round(
                                  Number(
                                    olderAssessment.score ??
                                      0
                                  )
                                )
                              : null;

                          return (
                            <tr
                              key={
                                assessment.id
                              }
                              className="border-b border-gray-900 last:border-b-0"
                            >
                              <td className="px-5 py-4 text-sm text-gray-400">
                                {assessment.completed_at
                                  ? new Date(
                                      assessment.completed_at
                                    ).toLocaleDateString(
                                      "en-GB"
                                    )
                                  : "Incomplete"}
                              </td>

                              <td className="px-5 py-4">
                                <span className="text-lg font-bold">
                                  {currentScore}
                                </span>

                                <span className="text-sm text-gray-600">
                                  /100
                                </span>
                              </td>

                              <td className="px-5 py-4">
                                {tableChange !==
                                null ? (
                                  <span
                                    className={`text-sm font-semibold ${
                                      tableChange >
                                      0
                                        ? "text-green-400"
                                        : tableChange <
                                          0
                                        ? "text-red-400"
                                        : "text-gray-500"
                                    }`}
                                  >
                                    {tableChange >
                                    0
                                      ? "↑ "
                                      : tableChange <
                                        0
                                      ? "↓ "
                                      : "→ "}
                                    {formatChange(
                                      tableChange
                                    )}
                                  </span>
                                ) : (
                                  <span className="text-sm text-gray-700">
                                    —
                                  </span>
                                )}
                              </td>

                              <td className="px-5 py-4">
                                <span
                                  className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${getRiskBadgeClasses(
                                    assessment.risk_level
                                  )}`}
                                >
                                  {assessment.risk_level ??
                                    "Unknown"}
                                </span>
                              </td>

                              <td className="px-5 py-4 text-gray-400">
                                {assessment.critical_issues ??
                                  0}
                              </td>

                              <td className="px-5 py-4 text-gray-400">
                                {assessment.high_issues ??
                                  0}
                              </td>

                              <td className="px-5 py-4 text-gray-400">
                                {assessment.medium_issues ??
                                  0}
                              </td>
                            </tr>
                          );
                        }
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>

          <footer className="mt-16 border-t border-gray-900 py-8 text-center text-xs text-gray-600">
            Fortivra Cyber Security
          </footer>
        </div>
      </main>
    </>
  );
}

// --------------------------------------------------
// METRIC CARD
// --------------------------------------------------

function MetricCard({
  label,
  value,
  description,
}: {
  label: string;
  value: number | null;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-gray-800 bg-gray-950 p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.15em] text-gray-500">
        {label}
      </p>

      <p className="mt-3 text-3xl font-bold">
        {value ?? 0}
      </p>

      <p className="mt-1 text-xs text-gray-600">
        {description}
      </p>
    </div>
  );
}

// --------------------------------------------------
// TREND CARD
// --------------------------------------------------

function TrendCard({
  label,
  current,
  previous,
  change,
  higherIsBetter,
  suffix = "",
}: {
  label: string;
  current: number;
  previous: number;
  change: number;
  higherIsBetter: boolean;
  suffix?: string;
}) {
  const improved =
    change === 0
      ? null
      : higherIsBetter
      ? change > 0
      : change < 0;

  return (
    <div className="rounded-xl border border-gray-800 bg-black p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
        {label}
      </p>

      <div className="mt-4 flex items-end gap-2">
        <p className="text-3xl font-bold">
          {current}
          {suffix && (
            <span className="text-sm font-normal text-gray-600">
              {suffix}
            </span>
          )}
        </p>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <span
          className={`text-sm font-semibold ${
            improved === true
              ? "text-green-400"
              : improved === false
              ? "text-red-400"
              : "text-gray-500"
          }`}
        >
          {change > 0
            ? "↑"
            : change < 0
            ? "↓"
            : "→"}{" "}
          {Math.abs(change)}
        </span>

        <span className="text-xs text-gray-600">
          from {previous}
          {suffix}
        </span>
      </div>
    </div>
  );
}

// --------------------------------------------------
// BUSINESS DETAIL
// --------------------------------------------------

function BusinessDetail({
  label,
  value,
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div>
      <p className="text-xs text-gray-600">
        {label}
      </p>

      <p className="mt-1 font-medium text-gray-300">
        {value}
      </p>
    </div>
  );
}