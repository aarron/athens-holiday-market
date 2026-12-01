import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { adminEvents, settings } from "@/db/schema";
import { artistLogisticsFlagKey } from "@/lib/artist-logistics";

/**
 * When this artist got the setup-details email, or null if they haven't:
 * either sent to them alone from their application page, or included in the
 * scheduled send to everyone (if they'd been notified of acceptance by then).
 */
export async function setupEmailSentAt(app: {
  id: number;
  status: string;
  decisionSentAt: Date | null;
}): Promise<Date | null> {
  if (app.status !== "accepted") return null;
  const [own] = await db
    .select({ at: adminEvents.createdAt })
    .from(adminEvents)
    .where(
      and(
        eq(adminEvents.action, "logistics.setup.send"),
        eq(adminEvents.targetType, "application"),
        eq(adminEvents.targetId, app.id),
      ),
    )
    .orderBy(desc(adminEvents.createdAt))
    .limit(1);
  if (own) return own.at;

  const bulk = await db.query.settings.findFirst({
    where: eq(settings.key, artistLogisticsFlagKey("setup")),
  });
  if (bulk && app.decisionSentAt && app.decisionSentAt <= bulk.updatedAt) return bulk.updatedAt;
  return null;
}
