"use server";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { applications, applicationPhotos, artists, cycles, users } from "@/db/schema";
import { requireAdmin, requireStaff, getSessionUser } from "@/lib/admin-auth";
import { isStaff } from "@/lib/roles";
import { acceptedApplicationIdForEmail, createMagicToken, ensureArtistForApplication } from "@/lib/magic";
import { promoteArtistSubmission } from "@/lib/artist-publish";
import { sendArtistInvite, sendArtistReviewAlert } from "@/lib/emails";
import { logAdminEvent } from "@/lib/audit";
import { publicEnv } from "@/lib/env";
import { categorizeMedium } from "@/lib/mediums";
import { cleanName } from "@/lib/clean";
import { normalizePhone, validateWebsite, validateSocial } from "@/lib/validate";
import { site } from "@/lib/site";
import { NONPROFIT_CATEGORY } from "@/lib/nonprofit";

async function activeCycle() {
  return db.query.cycles.findFirst({ where: eq(cycles.isActive, true) });
}

/**
 * Find (this cycle) or create a direct-add accepted application for an email.
 * `medium`/`description` are required columns, so the stub seeds them empty —
 * the invitee fills them in via the completion form.
 */
async function ensureDirectApplication(cycleId: number, name: string, emailLower: string, nonprofit = false) {
  const existing = await db.query.applications.findFirst({
    where: and(eq(applications.cycleId, cycleId), eq(sql`lower(${applications.email})`, emailLower)),
  });
  if (existing) return { app: existing, created: false as const };
  const [app] = await db
    .insert(applications)
    .values({
      cycleId,
      name,
      email: emailLower,
      status: "accepted",
      directAdd: true,
      // A non-profit is marked by its category (lib/nonprofit.ts): no booth fee.
      medium: nonprofit ? NONPROFIT_CATEGORY : "",
      mediumCategory: nonprofit ? NONPROFIT_CATEGORY : null,
      description: "",
    })
    .returning();
  return { app, created: true as const };
}

const addSchema = z.object({
  name: z.string().trim().min(1, "Add a name.").max(200),
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  nonprofit: z.boolean().optional().default(false),
});

/**
 * Admin: add an artist who never applied (e.g. a last-minute dropout
 * replacement) and email them a magic link to complete their profile.
 */
export async function addDirectArtist(input: z.input<typeof addSchema>) {
  await requireAdmin();
  const parsed = addSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." };

  const cycle = await activeCycle();
  if (!cycle) return { error: "No active market cycle." };

  const { name, email, nonprofit } = parsed.data;
  const { app, created } = await ensureDirectApplication(cycle.id, name, email, nonprofit);
  // Don't hijack a real juried applicant's row.
  if (!created && !app.directAdd) {
    return { error: "That email already has an application this year — open it from the list instead." };
  }

  if (nonprofit) {
    // No invite now — they get the non-profit acceptance email (with the
    // link to build their page) from Email & Text, alongside any others.
    await logAdminEvent({
      action: "artist.invite",
      targetType: "application",
      targetId: app.id,
      summary: `Added non-profit booth ${name} <${email}> (no booth fee)`,
    });
    revalidatePath("/admin/artists");
    revalidatePath("/admin/broadcasts");
    return { ok: true, applicationId: app.id, resent: !created, nonprofit: true };
  }
  const raw = await createMagicToken(email);
  await sendArtistInvite(email, name, `${publicEnv.siteUrl}/auth/verify?token=${raw}&next=/artist/finish`);
  await logAdminEvent({
    action: "artist.invite",
    targetType: "application",
    targetId: app.id,
    summary: `${created ? "Added" : "Re-invited"} artist ${name} <${email}>`,
  });
  revalidatePath("/admin/artists");
  return { ok: true, applicationId: app.id, resent: !created };
}

/**
 * Staff self-serve: "I'm exhibiting this year." Creates the current judge/admin
 * a direct-add application (no email needed — they're already signed in) and
 * the caller redirects them to the completion form.
 */
export async function startExhibiting() {
  const user = await requireStaff();
  const cycle = await activeCycle();
  if (!cycle) return { error: "No active market cycle." };
  const name = user.name || user.email.split("@")[0];
  await ensureDirectApplication(cycle.id, name, user.email.toLowerCase());
  revalidatePath("/artist/finish");
  return { ok: true };
}

const min = site.applications.minPhotos;
const max = site.applications.maxPhotos;

