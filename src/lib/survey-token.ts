import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { publicEnv } from "@/lib/env";
import { SURVEY_KEY } from "@/lib/survey";

/**
 * Each artist's survey link carries a signed token (`<applicationId>.<sig>`),
 * so no login is needed and links can't be guessed or swapped for someone
 * else's. Signed with AUTH_SECRET, like sessions; fails closed in production.
 */
function secret(): string {
  const raw = process.env.AUTH_SECRET;
  if (!raw) {
    if (process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET is not set.");
    return "dev-insecure-secret-change-me-please";
  }
  return raw;
}

function sign(applicationId: number): string {
  return createHmac("sha256", secret())
    .update(`survey:${SURVEY_KEY}:${applicationId}`)
    .digest("base64url")
    .slice(0, 32);
}

export function surveyToken(applicationId: number): string {
  return `${applicationId}.${sign(applicationId)}`;
}

/** The application id a token belongs to, or null if it's not valid. */
export function verifySurveyToken(token: string): number | null {
  const m = /^(\d{1,9})\.([A-Za-z0-9_-]{32})$/.exec(token);
  if (!m) return null;
  const id = Number(m[1]);
  const want = Buffer.from(sign(id));
  const got = Buffer.from(m[2]);
  return want.length === got.length && timingSafeEqual(want, got) ? id : null;
}

export const surveyUrl = (applicationId: number) => `${publicEnv.siteUrl}/survey/${surveyToken(applicationId)}`;
/** Test sends and previews: opens the survey without saving anything. */
export const SURVEY_PREVIEW_URL = `${publicEnv.siteUrl}/survey/preview`;
