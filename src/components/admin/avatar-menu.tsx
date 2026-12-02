"use client";

import { createElement, useEffect, useRef, useState } from "react";
import { signOutAction } from "@/lib/auth-actions";
import { avatarColor, avatarIcon } from "@/components/admin/user-avatar";

export function AvatarMenu({
  name,
  email,
  role,
}: {
  name: string | null;
  email: string;
  role: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus(); // return focus to the trigger
      }
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        ref={triggerRef}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="flex h-9 w-9 items-center justify-center rounded-full text-white ring-1 ring-black/10 transition-transform hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fern-deep"
        style={{ backgroundColor: avatarColor(email.toLowerCase()) }}
      >
        {createElement(avatarIcon(email.toLowerCase()), { size: 20, "aria-hidden": true })}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-60 rounded-xl border border-ink/10 bg-white p-2 shadow-[var(--shadow-lift)]"
        >
          <div className="px-3 py-2">
            {name && <p className="truncate text-sm font-bold">{name}</p>}
            <p className="truncate text-xs text-ink-soft">{email}</p>
            <span className="mt-1.5 inline-block rounded-full bg-fern-soft px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-fern-deep">
              {role}
            </span>
          </div>
          <div className="my-1 border-t border-ink/10" />
          <form action={signOutAction}>
            <button
              role="menuitem"
              className="w-full rounded-lg px-3 py-2 text-left text-sm font-semibold transition-colors hover:bg-cream"
            >
              Log out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
