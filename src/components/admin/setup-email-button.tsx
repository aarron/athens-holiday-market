"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { buttonClasses } from "@/components/ui/button";
import { sendSetupEmail } from "@/lib/admin-actions";

/**
 * Sends one accepted artist the setup-details email — for artists added after
 * the scheduled Nov 15 send went out. Once sent, it shows in Emails instead.
 */
export function SetupEmailButton({
  applicationId,
  resend = false,
}: {
  applicationId: number;
  /** Already sent: a quiet text link that sends it again to the email on file. */
  resend?: boolean;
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
          if (!confirm((resend ? "Send it again to the email on file? " : "") + "Email this artist the setup details (setup times, what to bring, who to call)?")) return;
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
        className={
          resend
            ? "text-sm font-semibold link disabled:opacity-50"
            : buttonClasses({ variant: "secondary", size: "sm", className: "w-full" })
        }
      >
        {pending ? "Sending…" : resend ? "Resend setup details email" : "Send setup details email"}
      </button>
      {msg && <p className="mt-1.5 text-sm font-medium text-ink-soft">{msg}</p>}
    </div>
  );
}
