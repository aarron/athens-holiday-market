"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { sendDecision } from "@/lib/admin-actions";

/**
 * Sends one accepted artist their acceptance email (with the "build your
 * artist page" link) — for artists added after the batch decision send, such
 * as a replacement for a canceled artist. Hidden once their decision has gone out.
 */
export function AcceptanceEmailButton({
  applicationId,
}: {
  applicationId: number;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState("");

  return (
    <div>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!confirm("Email this artist their acceptance, with the link to build their artist page?")) return;
          setMsg("");
          start(async () => {
            const r = await sendDecision(applicationId);
            if (r && "sent" in r) {
              setMsg("Sent ✓");
              router.refresh();
            } else {
              setMsg((r && "error" in r && r.error) || "Couldn't send — try again.");
            }
          });
        }}
        className="flex h-11 w-full items-center justify-center rounded-lg bg-fern-deep font-display text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {pending ? "Sending…" : "Send acceptance email"}
      </button>
      {msg && <p className="mt-1.5 text-sm font-medium text-ink-soft">{msg}</p>}
    </div>
  );
}
