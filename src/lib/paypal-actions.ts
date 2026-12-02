"use server";

import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { applications, cycles } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { logAdminEvent } from "@/lib/audit";
import { invoiceApplication, remindApplication } from "@/lib/booth-fee";
import { cancelInvoice, paypalConfigured } from "@/lib/paypal";

/** Manually create + send a booth-fee invoice for one application (admin only). */
export async function sendBoothFeeInvoice(applicationId: number) {
  await requireAdmin();
  if (!paypalConfigured()) return { error: "PayPal isn't configured yet." };

  const app = await db
    .select({
      id: applications.id,
      name: applications.name,
      email: applications.email,
      status: applications.status,
      category: applications.mediumCategory,
      paypalInvoiceId: applications.paypalInvoiceId,
      year: cycles.year,
    })
    .from(applications)
    .innerJoin(cycles, eq(applications.cycleId, cycles.id))
    .where(eq(applications.id, applicationId))
    .then((r) => r[0]);

  if (!app) return { error: "Not found." };
  if (app.status !== "accepted") return { error: "Only accepted artists are invoiced." };
  if (app.category === "Non-profit") return { error: "Non-profits don't pay a booth fee." };

  const res = await invoiceApplication(app, app.year);
  if (!res.ok) return { error: res.error };
  revalidatePath(`/admin/applications/${applicationId}`);
  return res.already ? { ok: true, already: true } : { ok: true };
}

/**
 * Cancel the artist's unpaid invoice and send a new one to the email now on
 * file — for when they ask us to use a different address (admin only).
 */
export async function reissueBoothFeeInvoice(applicationId: number) {
  await requireAdmin();
  if (!paypalConfigured()) return { error: "PayPal isn't configured yet." };
  const app = await db
    .select({
      id: applications.id,
      name: applications.name,
      email: applications.email,
      status: applications.status,
      paid: applications.boothFeePaid,
      paypalInvoiceId: applications.paypalInvoiceId,
      year: cycles.year,
    })
    .from(applications)
    .innerJoin(cycles, eq(applications.cycleId, cycles.id))
    .where(eq(applications.id, applicationId))
    .then((r) => r[0]);
  if (!app) return { error: "Not found." };
  if (app.status !== "accepted") return { error: "Only accepted artists are invoiced." };
  if (app.paid) return { error: "The booth fee is already paid." };

  if (app.paypalInvoiceId) {
    const c = await cancelInvoice(app.paypalInvoiceId);
    if (!c.ok) return { error: c.error };
    await db
      .update(applications)
      .set({ paypalInvoiceId: null, paypalInvoiceUrl: null, boothFeeInvoicedAt: null, updatedAt: sql`now()` })
      .where(eq(applications.id, applicationId));
  }
  const res = await invoiceApplication({ ...app, paypalInvoiceId: null }, app.year);
  if (!res.ok) return { error: res.error };
  await logAdminEvent({
    action: "invoice.reissue",
    targetType: "application",
    targetId: applicationId,
    summary: `Cancelled ${app.paypalInvoiceId ?? "no"} invoice and reissued to ${app.email}`,
  });
  revalidatePath(`/admin/applications/${applicationId}`);
  return { ok: true };
}

/** Send a booth-fee reminder email now (admin only). */
export async function sendBoothFeeReminderNow(applicationId: number) {
  await requireAdmin();
  const res = await remindApplication(applicationId);
  if ("error" in res) return { error: res.error };
  revalidatePath(`/admin/applications/${applicationId}`);
  return { ok: true };
}
