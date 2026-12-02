"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { changeApplicationEmail } from "@/lib/admin-actions";
import { buttonClasses } from "@/components/ui/button";

/** The applicant's email, with a Change link for admins (e.g. they ask us to use a new address). */
export function EmailEditor({
  applicationId,
  email,
  canEdit,
}: {
  applicationId: number;
  email: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(email);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();

  if (!editing) {
    return (
      <span className="inline-flex flex-wrap items-baseline gap-x-3">
        <a href={`mailto:${email}`} className="break-all link">
          {email}
        </a>
        {canEdit && (
          <button type="button" onClick={() => { setValue(email); setMsg(""); setEditing(true); }} className="text-sm font-semibold text-ink-soft hover:text-ink">
            Change
          </button>
        )}
      </span>
    );
  }

  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        setMsg("");
        start(async () => {
          const r = await changeApplicationEmail(applicationId, value);
          if ("error" in r) setMsg(r.error ?? "Couldn't save.");
          else {
            setEditing(false);
            router.refresh();
          }
        });
      }}
    >
      <input
        type="email"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        autoFocus
        aria-label="New email"
        className="h-10 min-w-0 flex-1 rounded-lg border border-ink/20 bg-paper px-2.5 text-sm outline-none focus:border-fern-deep focus:ring-1 focus:ring-fern-deep"
      />
      <button type="submit" disabled={pending} className={buttonClasses({ variant: "confirm", size: "sm" })}>
        {pending ? "Saving…" : "Save"}
      </button>
      <button type="button" onClick={() => setEditing(false)} className="text-sm font-semibold text-ink-soft hover:text-ink">
        Cancel
      </button>
      {msg && <p className="w-full text-sm font-medium text-poppy-deep">{msg}</p>}
    </form>
  );
}
