"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { applications, votes, comments, artists, artistPhotos, cycles, subscribers } from "@/db/schema";
import { ensureDbUser, requireAdmin } from "@/lib/admin-auth";
import { cleanUrl, sanitizeSocials } from "@/lib/clean";
import { logAdminEvent } from "@/lib/audit";
import { emailSent, sendDecisionEmail, sendArtistPageLive, sendArtistLogistics, sendArtistChangesRequested } from "@/lib/emails";
import { promoteArtistSubmission } from "@/lib/artist-publish";
import { socialPhotoUrl } from "@/lib/social-photos";

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

type VoteValue = "yes" | "maybe" | "no";
type Status = "submitted" | "under_review" | "accepted" | "waitlisted" | "rejected" | "canceled";

/** Cast or change the current user's vote on an application. */
export async function castVote(applicationId: number, value: VoteValue) {
  const user = await ensureDbUser();
  await db
    .insert(votes)
    .values({ applicationId, userId: user.id, value })
    .onConflictDoUpdate({
      target: [votes.applicationId, votes.userId],
      set: { value, updatedAt: sql`now()` },
    });
  revalidatePath(`/admin/applications/${applicationId}`);
  revalidatePath("/admin");
  return { ok: true as const };
}

/** Post a note/comment on an application (any jury member or admin). */
export async function addComment(applicationId: number, body: string) {
  const trimmed = body.trim();
  if (!trimmed) return;
  const user = await ensureDbUser();
  await db.insert(comments).values({ applicationId, userId: user.id, body: trimmed.slice(0, 4000) });
  revalidatePath(`/admin/applications/${applicationId}`);
}

/** Set an application's decision status (admin only). Returns `{ ok }` so the
 *  UI can reconcile its optimistic state if the write fails. */
export async function setStatus(applicationId: number, status: Status) {
  await requireAdmin();
  const prev = await db.query.applications.findFirst({
    where: eq(applications.id, applicationId),
    columns: { status: true, name: true },
  });
  await db
    .update(applications)
    .set({ status, updatedAt: sql`now()` })
    .where(eq(applications.id, applicationId));
  revalidatePath(`/admin/applications/${applicationId}`);
  revalidatePath("/admin");
  await logAdminEvent({
    action: "status.change",
    targetType: "application",
    targetId: applicationId,
    summary: `${prev?.name ?? `Application #${applicationId}`}: ${prev?.status ?? "?"} → ${status}`,
  });
  if (status === "canceled") await takeDownCanceledArtistPage(applicationId);
  return { ok: true as const };
}

/**
 * A canceled artist isn't coming, so their public page comes down too (kept,
 * just unpublished, so it can go back up). An artist's page can still be
 * linked to an earlier year's application, so match any of their
 * applications by email.
 */
async function takeDownCanceledArtistPage(applicationId: number) {
  const app = await db.query.applications.findFirst({
    where: eq(applications.id, applicationId),
    columns: { email: true },
  });
  if (!app?.email) return;
  const theirApps = await db
    .select({ id: applications.id })
    .from(applications)
    .where(eq(sql`lower(${applications.email})`, app.email.toLowerCase()));
  if (!theirApps.length) return;
  const pages = await db
    .select({ id: artists.id })
    .from(artists)
    .where(and(eq(artists.published, true), inArray(artists.applicationId, theirApps.map((a) => a.id))));
  for (const p of pages) await unpublishArtistById(p.id);
}

/** Toggle whether the booth fee has been paid (admin only). */
export async function setBoothFee(applicationId: number, paid: boolean) {
  await requireAdmin();
  await db
    .update(applications)
    .set({ boothFeePaid: paid, boothFeePaidAt: paid ? sql`now()` : null, updatedAt: sql`now()` })
    .where(eq(applications.id, applicationId));
  revalidatePath(`/admin/applications/${applicationId}`);
  revalidatePath("/admin");
  return { ok: true as const };
}

/** Email the applicant their decision based on current status (admin only). */
export async function sendDecision(applicationId: number) {
  await requireAdmin();
  const app = await db.query.applications.findFirst({ where: eq(applications.id, applicationId) });
  if (!app) return { error: "Not found" };
  if (!["accepted", "waitlisted", "rejected"].includes(app.status)) {
    return { error: "Set a decision (accept / waitlist / reject) before emailing." };
  }
  const res = await sendDecisionEmail(app.email, app.name, app.status as "accepted" | "waitlisted" | "rejected", {
    fresh: app.directAdd,
  });
  if (!emailSent(res)) return { error: "The email didn't send — try again." };
  // Stamp it like the batch send does, so the button shows it went out and the
  // share-kit email's 7-day timer starts.
  await db
    .update(applications)
    .set({ decisionSentAt: sql`now()`, updatedAt: sql`now()` })
    .where(eq(applications.id, applicationId));
  await logAdminEvent({
    action: "decision.send",
    targetType: "application",
    targetId: applicationId,
    summary: `Emailed ${app.status} decision to ${app.name}`,
  });
  revalidatePath(`/admin/applications/${applicationId}`);
  return { sent: true as const };
}

