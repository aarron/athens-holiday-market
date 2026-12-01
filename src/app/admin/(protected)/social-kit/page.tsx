import type { Metadata } from "next";
import { requireStaff } from "@/lib/admin-auth";
import { site } from "@/lib/site";
import {
  DownloadAll,
  SpotlightDownloader,
  type SpotlightArtist,
} from "@/components/admin/spotlight-downloader";
import { SpotlightKitActions } from "@/components/admin/spotlight-kit-actions";
import { spotlightArtists } from "@/lib/spotlight-artists";

export const metadata: Metadata = { title: "Social kit" };
export const dynamic = "force-dynamic";
// Rebuild/email actions here render ~2 branded images per accepted artist.
export const maxDuration = 300;

export default async function SocialKitPage() {
  const user = await requireStaff();

  // Same list, photos, and labels as the emailed zip: this year's accepted
  // artists, whether or not they've published their page yet.
  const list: SpotlightArtist[] = (await spotlightArtists()).map(
    ({ name, medium, slug, photoUrl }) => ({ name, medium, slug, photoUrl }),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">Social kit</h1>
          <p className="mt-1.5 max-w-xl text-ink-soft">
            Feed and story images for all {list.length} accepted artists. Post one artist a week
            and tag {site.social.instagram}.
          </p>
        </div>
        <div className="shrink-0">
          <DownloadAll artists={list} />
        </div>
      </div>

      {user.role === "admin" && (
        <div className="flex flex-col gap-3 rounded-xl bg-cream-soft px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-sm font-bold">Posting team zip</h2>
            <p className="text-sm text-ink-soft">Rebuild after changes, then email the team the link.</p>
          </div>
          <SpotlightKitActions />
        </div>
      )}

      <SpotlightDownloader artists={list} />
    </div>
  );
}
