"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { applications } from "@/db/schema";
import { requireArtistAccess } from "@/lib/admin-auth";
import { logAdminEvent } from "@/lib/audit";
import { normalizePhone } from "@/lib/phone";

/**
 * An artist turns event-day texts on or off from their hub. Opting in needs a
 * usable US number and their own tick of the consent box; each change is
 * written to the Activity log (who, when, which number) as the consent record.
 */
export async function setArtistTextUpdates(input: { consent: boolean; phone?: string }) {
  const { user, applicationId } = await requireArtistAccess();

  if (!input.consent) {
    await db.update(applications).set({ smsConsent: false }).where(eq(applications.id, applicationId));
    await logAdminEvent({
      action: "artist.sms_optout",
      targetType: "application",
      targetId: applicationId,
      summary: "Turned off event-day texts from the artist hub",
      actorEmail: user.email,
    });
    revalidatePath("/artist");
    return { ok: true as const, consent: false };
  }

  const phone = normalizePhone(input.phone);
  if (!phone) return { error: "Please enter a 10-digit US mobile number." };

  await db
    .update(applications)
    .set({ smsConsent: true, phone })
    .where(eq(applications.id, applicationId));
  await logAdminEvent({
    action: "artist.sms_optin",
    targetType: "application",
    targetId: applicationId,
    summary: `Opted in to event-day texts from the artist hub (${phone.slice(0, -4).replace(/\d/g, "•")}${phone.slice(-4)})`,
    actorEmail: user.email,
  });
  revalidatePath("/artist");
  return { ok: true as const, consent: true, phone };
}
