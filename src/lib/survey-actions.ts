"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { surveyResponses } from "@/db/schema";
import { cleanAnswers, SURVEY_KEY, type Person } from "@/lib/survey";
import { addSurveyRecommendations } from "@/lib/survey-recommendations";
import { verifySurveyToken } from "@/lib/survey-token";

/** Save (or update) one artist's survey answers. The token is the only auth. */
export async function submitSurvey(token: string, raw: unknown) {
  const cleaned = cleanAnswers(raw);
  if ("missing" in cleaned) return { error: `Please answer: ${cleaned.missing}` };
  // The preview link checks answers the same way but never saves.
  if (token === "preview") return { ok: true as const };
  const applicationId = verifySurveyToken(token);
  if (!applicationId) return { error: "This survey link isn't valid. Please use the link from your email." };

  const now = new Date();
  await db
    .insert(surveyResponses)
    .values({ surveyKey: SURVEY_KEY, applicationId, answers: cleaned.answers })
    .onConflictDoUpdate({
      target: [surveyResponses.surveyKey, surveyResponses.applicationId],
      set: { answers: cleaned.answers, updatedAt: now },
    });
  // Recommended artists go to Scouting. A failure here mustn't lose the answers.
  try {
    await addSurveyRecommendations(applicationId, (cleaned.answers.recommend as Person[] | undefined) ?? []);
  } catch (e) {
    console.error("survey: couldn't add recommendations to Scouting", e);
  }
  revalidatePath("/admin/survey");
  revalidatePath("/admin/prospects");
  return { ok: true as const };
}
