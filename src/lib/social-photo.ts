import "server-only";
import { eq, like } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";

/**
 * Staff-chosen photo for an artist's share images, one settings row per artist
 * (`social_photo:<artistId>` → `{ url }`). With no choice, the share images use
 * the first photo, as before.
 */
const PREFIX = "social_photo:";
const keyFor = (artistId: number) => `${PREFIX}${artistId}`;

function urlOf(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const url = (value as { url?: unknown }).url;
  return typeof url === "string" && url ? url : null;
}

export async function readSocialPhotos(): Promise<Map<number, string>> {
  const rows = await db.select().from(settings).where(like(settings.key, `${PREFIX}%`));
  const out = new Map<number, string>();
  for (const r of rows) {
    const id = Number(r.key.slice(PREFIX.length));
    const url = urlOf(r.value);
    if (Number.isInteger(id) && url) out.set(id, url);
  }
  return out;
}

export async function getSocialPhoto(artistId: number): Promise<string | null> {
  const row = await db.query.settings.findFirst({ where: eq(settings.key, keyFor(artistId)) });
  return urlOf(row?.value);
}

export async function writeSocialPhoto(artistId: number, url: string | null): Promise<void> {
  const key = keyFor(artistId);
  if (!url) {
    await db.delete(settings).where(eq(settings.key, key));
    return;
  }
  const value = { url };
  await db
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
}

/**
 * The photo to draw on an artist's share images: the staff choice if that
 * photo is still one of the artist's photos (on their page or application),
 * otherwise the first default. A photo the artist has since removed is ignored.
 */
export function chooseSocialPhoto(
  chosen: string | null | undefined,
  defaults: (string | null | undefined)[],
  stillAvailable: Iterable<string>,
): string | null {
  if (chosen && new Set(stillAvailable).has(chosen)) return chosen;
  return defaults.find((u): u is string => !!u) ?? null;
}
