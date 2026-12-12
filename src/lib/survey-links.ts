import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { applications, cycles } from "@/db/schema";
import { SURVEY_PREVIEW_URL, surveyUrl } from "@/lib/survey-token";

/** True when a message body uses the survey link field. */
export const usesSurveyLink = (body: string) => /\{\{\s*survey_link\s*\}\}/i.test(body);

/**
 * The survey link for whoever owns this email this year (their accepted
 * application), or the no-save preview link for anyone else (e.g. test sends).
 */
export async function surveyLinkForEmail(email: string | null | undefined): Promise<string> {
  if (!email) return SURVEY_PREVIEW_URL;
  const cycle = await db.query.cycles.findFirst({ where: eq(cycles.isActive, true), columns: { id: true } });
  if (!cycle) return SURVEY_PREVIEW_URL;
  const app = await db.query.applications.findFirst({
    where: and(
      eq(applications.cycleId, cycle.id),
      eq(applications.status, "accepted"),
      eq(sql`lower(${applications.email})`, email.toLowerCase()),
    ),
    columns: { id: true },
  });
  return app ? surveyUrl(app.id) : SURVEY_PREVIEW_URL;
}
