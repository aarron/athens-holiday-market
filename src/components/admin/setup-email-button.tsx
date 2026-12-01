"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { sendSetupEmail } from "@/lib/admin-actions";

/**
 * Sends one accepted artist the setup-details email — for artists added after
 * the scheduled Nov 15 send went out. Shows when it was last sent to them.
 */
export function SetupEmailButton({
  applicationId,
  sentAt,
}: {
  applicationId: number;
  sentAt: string | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState("");

  if (sentAt) {
    return (
      <p className="text-sm text-ink-soft">
        Setup details email sent{" "}
        {new Date(sentAt).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          timeZone: "America/New_York",
        })}
      </p>
    );
  }

  return (
    <div>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!confirm("Email this artist the setup details (setup times, what to bring, who to call)?")) return;
          setMsg("");
          start(async () => {
            const r = await sendSetupEmail(applicationId);
            if (r && "sent" in r) {
              setMsg("Sent ✓");
              router.refresh();
            } else {
              setMsg((r && "error" in r && r.error) || "Couldn't send — try again.");
            }
          });
        }}
        className="flex h-11 w-full items-center justify-center rounded-lg border-2 border-fern-deep/40 bg-white font-display text-sm font-bold text-fern-deep transition-colors hover:bg-fern-deep/5 disabled:opacity-50"
      >
        {pending ? "Sending…" : "Send setup details email"}
      </button>
      {msg && <p className="mt-1.5 text-sm font-medium text-ink-soft">{msg}</p>}
    </div>
  );
}
