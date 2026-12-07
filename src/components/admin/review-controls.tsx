"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { approveArtistSubmission, requestArtistChanges } from "@/lib/admin-actions";
import { Button } from "@/components/ui/button";
import { StatusMessage } from "@/components/ui/status-message";

/**
 * Approve an artist's submitted page, or send it back with a note. Approving
 * is two-step (inline confirm) since it publishes and emails the artist.
 * Requesting changes opens a note box; the note is emailed to the artist
 * verbatim and shown in their hub until they resubmit.
 */
export function ReviewControls({
  artistId,
  artistName,
  canApprove = true,
}: {
  artistId: number;
  artistName: string;
  /** False for a live page with no submission: only "Request changes" applies. */
  canApprove?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ text: string; tone: "success" | "error" | "neutral" } | null>(null);
  const [mode, setMode] = useState<"idle" | "approve" | "changes">("idle");
  const [note, setNote] = useState("");
  const first = artistName.split(" ")[0];

  if (mode === "changes") {
    return (
      <form
        className="w-full space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          setMsg(null);
          start(async () => {
            const r = await requestArtistChanges(artistId, note);
            if ("error" in r) return setMsg({ text: r.error ?? "Failed", tone: "error" });
            setMode("idle");
            setNote("");
            setMsg({ text: r.warning ?? `Sent to ${first} ✓`, tone: r.warning ? "error" : "success" });
            router.refresh();
          });
        }}
      >
        <label htmlFor="review-note" className="block text-sm font-semibold text-ink">
          What should {first} change?
        </label>
        <textarea
          id="review-note"
          autoFocus
          required
          rows={5}
          maxLength={4000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. A couple of the photos are blurry and one is a screenshot. Could you swap in sharp, well-lit photos of the work itself?"
          className="w-full rounded-lg border border-ink/20 bg-white px-3 py-2 text-sm leading-relaxed focus:border-fern-deep focus:outline-none focus:ring-1 focus:ring-fern-deep"
        />
        <p className="text-xs text-ink-soft">
          Emailed to {first} as written, with a link to update their page. It also shows in their hub until they resubmit.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="ink" size="sm" loading={pending} loadingLabel="Sending…" disabled={!note.trim()}>
            Send to {first}
          </Button>
          <Button variant="ghost" size="sm" disabled={pending} onClick={() => setMode("idle")}>
            Cancel
          </Button>
          {msg && <StatusMessage tone={msg.tone}>{msg.text}</StatusMessage>}
        </div>
      </form>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      {mode === "approve" ? (
        <>
          <span className="text-sm font-semibold text-ink">Publish the page and email the artist?</span>
          <Button
            variant="confirm"
            size="sm"
            loading={pending}
            loadingLabel="Publishing…"
            onClick={() =>
              start(async () => {
                const r = await approveArtistSubmission(artistId);
                setMode("idle");
                const ok = r && "ok" in r && r.ok;
                setMsg({ text: ok ? "Approved and published ✓" : r?.error || "Failed", tone: ok ? "success" : "error" });
                router.refresh();
              })
            }
          >
            Yes, publish
          </Button>
          <Button variant="ghost" size="sm" disabled={pending} onClick={() => setMode("idle")}>
            Cancel
          </Button>
        </>
      ) : (
        <>
          {canApprove && (
            <Button variant="confirm" size="sm" disabled={pending} onClick={() => setMode("approve")}>
              Approve &amp; publish
            </Button>
          )}
          <Button variant="secondary" size="sm" disabled={pending} onClick={() => { setMsg(null); setMode("changes"); }}>
            Request changes
          </Button>
        </>
      )}
      {msg && <StatusMessage tone={msg.tone}>{msg.text}</StatusMessage>}
    </div>
  );
}
