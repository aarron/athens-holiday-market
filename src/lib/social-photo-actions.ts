"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { artists } from "@/db/schema";
import { requireStaff } from "@/lib/admin-auth";
import { writeSocialPhoto } from "@/lib/social-photo";
import { logAdminEvent } from "@/lib/audit";

/**
 * Choose which of an artist's photos goes on their share images, or pass
 * `null` to go back to the default (their first photo). Only a photo already
 * on the artist's page or application can be chosen.
 */
export async function setSocialPhoto(
  artistId: number,
  url: string | null,
): Promise<{ ok: true } | { error: string }> {
  await requireStaff();
  if (!Number.isInteger(artistId)) return { error: "Unknown artist." };

  const artist = await db.query.artists.findFirst({
    where: eq(artists.id, artistId),
    columns: { id: true, name: true, pendingContent: true },
    with: {
      photos: { columns: { url: true } },
      application: { columns: { id: true }, with: { photos: { columns: { url: true } } } },
    },
  });
  if (!artist) return { error: "Unknown artist." };

  if (url) {
    const allowed = new Set([
      ...artist.photos.map((p) => p.url),
      ...(artist.pendingContent?.photoUrls ?? []),
      ...(artist.application?.photos.map((p) => p.url) ?? []),
    ]);
    if (!allowed.has(url)) return { error: "That photo isn't one of this artist's photos." };
  }

  try {
    await writeSocialPhoto(artistId, url);
  } catch (e) {
    console.error("[social-photo] write failed:", e);
    return { error: "Couldn't save. Please try again." };
  }

  await logAdminEvent({
    action: "artist.social_photo",
    targetType: "artist",
    targetId: artistId,
    summary: url
      ? `Chose the social photo for ${artist.name}`
      : `Reset the social photo for ${artist.name} to their first photo`,
  });

  revalidatePath(`/admin/artists/${artistId}`);
  revalidatePath("/admin/social-kit");
  revalidatePath("/artist");
  return { ok: true };
}
