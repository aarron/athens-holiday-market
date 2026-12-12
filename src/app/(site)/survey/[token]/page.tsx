import type { Metadata } from "next";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { applications, surveyResponses } from "@/db/schema";
import { Flower } from "@/components/brand";
import { SurveyForm } from "@/components/survey-form";
import { SURVEY_KEY, SURVEY_TITLE, type Answers } from "@/lib/survey";
import { verifySurveyToken } from "@/lib/survey-token";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Artist survey", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function SurveyPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const preview = token === "preview";
  const applicationId = preview ? null : verifySurveyToken(token);

  const app = applicationId
    ? await db.query.applications.findFirst({
        where: eq(applications.id, applicationId),
        columns: { id: true, name: true },
      })
    : null;

  if (!preview && !app) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-5 py-24 text-center">
        <Flower size={56} color="var(--color-fuchsia)" />
        <h1 className="mt-8 text-3xl font-extrabold">This link isn&apos;t working</h1>
        <p className="mt-4 text-lg text-ink-soft">
          Please open the survey from the link in your email. If it still doesn&apos;t work, reply to that email and
          we&apos;ll sort it out.
        </p>
      </div>
    );
  }

  const existing = app
    ? await db.query.surveyResponses.findFirst({
        where: and(eq(surveyResponses.surveyKey, SURVEY_KEY), eq(surveyResponses.applicationId, app.id)),
        columns: { answers: true },
      })
    : null;
  const firstName = (app?.name ?? "Friend").trim().split(/\s+/)[0];

  return (
    <div className="mx-auto max-w-2xl px-5 py-14 sm:py-20">
      <Flower size={44} color="var(--color-fuchsia)" />
      <h1 className="mt-6 text-4xl font-extrabold sm:text-5xl">{SURVEY_TITLE}</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink-soft">
        Thanks for being part of the {site.event.year} {site.name}, {firstName}. Tell us what worked and what
        didn&apos;t, so next year is better for you and your customers. It takes about 5 minutes. Questions with a{" "}
        <span className="text-poppy-deep">*</span> are required; skip anything else.
      </p>
      {existing && (
        <p className="mt-4 rounded-lg bg-fern-soft px-4 py-3 text-sm font-semibold text-fern-deeper">
          You&apos;ve already answered. Your answers are filled in below if you&apos;d like to change anything.
        </p>
      )}
      {preview && (
        <p className="mt-4 rounded-lg bg-cream px-4 py-3 text-sm font-semibold text-ink-soft">
          Preview: answers here aren&apos;t saved.
        </p>
      )}
      <div className="mt-10">
        <SurveyForm
          token={token}
          firstName={firstName}
          initial={(existing?.answers as Answers | undefined) ?? null}
          preview={preview}
        />
      </div>
    </div>
  );
}
