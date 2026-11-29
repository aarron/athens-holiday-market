"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { setSocialPhoto } from "@/lib/social-photo-actions";
import { Button } from "@/components/ui/button";
import { StatusMessage } from "@/components/ui/status-message";
import { SafeImg } from "@/components/admin/safe-img";

export type SocialPhotoOption = { url: string; source: "page" | "application" };

/**
 * Pick which photo goes on an artist's share images (artist hub, admin social
 * kit and the posting team's zip). The current one is marked; any other photo
 * can be chosen with one click.
 */
export function SocialPhotoPicker({
  artistId,
  options,
  chosen,
  current,
  canRebuild,
}: {
  artistId: number;
  options: SocialPhotoOption[];
  /** The staff choice, if any. */
  chosen: string | null;
  /** The photo the share images use now (the choice, or the default). */
  current: string | null;
  canRebuild: boolean;
}) {
  const [pending, start] = useTransition();
  const [busyUrl, setBusyUrl] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const save = (url: string | null) => {
    setBusyUrl(url ?? "reset");
    start(async () => {
      const r = await setSocialPhoto(artistId, url);
      setBusyUrl(null);
      setMsg(
        "ok" in r
          ? { tone: "success", text: url ? "Social photo updated ✓" : "Back to their first photo ✓" }
          : { tone: "error", text: r.error },
      );
    });
  };

  return (
    <section className="mt-6 rounded-xl bg-white p-5 shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-sm font-bold uppercase tracking-wide text-ink-soft">
            Photo for socials
          </h2>
          <p className="mt-1 max-w-xl text-sm text-ink-soft">
            This photo goes on the artist&apos;s share images, in their hub, on the Social kit page and in
            the posting team&apos;s zip.
            {chosen ? "" : " Until you choose one, their first photo is used."}
          </p>
        </div>
        {chosen && (
          <Button
            variant="ghost"
            size="sm"
            disabled={pending}
            loading={pending && busyUrl === "reset"}
            loadingLabel="Resetting…"
            onClick={() => save(null)}
          >
            Use their first photo
          </Button>
        )}
      </div>

      {options.length === 0 ? (
        <p className="mt-3 text-sm text-ink-soft">This artist has no photos yet.</p>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
          {options.map((o, i) => {
            const isCurrent = o.url === current;
            return (
              <li key={o.url} className="flex flex-col gap-2">
                <div
                  className={`relative overflow-hidden rounded-lg ${isCurrent ? "ring-4 ring-fern-deep" : ""}`}
                >
                  <SafeImg
                    src={o.url}
                    alt={`Photo ${i + 1}${o.source === "application" ? " (application)" : ""}`}
                    className="aspect-square w-full object-cover"
                  />
                  <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-xs font-semibold text-ink-soft">
                    {o.source === "page" ? "Artist page" : "Application"}
                  </span>
                </div>
                {isCurrent ? (
                  <p className="flex h-10 items-center justify-center rounded-lg bg-fern-soft text-sm font-display font-bold text-fern-deep">
                    Used for socials
                  </p>
                ) : (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={pending}
                    loading={pending && busyUrl === o.url}
                    loadingLabel="Saving…"
                    onClick={() => save(o.url)}
                    aria-label={`Use photo ${i + 1} for socials`}
                  >
                    Use for socials
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {msg && (
        <div className="mt-4 space-y-1">
          <StatusMessage tone={msg.tone}>{msg.text}</StatusMessage>
          {msg.tone === "success" && canRebuild && (
            <p className="text-sm text-ink-soft">
              The artist hub and Social kit page update right away. To update the posting team&apos;s zip,{" "}
              <Link href="/admin/social-kit" className="font-semibold link">
                rebuild images on the Social kit page
              </Link>
              .
            </p>
          )}
        </div>
      )}
    </section>
  );
}