/** Create (or re-publish) a public artist profile from an accepted application. */
export async function publishArtist(applicationId: number) {
  await requireAdmin();
  const app = await db.query.applications.findFirst({
    where: eq(applications.id, applicationId),
    with: { photos: { orderBy: (p, { asc }) => [asc(p.position)] } },
  });
  if (!app) return { error: "Not found" };

  const existing = await db.query.artists.findFirst({ where: eq(artists.applicationId, applicationId) });
  if (existing) {
    await db.update(artists).set({ published: true }).where(eq(artists.id, existing.id));
    revalidatePath(`/admin/applications/${applicationId}`);
    revalidatePath("/artists");
    await logAdminEvent({ action: "artist.publish", targetType: "artist", targetId: applicationId, summary: `Published artist page: ${app.name}` });
    return { ok: true, slug: existing.slug };
  }

  // One page per artist across years: if this person (matched by email) already
  // has a page from a prior application, refresh THAT page with this year's
  // content instead of minting a duplicate slug (emily-nuckols-2).
  const email = (app.email || "").toLowerCase().trim();
  if (email && !email.endsWith("@no-email.invalid")) {
    const priorApps = await db
      .select({ id: applications.id })
      .from(applications)
      .where(eq(sql`lower(${applications.email})`, email));
    const priorIds = priorApps.map((a) => a.id).filter((id) => id !== applicationId);
    const samePerson = priorIds.length
      ? await db.query.artists.findFirst({ where: inArray(artists.applicationId, priorIds) })
      : null;
    if (samePerson) {
      await db
        .update(artists)
        .set({
          applicationId,
          name: app.name,
          statement: app.description,
          bio: app.bio ?? null,
          medium: app.medium,
          website: cleanUrl(app.website),
          socials: sanitizeSocials(app.socials as Record<string, string>),
          published: true,
          updatedAt: new Date(),
        })
        .where(eq(artists.id, samePerson.id));
      // Replace photos atomically (neon-http has no interactive tx, so batch
      // the delete + insert) — never leave the page with zero photos mid-swap.
      if (app.photos.length) {
        await db.batch([
          db.delete(artistPhotos).where(eq(artistPhotos.artistId, samePerson.id)),
          db.insert(artistPhotos).values(
            app.photos.slice(0, 6).map((p, idx) => ({ artistId: samePerson.id, url: p.url, position: idx })),
          ),
        ]);
      } else {
        await db.delete(artistPhotos).where(eq(artistPhotos.artistId, samePerson.id));
      }
      revalidatePath(`/admin/applications/${applicationId}`);
      revalidatePath("/artists");
      revalidatePath(`/artists/${samePerson.slug}`);
      await logAdminEvent({ action: "artist.publish", targetType: "artist", targetId: applicationId, summary: `Published artist page (refreshed prior year): ${app.name}` });
      return { ok: true, slug: samePerson.slug, updatedExisting: true };
    }
  }

  const base = slugify(app.name) || `artist-${applicationId}`;
  let slug = base;
  let i = 1;
  while (await db.query.artists.findFirst({ where: eq(artists.slug, slug) })) slug = `${base}-${++i}`;

  const artistValues = {
    applicationId,
    name: app.name,
    statement: app.description,
    bio: app.bio ?? null,
    medium: app.medium,
    website: cleanUrl(app.website),
    socials: sanitizeSocials(app.socials as Record<string, string>),
    published: true,
  };
  let created;
  try {
    [created] = await db.insert(artists).values({ ...artistValues, slug }).returning({ id: artists.id });
  } catch {
    // Lost the slug race to a concurrent publish (check-then-insert). Rely on the
    // unique constraint and retry once with a guaranteed-unique slug.
    [created] = await db
      .insert(artists)
      .values({ ...artistValues, slug: `${base}-${applicationId}` })
      .returning({ id: artists.id });
  }

  if (app.photos.length) {
    await db.insert(artistPhotos).values(
      app.photos.slice(0, 6).map((p, idx) => ({ artistId: created.id, url: p.url, position: idx })),
    );
  }
  revalidatePath(`/admin/applications/${applicationId}`);
  revalidatePath("/artists");
  await sendArtistPageLive(app.email, app.name, slug);
  await logAdminEvent({ action: "artist.publish", targetType: "artist", targetId: applicationId, summary: `Published artist page: ${app.name}` });
  return { ok: true, slug };
}

