import "server-only";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { applications, cycles, prospects } from "@/db/schema";
import { cleanEmail, cleanInstagram, cleanWebsite, prospectDedupeKey } from "@/lib/prospects";
import type { Person } from "@/lib/survey";

/** Marks a prospect note as coming from the survey (also used to filter Scouting). */
export const RECOMMENDED_MARK = "(artist survey)";

/**
 * Add the artists a participant recommended to Scouting as "recommended"
 * prospects for the active cycle. A recommendation that matches an existing
 * prospect (same website, or same name) isn't duplicated: the recommender is
 * noted on it and any missing website/email is filled in.
 */
export async function addSurveyRecommendations(applicationId: number, people: Person[]) {
  if (!people.length) return;
  const cycle = await db.query.cycles.findFirst({ where: eq(cycles.isActive, true), columns: { id: true } });
  if (!cycle) return;
  const app = await db.query.applications.findFirst({
    where: eq(applications.id, applicationId),
    columns: { name: true },
  });
  const by = `Recommended by ${app?.name ?? "an artist"} ${RECOMMENDED_MARK}`;

  for (const p of people) {
    const raw = (p.website ?? "").trim();
    const isInstagram = /instagram\.com|^@/i.test(raw);
    const instagram = isInstagram ? cleanInstagram(raw) : null;
    const website = isInstagram ? null : cleanWebsite(raw);
    const email = cleanEmail(p.email);
    await db
      .insert(prospects)
      .values({
        cycleId: cycle.id,
        source: "recommended",
        name: p.name,
        website,
        instagram,
        email,
        notes: by,
        foundVia: by.replace(` ${RECOMMENDED_MARK}`, ""),
        dedupeKey: prospectDedupeKey(p.name, website),
        raw: { survey: { applicationId, ...p } },
      })
      .onConflictDoUpdate({
        target: [prospects.cycleId, prospects.dedupeKey],
        set: {
          website: sql`coalesce(${prospects.website}, excluded.website)`,
          instagram: sql`coalesce(${prospects.instagram}, excluded.instagram)`,
          email: sql`coalesce(${prospects.email}, excluded.email)`,
          // Note each recommender once, even if the artist re-submits.
          notes: sql`case when position(${by} in coalesce(${prospects.notes}, '')) > 0 then ${prospects.notes}
            else concat_ws(E'\n', ${prospects.notes}, ${by}::text) end`,
          updatedAt: new Date(),
        },
      });
  }
}
