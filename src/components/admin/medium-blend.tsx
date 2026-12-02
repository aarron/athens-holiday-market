"use client";

import { useRef } from "react";
import { CloseIcon } from "@/components/icons";

export type BlendRow = { category: string; total: number; accepted: number };

const BAR_COLORS = [
  "var(--color-teal)",
  "var(--color-fern)",
  "var(--color-fuchsia)",
  "var(--color-tangerine)",
  "var(--color-sky)",
  "var(--color-berry)",
  "var(--color-chartreuse)",
  "var(--color-poppy)",
];

/** A "Mediums" link that opens the accepted/applied mix by medium in a modal. */
export function MediumBlend({ blend }: { blend: BlendRow[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  if (blend.length === 0) return null;

  const maxTotal = Math.max(...blend.map((b) => b.total), 1);
  const totalAccepted = blend.reduce((a, b) => a + b.accepted, 0);
  const totalApplied = blend.reduce((a, b) => a + b.total, 0);

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className="text-sm font-semibold link"
      >
        Mediums
      </button>

      <dialog
        ref={dialog}
        aria-labelledby="medium-blend-title"
        onClick={(e) => {
          // Clicking the backdrop (the dialog element itself) closes it.
          if (e.target === dialog.current) dialog.current?.close();
        }}
        className="m-auto w-[min(44rem,calc(100vw-2rem))] rounded-2xl bg-white p-0 text-ink shadow-[var(--shadow-lift)] backdrop:bg-ink/60"
      >
        <div className="flex items-start justify-between gap-4 border-b border-ink/10 px-6 py-5">
          <div>
            <h2 id="medium-blend-title" className="font-display text-lg font-extrabold">
              Mediums
            </h2>
            <p className="mt-0.5 text-sm text-ink-soft">
              {totalAccepted}/{totalApplied} accepted across {blend.length} mediums. Accepted / applied, to
              balance the mix as votes come in.
            </p>
          </div>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            aria-label="Close"
            className="rounded-full p-1.5 text-ink-soft hover:bg-cream hover:text-ink"
          >
            <CloseIcon size={18} aria-hidden />
          </button>
        </div>

        <ul className="grid max-h-[70vh] gap-x-8 gap-y-3.5 overflow-y-auto px-6 py-5 sm:grid-cols-2">
          {blend.map((b, i) => {
            const color = BAR_COLORS[i % BAR_COLORS.length];
            const totalPct = (b.total / maxTotal) * 100;
            const acceptedPct = b.total > 0 ? (b.accepted / b.total) * 100 : 0;
            return (
              <li key={b.category}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-display font-bold">{b.category}</span>
                  <span className="tabular-nums text-ink-soft">
                    <span className="font-bold" style={{ color }}>
                      {b.accepted}
                    </span>{" "}
                    / {b.total}
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-cream">
                  <div className="h-full rounded-full" style={{ width: `${totalPct}%`, backgroundColor: `${color}33` }}>
                    <div className="h-full rounded-full" style={{ width: `${acceptedPct}%`, backgroundColor: color }} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </dialog>
    </>
  );
}