const completeSchema = z.object({
  // Same normalization as /api/apply (see src/lib/validate.ts).
  name: z.string().trim().min(1).max(200).transform(cleanName),
  phone: z.string().trim().max(40).transform((v, ctx) => {
    const p = normalizePhone(v);
    if (!p) { ctx.addIssue({ code: "custom", message: "Enter a 10-digit US mobile number." }); return z.NEVER; }
    return p;
  }),
  website: z.string().trim().max(300).optional().default("").transform((v, ctx) => {
    const r = validateWebsite(v);
    if (!r.ok) { ctx.addIssue({ code: "custom", message: r.error }); return z.NEVER; }
    return r.value;
  }),
  socials: z.record(z.string(), z.string().max(300)).optional().default({}).transform((soc, ctx) => {
    const out: Record<string, string> = {};
    for (const k of ["instagram", "facebook", "tiktok"] as const) {
      const r = validateSocial(k, soc[k]);
      if (!r.ok) { ctx.addIssue({ code: "custom", path: [k], message: r.error }); return z.NEVER; }
      if (r.value) out[k] = r.value;
    }
    return out;
  }),
  medium: z.string().trim().min(1).max(300),
  mediumCategory: z.string().trim().max(120).optional().default(""),
  description: z.string().trim().min(1).max(5000),
  bio: z.string().trim().max(5000).optional().default(""),
  shareBooth: z.boolean(),
  shareBoothWith: z.string().trim().max(200).optional().default(""),
  smsConsent: z.boolean().optional().default(false),
  conductAgreed: z.literal(true),
  photoUrls: z.array(z.string().url()).min(min).max(max),
});

/**
 * Completion submit for an invited/exhibiting artist. Auth is by email (any
 * role), so a judge who exhibits can use it too. Updates their application in
 * place (no public-window gate) and alerts admins to review + publish.
 */
export async function completeArtistProfile(input: z.input<typeof completeSchema>) {
  const user = await getSessionUser();
  if (!user) return { error: "Please sign in again." };
  const applicationId = await acceptedApplicationIdForEmail(user.email);
  if (!applicationId) return { error: "We couldn't find your invitation. Ask an organizer to re-send it." };

  const parsed = completeSchema.safeParse(input);
  if (!parsed.success) return { error: "Please check the form and try again." };
  const d = parsed.data;

  await db
    .update(applications)
    .set({
      name: d.name,
      phone: d.phone,
      smsConsent: d.smsConsent,
      conductAgreedAt: new Date(),
      website: d.website || null,
      socials: Object.fromEntries(Object.entries(d.socials).filter(([, v]) => v && v.trim())),
      medium: d.medium,
      mediumCategory: d.mediumCategory || categorizeMedium(`${d.mediumCategory} ${d.medium}`),
      description: d.description,
      bio: d.bio || null,
      shareBooth: d.shareBooth,
      shareBoothWith: d.shareBooth ? d.shareBoothWith || null : null,
      updatedAt: new Date(),
    })
    .where(eq(applications.id, applicationId));

  // Replace any prior photos with this submission's set.
  await db.delete(applicationPhotos).where(eq(applicationPhotos.applicationId, applicationId));
  await db
    .insert(applicationPhotos)
    .values(d.photoUrls.map((url, i) => ({ applicationId, url, position: i })));

  // Staff (admins and judges) build pages for themselves and are trusted to
  // publish without a second set of eyes — their submission is auto-approved.
  // Everyone else (invited artists) lands in the "Needs review" queue for an
  // admin to approve (review-first).
  const autoApprove = isStaff(user.role);

  // Seed the artist draft from the application and mark it submitted. For a
  // review-first artist this is where it stops (admin approves later); for
  // staff we immediately promote it live via the same path as an approval.
  const artist = await ensureArtistForApplication(applicationId);
  if (artist) {
    await db
      .update(artists)
      .set({
        pendingContent: {
          statement: d.description,
          bio: d.bio || "",
          website: d.website || "",
          socials: Object.fromEntries(Object.entries(d.socials).filter(([, v]) => v && v.trim())),
          logoUrl: null,
          photoUrls: d.photoUrls,
        },
        submittedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(artists.id, artist.id));

    if (autoApprove) await promoteArtistSubmission(artist.id);
  }

  // Only nudge admins to review when it isn't already live (mirrors the
  // artist-portal review alert). Auto-approved staff pages skip the alert.
  if (!autoApprove) {
    const admins = await db.select({ email: users.email }).from(users).where(eq(users.role, "admin"));
    await sendArtistReviewAlert(admins.map((a) => a.email), d.name);
  }

  revalidatePath("/admin/artists");
  revalidatePath(`/admin/applications/${applicationId}`);
  revalidatePath("/artist");
  return { ok: true, published: autoApprove };
}
