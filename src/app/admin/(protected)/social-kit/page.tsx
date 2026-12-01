import type { Metadata } from "next";
import { requireStaff } from "@/lib/admin-auth";
import { site } from "@/lib/site";
import {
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
      <div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">Social kit</h1>
        <p className="mt-1.5 max-w-2xl text-ink-soft">
          Ready-to-post spotlight images for every accepted artist — sized for Instagram and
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
