"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setArtistCover } from "@/lib/admin-actions";
import { buttonClasses } from "@/components/ui/button";
import { StatusMessage } from "@/components/ui/status-message";

/**
 * An artist's photos with a "Make cover" button on each. The cover is the
 * first photo on their page and the one their social images use.
 */
export function CoverPicker({ artistId, urls }: { artistId: number; urls: string[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [busyUrl, setBusyUrl] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  return (
    <div>
      <div className="grid grid-cols-3 gap-3">
        {urls.map((url, i) => (
          <div key={url} className="group relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt="" className="aspect-square w-full rounded-lg object-cover" />
            {i === 0 ? (
              <span className="absolute bottom-1.5 left-1.5 rounded-full bg-fern-deep px-2 py-0.5 text-xs font-bold text-white">
                Cover
              </span>
            ) : (
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setMsg(null);
                  setBusyUrl(url);
                  start(async () => {
                    const r = await setArtistCover(artistId, url);
                    setBusyUrl(null);
                    if ("error" in r) return setMsg({ text: r.error ?? "Failed", tone: "error" });
                    setMsg({
                      text: r.warning ?? "Cover updated. Social images refresh in the background.",
                      tone: r.warning ? "error" : "success",
                    });
                    router.refresh();
                  });
                }}
                className={buttonClasses({
                  variant: "secondary",
                  size: "xs",
                  className:
                    "absolute bottom-1.5 left-1.5 bg-white/95 opacity-0 shadow-sm group-hover:opacity-100 focus-visible:opacity-100",
                })}
              >
                {busyUrl === url ? "Saving…" : "Make cover"}
              </button>
            )}
          </div>
        ))}
      </div>
      {msg && (
        <StatusMessage tone={msg.tone} className="mt-3">
          {msg.text}
        </StatusMessage>
      )}
    </div>
  );
}