/**
 * Email one accepted artist the setup-details email (the Nov 15 one), for
 * artists added after it went out. Same approved copy as the scheduled send.
 */
export async function sendSetupEmail(applicationId: number) {
  await requireAdmin();
  const app = await db.query.applications.findFirst({ where: eq(applications.id, applicationId) });
  if (!app || app.status !== "accepted") return { error: "Only accepted artists get the setup email." };
  const res = await sendArtistLogistics(app.email, app.name);
  if (!emailSent(res)) return { error: "The email didn't send — try again." };
  await logAdminEvent({
    action: "logistics.setup.send",
    targetType: "application",
    targetId: applicationId,
    summary: `Emailed setup details to ${app.name}`,
  });
  revalidatePath(`/admin/applications/${applicationId}`);
  return { sent: true as const };
}

/**
 * Change the email on an application — the artist page login, every artist
 * email and the booth-fee invoice go to it. Their mailing-list row moves too,
 * unless the new address is already on the list.
 */
export async function changeApplicationEmail(applicationId: number, newEmail: string) {
  await requireAdmin();
  const email = newEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "That doesn't look like an email address." };
  const app = await db.query.applications.findFirst({ where: eq(applications.id, applicationId) });
  if (!app) return { error: "Not found" };
  const old = app.email.toLowerCase();
  if (old === email) return { error: "That's already the email on file." };

  await db.update(applications).set({ email, updatedAt: sql`now()` }).where(eq(applications.id, applicationId));
  const taken = await db.query.subscribers.findFirst({ where: eq(subscribers.email, email) });
  if (!taken) await db.update(subscribers).set({ email }).where(eq(subscribers.email, old));

  await logAdminEvent({
    action: "application.email.change",
    targetType: "application",
    targetId: applicationId,
    summary: `Changed ${app.name}'s email from ${old} to ${email}`,
  });
  revalidatePath(`/admin/applications/${applicationId}`);
  return { ok: true as const };
}

/** Email event-day logistics to every accepted artist in the active cycle. */
export async function emailAcceptedArtistsLogistics() {
  await requireAdmin();
  const cycle = await db.query.cycles.findFirst({ where: eq(cycles.isActive, true) });
  if (!cycle) return { error: "No active cycle." };
  const accepted = await db
    .select({ email: applications.email, name: applications.name })
    .from(applications)
    .where(and(eq(applications.cycleId, cycle.id), eq(applications.status, "accepted")));

  let sent = 0;
  for (const a of accepted) {
    const res = await sendArtistLogistics(a.email, a.name);
    if (emailSent(res)) sent++;
  }
  return { ok: true, total: accepted.length, sent };
}

/** Rebuild the spotlight zip for the active cycle and email the posting team its
 *  download link. */
export async function emailPostingTeam() {
  await requireAdmin();
  const { emailPostingTeamNow } = await import("@/lib/social-kit-notify");
  const res = await emailPostingTeamNow();
  if ("error" in res) return { error: res.error };
  return { ok: true, count: res.count };
}

/** Rebuild the spotlight zip for the active cycle without emailing anyone. */
export async function rebuildSpotlightKit() {
  await requireAdmin();
  const { rebuildActiveSpotlightZip } = await import("@/lib/social-kit-notify");
  return rebuildActiveSpotlightZip();
}

/** Hide an artist from the public directory (keeps the record). */
export async function unpublishArtist(applicationId: number) {
  await requireAdmin();
  // Return the slug so we can purge the artist's own page from the ISR/static
  // cache immediately — otherwise `revalidate = 300` on /artists/[slug] could
  // keep serving a taken-down page for up to 5 minutes.
  const [row] = await db
    .update(artists)
    .set({ published: false })
    .where(eq(artists.applicationId, applicationId))
    .returning({ slug: artists.slug });
  revalidatePath(`/admin/applications/${applicationId}`);
  revalidatePath("/artists");
  if (row?.slug) revalidatePath(`/artists/${row.slug}`);
  await logAdminEvent({
    action: "artist.unpublish",
    targetType: "artist",
    targetId: applicationId,
    summary: `Took down artist page${row?.slug ? ` /artists/${row.slug}` : ""}`,
  });
  return { ok: true };
}

