"use client";

import { useState, useTransition } from "react";
import { setArtistTextUpdates } from "@/lib/artist-sms-actions";
import { SMS_CONSENT_TEXT } from "@/lib/sms";
import { Button } from "@/components/ui/button";
import { StatusMessage } from "@/components/ui/status-message";

const pretty = (e164: string | null) => {
  const d = (e164 ?? "").replace(/\D/g, "").replace(/^1/, "");
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : (e164 ?? "");
};

/** Artist hub card: opt in to (or out of) event-day texts. */
export function TextUpdates({ initialConsent, initialPhone }: { initialConsent: boolean; initialPhone: string | null }) {
  const [consent, setConsent] = useState(initialConsent);
  const [phone, setPhone] = useState(initialPhone ? pretty(initialPhone) : "");
  const [agreed, setAgreed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [pending, start] = useTransition();

  function save(next: boolean) {
    setMsg(null);
    start(async () => {
      const r = await setArtistTextUpdates({ consent: next, phone });
      if ("error" in r) {
        setMsg({ tone: "error", text: r.error ?? "Couldn't save. Please try again." });
        return;
      }
      setConsent(r.consent);
      if (r.consent && r.phone) setPhone(pretty(r.phone));
      setEditing(false);
      setAgreed(false);
      setMsg({ tone: "success", text: r.consent ? "You're signed up for texts." : "Texts are off." });
    });
  }

  return (
    <div className="rounded-xl bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
      <h2 className="text-xl font-extrabold">Text updates</h2>

      {consent && !editing ? (
        <>
          <p className="mt-1.5 text-ink-soft">
            We&apos;ll text event-day updates to <span className="font-semibold text-ink">{phone}</span>. Reply STOP
            to any text to opt out.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setEditing(true)} disabled={pending}>
              Change number
            </Button>
            <Button variant="ghost" size="sm" onClick={() => save(false)} loading={pending} loadingLabel="Saving…">
              Turn off texts
            </Button>
          </div>
        </>
      ) : (
        <form
          className="mt-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            save(true);
          }}
        >
          <p className="text-ink-soft">
            Get load-in times, schedule changes and weather news by text on event days.
          </p>
          <label htmlFor="sms-phone" className="mt-4 block text-sm font-semibold">
            Mobile number
          </label>
          <input
            id="sms-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="706-555-0100"
            className="mt-1 w-full max-w-xs rounded-lg border border-ink/20 bg-white px-3 py-2 text-base focus:border-fern-deep focus:outline-none focus:ring-1 focus:ring-fern-deep"
          />
          <label htmlFor="sms-agree" className="mt-4 flex items-start gap-3">
            <input
              id="sms-agree"
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 accent-fern-deep"
            />
            <span className="text-sm text-ink-soft">
              {SMS_CONSENT_TEXT} See our{" "}
              <a href="/sms-terms" className="link">
                SMS Terms &amp; Conditions
              </a>{" "}
              and{" "}
              <a href="/privacy" className="link">
                privacy policy
              </a>
              .
            </span>
          </label>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button type="submit" variant="primary" size="sm" disabled={!agreed || !phone.trim()} loading={pending} loadingLabel="Saving…">
              {consent ? "Save number" : "Sign me up for texts"}
            </Button>
            {editing && (
              <Button variant="ghost" size="sm" onClick={() => setEditing(false)} disabled={pending}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      )}
      {msg && (
        <div className="mt-3">
          <StatusMessage tone={msg.tone}>{msg.text}</StatusMessage>
        </div>
      )}
    </div>
  );
}
