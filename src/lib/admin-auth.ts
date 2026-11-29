import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getSession } from "@/lib/session";
import { acceptedApplicationIdForEmail, ensureArtistForApplication, resolveIdentity } from "@/lib/magic";
import type { AppRole } from "@/lib/roles";

export type SessionUser = {
  email: string;
  name: string | null;
  role: AppRole;
  artistId?: number;
};

/** Placeholder identity for the non-production admin preview bypass (not a secret). */
const DEV_BYPASS_EMAIL = "dev@example.com";

/** The signed-in user — or null. */
export async function getSessionUser(): Promise<SessionUser | null> {
  // Local-only bypass for previewing the admin without email. Hard-gated to
  // non-production so it can never activate on Vercel.
  if (process.env.NODE_ENV !== "production" && process.env.ADMIN_DEV_BYPASS === "1") {
    return { email: process.env.ADMIN_DEV_EMAIL || DEV_BYPASS_EMAIL, name: "Dev admin", role: "admin" };
  }
  const s = await getSession();
  if (!s) return null;
  // Re-resolve authority from source every request — the cookie is treated as
  // identity only, never as a role grant. Removing someone from the admin/judge
  // allowlist, deleting their users row, or un-accepting an artist revokes
  // access on their next request instead of after the token's TTL.
  const identity = await resolveIdentity(s.email);
  if (!identity) return null;
  return { email: s.email, name: s.name ?? null, role: identity.role, artistId: s.artistId };
}

/** Require any signed-in user; redirect to login otherwise. */
export async function requireAuth(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  return user;
}

/** Require staff (admin or judge); artists get sent to their own portal. */
export async function requireStaff(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (user.role === "artist") redirect("/artist");
  return user;
}

/** Require an admin; judges get bounced to the dashboard. */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireStaff();
  if (user.role !== "admin") redirect("/admin");
  return user;
}

/** Require a signed-in artist; redirect to the artist login otherwise. */
export async function requireArtist(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user || user.role !== "artist") redirect("/artist/login");
  return user;
}

/**
 * Grant artist-portal access to the current user by email, regardless of role.
 * A normal artist qualifies via their accepted application; a judge/admin who
 * also exhibits qualifies the same way (dual role) without changing their staff
 * role. Ensures the artist draft exists and returns it.
 */
export async function requireArtistAccess() {
  const user = await getSessionUser();
  if (!user) redirect("/artist/login");
  const applicationId = await acceptedApplicationIdForEmail(user.email);
  if (!applicationId) redirect(user.role === "artist" ? "/artist/login" : "/admin");
  const artist = await ensureArtistForApplication(applicationId);
  if (!artist) redirect(user.role === "artist" ? "/artist/login" : "/admin");
  return { user, artist, applicationId };
}

/** Find-or-create the DB user row for the current staff session (votes/comments). */
export async function ensureDbUser() {
  const s = await requireStaff();
  let row = await db.query.users.findFirst({ where: eq(users.email, s.email) });
  if (!row) {
    [row] = await db
      .insert(users)
      .values({ email: s.email, name: s.name, role: s.role === "admin" ? "admin" : "judge" })
      .returning();
  }
  return row;
}