/**
 * Hide an artist from the public directory by artist id (keeps the record).
 * The list view keys on the artist row directly, so this works for every
 * published page — including older artists with no linked application, which
 * the applicationId-based `unpublishArtist` can't target.
 */
export async function unpublishArtistById(artistId: number) {
  await requireAdmin();
  const [row] = await db
    .update(artists)
    .set({ published: false })
    .where(eq(artists.id, artistId))
    .returning({ slug: artists.slug });
  if (!row) return { error: "Artist not found." };
  revalidatePath("/admin/artists");
  revalidatePath("/artists");
  // Purge the artist's own page from ISR immediately (see unpublishArtist).
  revalidatePath(`/artists/${row.slug}`);
  await logAdminEvent({
    action: "artist.unpublish",
    targetType: "artist",
    targetId: artistId,
    summary: `Took down artist page /artists/${row.slug}`,
  });
  return { ok: true };
}

/**
 * Delete an artist page (the `artists` row and its photos, via cascade) by
 * artist id. Keeps the underlying application — its votes, comments, and
 * original photos are untouched, and the page can be rebuilt from it later.
 * For nuking the whole applicant, use `deleteApplication` on the detail page.
 */
export async function deleteArtistPage(artistId: number) {
  await requireAdmin();
  const [row] = await db
    .delete(artists)
    .where(eq(artists.id, artistId))
    .returning({ slug: artists.slug, name: artists.name });
  if (!row) return { error: "Artist page not found." };
  revalidatePath("/admin/artists");
  revalidatePath("/artists");
  revalidatePath(`/artists/${row.slug}`);
  await logAdminEvent({
    action: "artist.delete",
    targetType: "artist",
    targetId: artistId,
    summary: `Deleted artist page: ${row.name ?? row.slug}`,
  });
  return { ok: true };
}

/**
 * Permanently delete an application and everything derived from it — photos,
 * votes, comments, login tokens, and its published artist page (all via
 * ON DELETE CASCADE). Admin-only, irreversible. Redirects to the dashboard.
 */
export async function deleteApplication(applicationId: number) {
  await requireAdmin();
  const app = await db.query.applications.findFirst({
    where: eq(applications.id, applicationId),
    columns: { name: true },
  });
  await db.delete(applications).where(eq(applications.id, applicationId));
  await logAdminEvent({
    action: "application.delete",
    targetType: "application",
    targetId: applicationId,
    summary: `Deleted application: ${app?.name ?? `#${applicationId}`} (and its photos, votes, comments, artist page)`,
  });
  revalidatePath("/admin");
  revalidatePath("/admin/artists");
  revalidatePath("/artists");
  redirect("/admin");
}

/** Approve an artist's pending submission → copy it live and publish. */
export async function approveArtistSubmission(artistId: number) {
  await requireAdmin();
  return promoteArtistSubmission(artistId);
}

/**
 * Ask an artist to change their page, with a note. Works on a submission
 * awaiting review (their draft is kept and leaves the queue) or on a page
 * that's already live (it stays live until they resubmit and we approve).
 * The note is emailed to them and shows in their hub until they resubmit.
 */
export async function requestArtistChanges(artistId: number, note: string) {
  await requireAdmin();
  const text = note.trim().slice(0, 4000);
  if (!text) return { error: "Write a note so the artist knows what to change." };

  const artist = await db.query.artists.findFirst({ where: eq(artists.id, artistId) });
  if (!artist) return { error: "Artist not found." };
  const app = artist.applicationId
    ? await db.query.applications.findFirst({
        where: eq(applications.id, artist.applicationId),
        columns: { email: true, name: true },
      })
    : null;
  if (!app?.email) return { error: "No email on file for this artist." };

  await db
    .update(artists)
    .set({ submittedAt: null, reviewNote: text, reviewNoteAt: new Date(), updatedAt: new Date() })
    .where(eq(artists.id, artistId));

  const res = await sendArtistChangesRequested(app.email, artist.name ?? app.name, text, { live: artist.published && !artist.pendingContent });
  await logAdminEvent({
    action: "artist.changes_requested",
    targetType: "artist",
    targetId: artistId,
    summary: `Requested changes to artist page: ${artist.name ?? artist.slug}`,
  });
  revalidatePath("/admin/artists");
  revalidatePath(`/admin/artists/${artistId}`);
  revalidatePath("/artist");
  return emailSent(res)
    ? { ok: true as const }
    : { ok: true as const, warning: "Saved, but the email didn't send. The note still shows in their hub." };
}

