import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { applications, applicationPhotos, artistPhotos, artists, cycles } from "@/db/schema";
import { socialLabel, socialPhotoUrl } from "@/lib/social-photos";
import { isNonprofitCategory } from "@/lib/nonprofit";

export type SpotlightSource = {
  applicationId: number;
  name: string;
  medium: string;
  /** Stable, unique file-name stem, e.g. "heidi-hensley-976". */
  slug: string;
  photoUrl: string | null;
};

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

/**
 * Everyone who gets a spotlight card: the accepted artists of a cycle, from
 * their applications (which exist from acceptance, before anyone builds a
 * page). The single source for both the admin Social kit page and the emailed
 * zip, so the two always list the same people with the same photo and label.
 */
export async function spotlightArtists(cycleId?: number): Promise<SpotlightSource[]> {
  const id =
    cycleId ?? (await db.query.cycles.findFirst({ where: eq(cycles.isActive, true) }))?.id;
  if (id == null) return [];

  const apps = await db
    .select({
      id: applications.id,
      name: applications.name,
      businessName: applications.businessName,
      medium: applications.medium,
      category: applications.mediumCategory,
    })
    .from(applications)
    .where(and(eq(applications.cycleId, id), eq(applications.status, "accepted")));

  const ids = apps.map((a) => a.id);
  const photoRows = ids.length
    ? await db
        .select({ applicationId: applicationPhotos.applicationId, url: applicationPhotos.url })
        .from(applicationPhotos)
        .where(inArray(applicationPhotos.applicationId, ids))
        .orderBy(asc(applicationPhotos.position))
    : [];
  const firstPhoto = new Map<number, string>();
  for (const p of photoRows) if (!firstPhoto.has(p.applicationId)) firstPhoto.set(p.applicationId, p.url);

  // Artists added directly (no application photos) add their photos on their
  // artist page instead — use that page's cover photo for them.
  const noPhotos = ids.filter((i) => !firstPhoto.has(i));
  if (noPhotos.length) {
    const pageRows = await db
      .select({ applicationId: artists.applicationId, url: artistPhotos.url })
      .from(artists)
      .innerJoin(artistPhotos, eq(artistPhotos.artistId, artists.id))
      .where(inArray(artists.applicationId, noPhotos))
      .orderBy(asc(artistPhotos.position));
    for (const p of pageRows)
      if (p.applicationId != null && !firstPhoto.has(p.applicationId)) firstPhoto.set(p.applicationId, p.url);
  }

  return apps
    .map((a) => {
      // A non-profit's card carries its organization's name, not its contact's.
      const name = (isNonprofitCategory(a.category) && a.businessName) || a.name;
      return {
        applicationId: a.id,
        name,
        medium: socialLabel(a.id, a.medium ?? ""),
        slug: `${slugify(name) || "artist"}-${a.id}`,
        photoUrl: socialPhotoUrl(a.id, firstPhoto.get(a.id) ?? null),
      };
    })
    .sort((x, y) => x.name.localeCompare(y.name));
}
