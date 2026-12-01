"use client";

import { useState } from "react";
import { zipSync } from "fflate";
import { makeShareCard, type ShareCardKind } from "@/lib/share-card";

export type SpotlightArtist = {
  name: string;
  medium: string;
  slug: string;
  photoUrl: string | null;
};

function SpotlightCard({ artist }: { artist: SpotlightArtist }) {
  const [busy, setBusy] = useState<ShareCardKind | null>(null);
  const [err, setErr] = useState(false);

  async function download(kind: ShareCardKind) {
    setErr(false);
    setBusy(kind);
    try {
      const blob = await makeShareCard(kind, artist.photoUrl, artist.name, artist.medium);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ahm-${artist.slug}-${kind}.jpg`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setErr(true);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="overflow-hidden rounded-xl bg-white shadow-[var(--shadow-card)] ring-1 ring-ink/5">
      <div className="aspect-square bg-cream">
        {artist.photoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={artist.photoUrl} alt={artist.name} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-ink-soft/60">No photo</div>
        )}
      </div>
      <div className="p-3">
        <p className="truncate font-display font-bold leading-tight">{artist.name}</p>
        {artist.medium && <p className="truncate text-xs text-ink-soft">{artist.medium}</p>}
        <div className="mt-2.5 flex gap-2">
          <button
            type="button"
            onClick={() => download("square")}
            disabled={busy !== null}
            className="flex-1 rounded-lg bg-fern-deep px-2 py-1.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60"
          >
            {busy === "square" ? "…" : "Feed"}
          </button>
          <button
            type="button"
            onClick={() => download("story")}
            disabled={busy !== null}
            className="flex-1 rounded-lg border-2 border-ink/15 px-2 py-1.5 text-xs font-semibold hover:bg-cream disabled:opacity-60"
          >
            {busy === "story" ? "…" : "Story"}
          </button>
        </div>
        {err && <p className="mt-1 text-xs font-medium text-poppy-deep">Couldn&apos;t generate — retry.</p>}
      </div>
    </div>
  );
}

/**
 * Builds every artist's feed + story image in the browser (the same renderer
 * as the per-card buttons) and saves them as one zip, so it always matches
 * what's on this page.
 */
function DownloadAll({ artists }: { artists: SpotlightArtist[] }) {
  const total = artists.length * 2;
  const [done, setDone] = useState<number | null>(null);
  const [failed, setFailed] = useState<string[]>([]);

  async function downloadAll() {
    setFailed([]);
    setDone(0);
    const files: Record<string, Uint8Array> = {};
    const misses: string[] = [];
    let n = 0;
    for (const a of artists) {
      for (const kind of ["square", "story"] as const) {
        try {
          const blob = await makeShareCard(kind, a.photoUrl, a.name, a.medium);
          files[`ahm-${a.slug}-${kind === "square" ? "feed" : "story"}.jpg`] = new Uint8Array(
            await blob.arrayBuffer(),
          );
        } catch {
          if (!misses.includes(a.name)) misses.push(a.name);
        }
        setDone(++n);
      }
    }
    const zip = zipSync(files, { level: 0 });
    const url = URL.createObjectURL(new Blob([zip as BlobPart], { type: "application/zip" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "athens-holiday-market-social-images.zip";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setFailed(misses);
    setDone(null);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={downloadAll}
        disabled={done !== null}
        className="rounded-lg bg-fern-deep px-4 py-2.5 text-sm font-bold text-white hover:opacity-90 disabled:opacity-70"
      >
        {done !== null ? `Making images… ${done} of ${total}` : `Download all images (${total})`}
      </button>
      <span className="text-sm text-ink-soft">
        Feed and story images for all {artists.length} artists, in one zip.
      </span>
      {failed.length > 0 && (
        <p role="alert" className="w-full text-sm font-medium text-poppy-deep">
          Couldn&apos;t make images for {failed.join(", ")}. The rest are in the zip; try those from
          their cards.
        </p>
      )}
    </div>
  );
}

export function SpotlightDownloader({ artists }: { artists: SpotlightArtist[] }) {
  if (!artists.length) {
    return (
      <p className="rounded-xl bg-cream-soft p-8 text-center text-ink-soft">
        No accepted artists yet. Spotlight images appear here once artists are accepted.
      </p>
    );
  }
  return (
    <div className="space-y-4">
      <DownloadAll artists={artists} />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {artists.map((a) => (
          <SpotlightCard key={a.slug} artist={a} />
        ))}
      </div>
    </div>
  );
}
