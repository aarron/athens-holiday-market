import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { applications, cycles, surveyResponses } from "@/db/schema";
import { SURVEY_KEY, type Answers } from "@/lib/survey";

/** One artist's answers, for their application page. */
export async function getSurveyResponse(applicationId: number) {
  return db.query.surveyResponses.findFirst({
    where: and(eq(surveyResponses.surveyKey, SURVEY_KEY), eq(surveyResponses.applicationId, applicationId)),
    columns: { answers: true, createdAt: true, updatedAt: true },
  });
}

/** Everyone's answers plus who hasn't answered yet (this year's accepted artists). */
export async function getSurveyResults() {
  const cycle = await db.query.cycles.findFirst({ where: eq(cycles.isActive, true), columns: { id: true } });
  const accepted = cycle
    ? await db
        .select({ id: applications.id, name: applications.name, businessName: applications.businessName })
        .from(applications)
        .where(and(eq(applications.cycleId, cycle.id), eq(applications.status, "accepted")))
        .orderBy(asc(applications.name))
    : [];
  const rows = await db
    .select({
      applicationId: surveyResponses.applicationId,
      answers: surveyResponses.answers,
      updatedAt: surveyResponses.updatedAt,
      name: applications.name,
    })
    .from(surveyResponses)
    .innerJoin(applications, eq(applications.id, surveyResponses.applicationId))
    .where(eq(surveyResponses.surveyKey, SURVEY_KEY))
    .orderBy(asc(applications.name));

  const answered = new Set(rows.map((r) => r.applicationId));
  return {
    responses: rows.map((r) => ({ ...r, answers: r.answers as Answers })),
    pending: accepted.filter((a) => !answered.has(a.id)),
    invited: accepted.length,
  };
}