/** Email an accepted artist their magic login link (admin-initiated). */
export async function sendArtistLink(email: string) {
  await requireAdmin();
  const { resolveIdentity, createMagicToken } = await import("@/lib/magic");
  const { sendMagicLink } = await import("@/lib/emails");
  const { publicEnv } = await import("@/lib/env");
  const identity = await resolveIdentity(email);
  if (!identity || identity.role !== "artist") {
    return { error: "That email isn't an accepted artist." };
  }
  const raw = await createMagicToken(email);
  const res = await sendMagicLink(email, `${publicEnv.siteUrl}/auth/verify?token=${raw}`);
  return { ok: true, skipped: !!(res && "skipped" in res) };
}

/**
 * Mark an application as one of the year's non-profit booths (or undo it).
 * The "Non-profit" category is the single marker (see lib/nonprofit.ts): it
 * exempts the booth fee and routes the acceptance to the non-profit email.
 * Refuses to switch on if a booth-fee invoice already went out, since that
 * has to be cancelled in PayPal first.
 */
export async function setNonprofit(applicationId: number, on: boolean) {
  await requireAdmin();
  const { NONPROFIT_CATEGORY } = await import("@/lib/nonprofit");
  const { categorizeMedium } = await import("@/lib/mediums");
  const app = await db.query.applications.findFirst({
    where: eq(applications.id, applicationId),
    columns: { name: true, medium: true, mediumCategory: true, paypalInvoiceId: true, boothFeePaid: true },
  });
  if (!app) return { error: "Not found." };
  if (on && app.paypalInvoiceId)
    return { error: "A booth-fee invoice was already sent. Cancel it in PayPal, then try again." };
  const fallback = categorizeMedium(app.medium);
  const next = on ? NONPROFIT_CATEGORY : fallback === NONPROFIT_CATEGORY ? "Other" : fallback;
  await db.update(applications).set({ mediumCategory: next, updatedAt: sql`now()` }).where(eq(applications.id, applicationId));
  revalidatePath(`/admin/applications/${applicationId}`);
  revalidatePath("/admin");
  revalidatePath("/admin/broadcasts");
  await logAdminEvent({
    action: "application.nonprofit",
    targetType: "application",
    targetId: applicationId,
    summary: `${app.name}: ${on ? "marked as a non-profit booth (no fee)" : `no longer a non-profit (category ${next})`}`,
  });
  return { ok: true as const };
}

/**
 * Make one of an artist's photos the cover: first on their page, and the image
 * the social kit (spotlight cards and their share images) uses. Reorders the
 * live photos and, if they have a submission waiting, its photos too.
 */
export async function setArtistCover(artistId: number, url: string) {
  await requireAdmin();
  const artist = await db.query.artists.findFirst({
    where: eq(artists.id, artistId),
    with: { photos: { orderBy: (p, { asc }) => [asc(p.position)] } },
  });
  if (!artist) return { error: "Artist not found." };

  const toFront = (list: string[]) => [url, ...list.filter((u) => u !== url)];
  const live = artist.photos.map((p) => p.url);
  const draft = artist.pendingContent?.photoUrls ?? [];
  if (!live.includes(url) && !draft.includes(url)) return { error: "That photo isn't on their page." };

  if (live.includes(url) && live[0] !== url) {
    const order = toFront(live);
    // At most six photos: plain updates are fine.
    for (const p of artist.photos) {
      await db.update(artistPhotos).set({ position: order.indexOf(p.url) }).where(eq(artistPhotos.id, p.id));
    }
  }
  if (artist.pendingContent && draft.includes(url) && draft[0] !== url) {
    await db
      .update(artists)
      .set({ pendingContent: { ...artist.pendingContent, photoUrls: toFront(draft) } })
      .where(eq(artists.id, artistId));
  }

  await logAdminEvent({
    action: "artist.cover",
    targetType: "artist",
    targetId: artistId,
    summary: `Changed cover photo: ${artist.name}`,
  });
  revalidatePath(`/admin/artists/${artistId}`);
  revalidatePath(`/artists/${artist.slug}`);
  revalidatePath("/artists");
  revalidatePath("/artist");
  if (artist.applicationId) revalidatePath(`/admin/applications/${artist.applicationId}`);

  // A hand-picked social photo (lib/social-photos.ts) still wins over the cover.
  const pinned = socialPhotoUrl(artist.applicationId, null);
  if (pinned && pinned !== url) {
    return { ok: true as const, warning: "Cover updated, but their social images use a hand-picked photo set in code." };
  }
  // Refresh the posting team's spotlight zip in the background.
  after(async () => {
    const { rebuildActiveSpotlightZip } = await import("@/lib/social-kit-notify");
    await rebuildActiveSpotlightZip();
  });
  return { ok: true as const };
}
