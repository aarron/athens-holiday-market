import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { requireStaff } from "@/lib/admin-auth";
import { db } from "@/db";
import { artists } from "@/db/schema";
import { site } from "@/lib/site";
import { chooseSocialPhoto, readSocialPhotos } from "@/lib/social-photo";
import {
  SpotlightDownloader,
  type SpotlightArtist,
} from "@/components/admin/spotlight-downloader";
import { SpotlightKitActions } from "@/components/admin/spotlight-kit-actions";

export const metadata: Metadata = { title: "Social kit" };
export const dynamic = "force-dynamic";
// Rebuild/email actions here render ~2 branded images per accepted artist.
export const maxDuration = 300;

export default async function SocialKitPage() {
  const user = await requireStaff();

  const [rows, chosen] = await Promise.all([
    db.query.artists.findMany({
      where: eq(artists.published, true),
      with: {
        photos: { orderBy: (p, { asc }) => [asc(p.position)] },
        application: {
          columns: { id: true },
          with: { photos: { orderBy: (p, { asc }) => [asc(p.position)] } },
        },
      },
      orderBy: (a, { asc }) => [asc(a.name)],
    }),
    readSocialPhotos(),
  ]);

  const list: SpotlightArtist[] = rows.map((a) => ({
    name: a.name,
    medium: a.medium ?? "",
    slug: a.slug,
    photoUrl: chooseSocialPhoto(
      chosen.get(a.id),
      [a.photos[0]?.url],
      [...a.photos, ...(a.application?.photos ?? [])].map((p) => p.url),
    ),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">Social kit</h1>
        <p className="mt-1.5 max-w-2xl text-ink-soft">
          Ready-to-post spotlight images for every published artist — sized for Instagram and
          Facebook <strong>feed</strong> and <strong>stories</strong>. Aim to post one artist each
          week leading up to the market. Tag {site.social.instagram} so posts are easy to reshare.
        </p>
      </div>

      {user.role === "admin" && (
        <div className="rounded-xl bg-cream-soft p-4">
          <p className="mb-2 text-sm text-ink-soft">
            The posting team is emailed a download link automatically when the accepted artists are
            notified. You can rebuild the zip after later changes, grab the link, or re-send it here.
          </p>
          <SpotlightKitActions />
        </div>
      )}

      <SpotlightDownloader artists={list} />
    </div>
  );
}
