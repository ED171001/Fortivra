"use client";

import Link from "next/link";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Question = {
  id: string;
  code: string;
  category: string;
  question: string;
  risk_level: string;
  weight: number;
  display_order: number;
};

type Props = {
  questions: Question[];
};

export default function Assessment({ questions }: Props) {
  const supabase = createClient();

  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [showResults, setShowResults] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  if (questions.length === 0) {
    return <p>No questions available.</p>;
  }

  const question = questions[currentQuestion];

  const selectAnswer = (answer: string) => {
    setAnswers((currentAnswers) => ({
      ...currentAnswers,
      [question.id]: answer,
    }));
  };

  const progress =
    ((currentQuestion + 1) / questions.length) * 100;

  const calculateResults = () => {
    let totalPossible = 0;
    let totalEarned = 0;

    let criticalIssues = 0;
    let highIssues = 0;
    let mediumIssues = 0;
    let unsureCount = 0;

    questions.forEach((q) => {
      const answer = answers[q.id];

      totalPossible += q.weight;

      if (answer === "Yes") {
        totalEarned += q.weight;
      }

      if (answer === "Not Sure") {
        unsureCount += 1;
      }

      if (answer === "No") {
        if (q.risk_level === "critical") {
          criticalIssues += 1;
        }

        if (q.risk_level === "high") {
          highIssues += 1;
        }

        if (q.risk_level === "medium") {
          mediumIssues += 1;
        }
      }
    });

    const score =
      totalPossible > 0
        ? Math.round((totalEarned / totalPossible) * 100)
        : 0;

    return {
      score,
      criticalIssues,
      highIssues,
      mediumIssues,
      unsureCount,
    };
  };

  const results = calculateResults();

  const getRiskLabel = () => {
    if (results.score >= 90) {
      return "Strong Security";
    }

    if (results.score >= 80) {
      return "Good Security";
    }

    if (results.score >= 60) {
      return "Moderate Security";
    }

    if (results.score >= 40) {
      return "Significant Improvements Needed";
    }

    return "High Risk";
  };

  const getFailedQuestions = () => {
    return questions.filter(
      (q) => answers[q.id] === "No"
    );
  };

  const getRecommendation = (question: Question) => {
    const text = question.question.toLowerCase();

    if (
      text.includes("multi-factor") ||
      text.includes("multifactor") ||
      text.includes("mfa") ||
      text.includes("two-factor") ||
      text.includes("2fa")
    ) {
      return {
        title: "Enable Multi-Factor Authentication",
        description:
          "Enable MFA on important business accounts, especially email, administrator, cloud and financial accounts. This provides an additional layer of protection if a password is stolen.",
      };
    }

    if (
      text.includes("backup") ||
      text.includes("back up")
    ) {
      return {
        title: "Improve Your Backup Protection",
        description:
          "Create regular backups of important business data and keep at least one backup separate from your main systems. Test your backups regularly to make sure files can be restored successfully.",
      };
    }

    if (
      text.includes("incident response") ||
      text.includes("cyber attack") ||
      text.includes("cyber incident") ||
      text.includes("data breach")
    ) {
      return {
        title: "Create an Incident Response Plan",
        description:
          "Document what staff should do during a cyber incident, who must be contacted, how affected systems should be isolated and how the business will recover.",
      };
    }

    if (
      text.includes("password") ||
      text.includes("passwords")
    ) {
      return {
        title: "Strengthen Password Security",
        description:
          "Require strong unique passwords for business accounts. Consider using a password manager so staff can securely use different passwords for different services.",
      };
    }

    if (
      text.includes("update") ||
      text.includes("updates") ||
      text.includes("patch") ||
      text.includes("patching") ||
      text.includes("outdated")
    ) {
      return {
        title: "Keep Systems Updated",
        description:
          "Enable automatic security updates where possible and regularly patch operating systems, applications, browsers and network equipment.",
      };
    }

    if (
      text.includes("training") ||
      text.includes("awareness") ||
      text.includes("phishing")
    ) {
      return {
        title: "Improve Staff Security Awareness",
        description:
          "Provide regular cyber security awareness training covering phishing, suspicious links, passwords, data handling and how staff should report security concerns.",
      };
    }

    if (
      text.includes("employees leave") ||
      text.includes("employee leaves") ||
      text.includes("staff leave") ||
      text.includes("removing system access") ||
      text.includes("remove access")
    ) {
      return {
        title: "Create an Employee Offboarding Process",
        description:
          "Create a documented process for immediately disabling accounts and removing access when an employee leaves the business.",
      };
    }

    if (
      text.includes("administrator") ||
      text.includes("admin account") ||
      text.includes("access rights") ||
      text.includes("user access") ||
      text.includes("privilege")
    ) {
      return {
        title: "Review User Access",
        description:
          "Review who has access to business systems and remove unnecessary administrator privileges. Staff should only have the access required to perform their job.",
      };
    }

    if (text.includes("firewall")) {
      return {
        title: "Review Firewall Protection",
        description:
          "Make sure firewalls are enabled on business devices and network equipment. Remove unnecessary rules and prevent services from being exposed to the internet unless required.",
      };
    }

    if (
      text.includes("wi-fi") ||
      text.includes("wifi") ||
      text.includes("wireless") ||
      text.includes("router")
    ) {
      return {
        title: "Secure Your Business Network",
        description:
          "Secure business Wi-Fi and routers using strong encryption, unique administrator credentials and current firmware. Avoid using default passwords.",
      };
    }

    if (
      text.includes("antivirus") ||
      text.includes("anti-virus") ||
      text.includes("malware")
    ) {
      return {
        title: "Improve Malware Protection",
        description:
          "Make sure business devices use active and up-to-date malware protection. Built-in operating system protection should remain enabled and regularly updated.",
      };
    }

    if (text.includes("encrypt")) {
      return {
        title: "Protect Sensitive Data With Encryption",
        description:
          "Enable encryption on devices and services that store sensitive business information so data is harder to access if equipment or accounts are compromised.",
      };
    }

    if (
      text.includes("device") ||
      text.includes("laptop") ||
      text.includes("computer")
    ) {
      return {
        title: "Improve Device Security",
        description:
          "Maintain an inventory of business devices and ensure they are protected with secure authentication, updates, malware protection and appropriate access controls.",
      };
    }

    if (
      text.includes("responsible for cyber security") ||
      text.includes("who staff should contact")
    ) {
      return {
        title: "Assign Cyber Security Responsibility",
        description:
          "Clearly identify who is responsible for cyber security within the business and make sure employees know who to contact if they identify a security problem.",
      };
    }

    return {
      title: `Improve ${question.category}`,
      description:
        "Review this security control and introduce a documented process to address the weakness identified during your cyber security assessment.",
    };
  };

  const saveAssessment = async () => {
    setSaving(true);
    setSaveMessage("");

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setSaveMessage(
        "You must be signed in to save this assessment."
      );
      setSaving(false);
      return;
    }

    const {
      data: business,
      error: businessError,
    } = await supabase
      .from("businesses")
      .select("id")
      .eq("owner_user_id", user.id)
      .single();

    if (businessError || !business) {
      setSaveMessage(
        businessError?.message ??
          "No business profile was found for this account."
      );
      setSaving(false);
      return;
    }

    const {
      data: assessment,
      error: assessmentError,
    } = await supabase
      .from("assessments")
      .insert({
        business_id: business.id,
        completed_at: new Date().toISOString(),
        score: results.score,
        risk_level: getRiskLabel(),
        critical_issues: results.criticalIssues,
        high_issues: results.highIssues,
        medium_issues: results.mediumIssues,
        unsure_count: results.unsureCount,
      })
      .select("id")
      .single();

    if (assessmentError || !assessment) {
      setSaveMessage(
        assessmentError?.message ??
          "Unable to save the assessment."
      );
      setSaving(false);
      return;
    }

    const responseRows = questions.map((q) => {
      const answer = answers[q.id];

      let databaseAnswer = "unsure";
      let pointsAwarded = 0;

      if (answer === "Yes") {
        databaseAnswer = "yes";
        pointsAwarded = q.weight;
      }

      if (answer === "No") {
        databaseAnswer = "no";
      }

      if (answer === "Not Sure") {
        databaseAnswer = "unsure";
      }

      return {
        assessment_id: assessment.id,
        question_id: q.id,
        answer: databaseAnswer,
        points_awarded: pointsAwarded,
      };
    });

    const { error: responsesError } =
      await supabase
        .from("responses")
        .insert(responseRows);

    if (responsesError) {
      setSaveMessage(responsesError.message);
      setSaving(false);
      return;
    }

    const failedQuestions = questions.filter(
      (q) => answers[q.id] === "No"
    );

    if (failedQuestions.length > 0) {
      const taskRows = failedQuestions.map((q) => ({
        business_id: business.id,
        assessment_id: assessment.id,
        question_id: q.id,
        recommendation_id: null,
        status: "todo",
        assigned_to: null,
      }));

      const { error: tasksError } = await supabase
        .from("security_tasks")
        .insert(taskRows);

      if (tasksError) {
        setSaveMessage(
          `Assessment saved, but security tasks could not be created: ${tasksError.message}`
        );
        setSaving(false);
        return;
      }
    }

    setShowResults(true);
    setSaving(false);
  };

  if (showResults) {
    const failedQuestions = getFailedQuestions();

    return (
      <div className="mx-auto max-w-4xl">
        <div className="rounded-2xl border border-gray-700 p-8">
          <p className="text-sm uppercase tracking-wide text-gray-400">
            Your Cyber Security Score
          </p>

          <div className="mt-4 text-7xl font-bold">
            {results.score}
            <span className="text-3xl text-gray-500">
              /100
            </span>
          </div>

          <h2 className="mt-4 text-2xl font-semibold">
            {getRiskLabel()}
          </h2>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-gray-700 p-4">
              <p className="text-sm text-gray-400">
                Critical Issues
              </p>

              <p className="mt-2 text-3xl font-bold">
                {results.criticalIssues}
              </p>
            </div>

            <div className="rounded-xl border border-gray-700 p-4">
              <p className="text-sm text-gray-400">
                High Issues
              </p>

              <p className="mt-2 text-3xl font-bold">
                {results.highIssues}
              </p>
            </div>

            <div className="rounded-xl border border-gray-700 p-4">
              <p className="text-sm text-gray-400">
                Medium Issues
              </p>

              <p className="mt-2 text-3xl font-bold">
                {results.mediumIssues}
              </p>
            </div>

            <div className="rounded-xl border border-gray-700 p-4">
              <p className="text-sm text-gray-400">
                Not Sure
              </p>

              <p className="mt-2 text-3xl font-bold">
                {results.unsureCount}
              </p>
            </div>
          </div>
        </div>

        <section className="mt-10">
          <p className="text-sm uppercase tracking-wide text-gray-400">
            What to fix
          </p>

          <h2 className="mt-2 text-3xl font-bold">
            Priority Actions
          </h2>

          <p className="mt-2 text-gray-400">
            These actions are based on the security
            weaknesses identified in your assessment.
          </p>

          {failedQuestions.length === 0 ? (
            <div className="mt-6 rounded-xl border border-gray-700 p-6">
              <h3 className="text-xl font-semibold">
                No failed controls identified
              </h3>

              <p className="mt-2 text-gray-400">
                You answered Yes to every security control
                in this assessment.
              </p>
            </div>
          ) : (
            <div className="mt-6 space-y-5">
              {failedQuestions.map((q, index) => {
                const recommendation =
                  getRecommendation(q);

                return (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-gray-700 p-6"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-sm font-semibold text-gray-500">
                          #{index + 1}
                        </span>

                        <span className="rounded-full border border-gray-700 px-3 py-1 text-xs font-semibold uppercase">
                          {q.risk_level} priority
                        </span>

                        <span className="text-sm text-gray-500">
                          {q.category}
                        </span>
                      </div>

                      <span className="text-sm text-gray-500">
                        Weight: {q.weight}
                      </span>
                    </div>

                    <div className="mt-5">
                      <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                        Identified Issue
                      </p>

                      <p className="mt-2 text-lg font-medium">
                        {q.question}
                      </p>
                    </div>

                    <div className="mt-6 border-t border-gray-800 pt-6">
                      <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                        Recommended Action
                      </p>

                      <h3 className="mt-2 text-xl font-bold">
                        {recommendation.title}
                      </h3>

                      <p className="mt-3 max-w-3xl leading-7 text-gray-400">
                        {recommendation.description}
                      </p>

                      <p className="mt-4 text-sm text-gray-500">
                        This has been added to your Security Action Plan.
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div className="mt-10 flex flex-wrap gap-4 border-t border-gray-800 pt-8">
          <Link
            href="/dashboard"
            className="rounded-lg bg-white px-6 py-3 font-semibold text-black"
          >
            Go to Dashboard →
          </Link>

          <button
            onClick={() => {
              setAnswers({});
              setCurrentQuestion(0);
              setShowResults(false);
              setSaveMessage("");
            }}
            className="rounded-lg border border-gray-700 px-6 py-3 font-semibold"
          >
            Start New Assessment
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-8">
        <div className="mb-2 flex justify-between text-sm">
          <span>
            Question {currentQuestion + 1} of{" "}
            {questions.length}
          </span>

          <span>{Math.round(progress)}%</span>
        </div>

        <div className="h-2 w-full rounded-full bg-gray-800">
          <div
            className="h-2 rounded-full bg-white transition-all"
            style={{
              width: `${progress}%`,
            }}
          />
        </div>
      </div>

      <div className="rounded-2xl border border-gray-700 p-8">
        <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-400">
          {question.category}
        </p>

        <h2 className="text-2xl font-semibold">
          {question.question}
        </h2>

        <div className="mt-8 grid gap-3">
          {["Yes", "No", "Not Sure"].map(
            (answer) => (
              <button
                key={answer}
                onClick={() =>
                  selectAnswer(answer)
                }
                className={`rounded-xl border p-4 text-left transition ${
                  answers[question.id] === answer
                    ? "border-white bg-white text-black"
                    : "border-gray-700 hover:border-gray-400"
                }`}
              >
                {answer}
              </button>
            )
          )}
        </div>
      </div>

      {saveMessage && (
        <p className="mt-4 rounded-lg border border-red-500/40 p-3 text-sm text-red-400">
          {saveMessage}
        </p>
      )}

      <div className="mt-6 flex justify-between">
        <button
          onClick={() =>
            setCurrentQuestion((current) =>
              Math.max(current - 1, 0)
            )
          }
          disabled={
            currentQuestion === 0 || saving
          }
          className="rounded-lg border border-gray-700 px-5 py-3 disabled:opacity-30"
        >
          ← Previous
        </button>

        {currentQuestion ===
        questions.length - 1 ? (
          <button
            onClick={saveAssessment}
            disabled={
              !answers[question.id] || saving
            }
            className="rounded-lg bg-white px-5 py-3 font-semibold text-black disabled:opacity-30"
          >
            {saving
              ? "Saving..."
              : "View My Results →"}
          </button>
        ) : (
          <button
            onClick={() =>
              setCurrentQuestion((current) =>
                Math.min(
                  current + 1,
                  questions.length - 1
                )
              )
            }
            disabled={
              !answers[question.id] || saving
            }
            className="rounded-lg bg-white px-5 py-3 font-semibold text-black disabled:opacity-30"
          >
            Next →
          </button>
        )}
      </div>
    </div>
  );
}