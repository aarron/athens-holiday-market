"use client";

import { useState, useTransition } from "react";
import { setJudgesExhibiting } from "@/lib/judges-exhibiting";

/**
 * Inline admin control in the Booths taken breakdown: reads "4 judges" like
 * the text around it; click the number to edit. Saves on blur or Enter.
 */
export function JudgesExhibitingInput({ cycleId, value }: { cycleId: number; value: number }) {
  const [v, setV] = useState(String(value));
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");

  function save() {
    setEditing(false);
    const n = Number(v);
    if (String(n) === String(value)) return;
    start(async () => {
      const r = await setJudgesExhibiting(cycleId, n);
      if (r && "error" in r) {
        setErr(r.error ?? "Couldn't save.");
        setV(String(value));
      } else setErr("");
    });
  }

  const label = Number(v) === 1 ? "judge" : "judges";

  return (
    <>
      {editing ? (
        <span className="inline-flex items-center gap-1 whitespace-nowrap">
          <input
            type="number"
            min={0}
            max={50}
            inputMode="numeric"
            aria-label="Judges exhibiting this year"
            autoFocus
            value={v}
            onChange={(e) => setV(e.target.value)}
            onBlur={save}
            onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
            className="w-9 rounded border border-ink/20 bg-white px-1 py-0 text-center tabular-nums"
          />
          {label}
        </span>
      ) : (
        <button
          type="button"
          disabled={pending}
          onClick={() => setEditing(true)}
          title="Judges exhibiting this year — click to change"
          className="underline decoration-dotted underline-offset-2 hover:text-ink disabled:opacity-60"
        >
          {v} {label}
        </button>
      )}
      {err && <span className="block whitespace-normal text-poppy-deep">{err}</span>}
    </>
  );
}
