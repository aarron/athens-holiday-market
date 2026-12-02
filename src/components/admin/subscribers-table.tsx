"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addSubscriber, setSubscriberStatus, removeSubscriber } from "@/lib/subscriber-actions";
import { Input } from "@/components/ui/field";

export type SubRow = {
  id: number;
  email: string;
  name: string | null;
  isArtist: boolean;
  status: string;
  source: string | null;
  createdAt: string;
  subscribedAt: string;
};

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

const STATUS_COLOR: Record<string, string> = {
  subscribed: "text-fern-deep",
  pending: "text-sky-deep",
  unsubscribed: "text-poppy-deep",
};

type Filter = "active" | "subscribed" | "pending" | "unsubscribed" | "all";

/**
 * The whole mailing list in one card, laid out like the dashboard: the counts
 * double as the filters (selected = bold label, underlined in its color), then
 * search with an inline Add form, then the list.
 */
export function SubscribersTable({ rows }: { rows: SubRow[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("active");
  const [artistOnly, setArtistOnly] = useState(false);

  // add form
  const [adding, setAdding] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [isArtist, setIsArtist] = useState(false);
  const [addMsg, setAddMsg] = useState("");

  const counts = useMemo(() => {
    const by = (s: string) => rows.filter((r) => r.status === s).length;
    return {
      active: rows.filter((r) => r.status !== "unsubscribed").length,
      subscribed: by("subscribed"),
      pending: by("pending"),
      unsubscribed: by("unsubscribed"),
      all: rows.length,
      artists: rows.filter((r) => r.isArtist && r.status !== "unsubscribed").length,
    };
  }, [rows]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (needle && !`${r.email} ${r.name ?? ""}`.toLowerCase().includes(needle)) return false;
      if (filter === "active" && r.status === "unsubscribed") return false;
      else if (filter !== "active" && filter !== "all" && r.status !== filter) return false;
      if (artistOnly && !r.isArtist) return false;
      return true;
    });
  }, [rows, q, filter, artistOnly]);

  const shown = filtered.slice(0, 100);

  function onAdd(e: React.FormEvent) {
    e.preventDefault();
    setAddMsg("");
    start(async () => {
      const r = await addSubscriber({ email, name, isArtist });
      if (r && "ok" in r && r.ok) {
        setEmail("");
        setName("");
        setIsArtist(false);
        setAddMsg("Added ✓");
        router.refresh();
      } else {
        setAddMsg(r?.error ?? "Couldn't add.");
      }
    });
  }

  const act = (fn: () => Promise<unknown>) =>
    start(async () => {
      await fn();
      router.refresh();
    });

  const tiles: { key: Filter; label: string; accent: string }[] = [
    { key: "active", label: "Active", accent: "var(--color-fern-deep)" },
    { key: "subscribed", label: "Confirmed", accent: "var(--color-ink)" },
    { key: "pending", label: "Pending", accent: "var(--color-sky-deep)" },
    { key: "unsubscribed", label: "Unsubscribed", accent: "var(--color-poppy-deep)" },
    { key: "all", label: "Total", accent: "var(--color-ink-soft)" },
  ];

  return (
    <section className="rounded-xl bg-white shadow-[var(--shadow-card)]">
      {/* Counts that filter the list */}
      <div className="grid grid-cols-3 gap-x-4 gap-y-4 border-b border-ink/10 p-5 sm:grid-cols-6 sm:p-6">
        {tiles.map((t) => (
          <Stat
            key={t.key}
            label={t.label}
            value={counts[t.key]}
            accent={t.accent}
            active={filter === t.key}
            onClick={() => setFilter(t.key)}
          />
        ))}
        <div className="sm:border-l sm:border-ink/10 sm:pl-6">
          <Stat
            label="Artists"
            value={counts.artists}
            accent="var(--color-fuchsia-deep)"
            active={artistOnly}
            onClick={() => setArtistOnly((v) => !v)}
          />
        </div>
      </div>

      {/* Search + add */}
      <div className="border-b border-ink/10 p-5 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            type="search"
            placeholder="Search email or name…"
            aria-label="Search subscribers"
            className="h-10 min-w-[180px] flex-1 rounded-lg border border-ink/20 bg-paper px-3 text-sm outline-none focus:border-fern-deep focus:ring-1 focus:ring-fern-deep"
          />
          <button
            type="button"
            onClick={() => {
              setAdding((v) => !v);
              setAddMsg("");
            }}
            className="h-10 rounded-lg bg-ink px-4 font-display text-sm font-bold text-paper hover:bg-ink-soft"
          >
            {adding ? "Close" : "Add subscriber"}
          </button>
        </div>

        {adding && (
          <form onSubmit={onAdd} className="mt-4 flex flex-wrap items-center gap-3">
            <Input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              aria-label="Email"
              className="min-w-[200px] flex-1"
            />
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Name (optional)"
              aria-label="Name"
              className="min-w-[160px] flex-1"
            />
            <label className="flex items-center gap-2 text-sm font-semibold text-ink-soft">
              <input
                type="checkbox"
                checked={isArtist}
                onChange={(e) => setIsArtist(e.target.checked)}
                className="h-4 w-4 accent-fern-deep"
              />
              Artist
            </label>
            <button
              disabled={pending}
              className="h-10 rounded-lg bg-fern-deep px-4 font-display text-sm font-bold text-white hover:opacity-90 disabled:opacity-60"
            >
              Add
            </button>
            {addMsg && <p className="w-full text-sm text-ink-soft">{addMsg}</p>}
          </form>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[600px] text-left text-sm">
          <thead>
            <tr className="border-b border-ink/10 text-xs uppercase tracking-wide text-ink-soft">
              <th className="px-5 py-3 font-semibold sm:px-6">Subscriber</th>
              <th className="px-5 py-3 font-semibold">Status</th>
              <th className="px-5 py-3 font-semibold">Subscribed</th>
              <th className="px-5 py-3 sm:px-6">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id} className="group border-b border-ink/5 last:border-0 hover:bg-cream-soft">
                <td className="px-5 py-3 sm:px-6">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-display font-bold">{r.name || r.email}</span>
                    {r.isArtist && <span className="text-xs font-bold text-fuchsia-deep">Artist</span>}
                  </div>
                  {r.name && <div className="text-xs text-ink-soft">{r.email}</div>}
                </td>
                <td className={`px-5 py-3 text-xs font-bold capitalize ${STATUS_COLOR[r.status] ?? "text-ink-soft"}`}>
                  {r.status}
                </td>
                <td className="whitespace-nowrap px-5 py-3 text-ink-soft">{fmtDate(r.subscribedAt)}</td>
                <td className="px-5 py-3 sm:px-6">
                  <div className="flex justify-end gap-4 text-xs font-semibold">
                    <button
                      disabled={pending}
                      onClick={() =>
                        act(() => setSubscriberStatus(r.id, r.status === "unsubscribed" ? "subscribed" : "unsubscribed"))
                      }
                      className="text-ink-soft hover:text-ink disabled:opacity-60"
                    >
                      {r.status === "unsubscribed" ? "Resubscribe" : "Unsubscribe"}
                    </button>
                    <button
                      disabled={pending}
                      onClick={() => {
                        if (confirm(`Permanently remove ${r.email}?`)) act(() => removeSubscriber(r.id));
                      }}
                      className="text-poppy-deep hover:underline disabled:opacity-60"
                    >
                      Remove
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={4} className="px-6 py-8 text-center text-ink-soft">
                  No one matches.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {filtered.length > shown.length && (
        <p className="border-t border-ink/10 px-6 py-3 text-sm text-ink-soft">
          Showing the newest {shown.length} of {filtered.length}. Search to find anyone else.
        </p>
      )}
    </section>
  );
}

function Stat({
  label,
  value,
  accent,
  active,
  onClick,
}: {
  label: string;
  value: number;
  accent: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className="group block w-full rounded text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-berry"
    >
      <span className="block font-display text-3xl font-extrabold tabular-nums" style={{ color: accent }}>
        {value}
      </span>
      <span
        className={`mt-1 inline-block border-b-2 pb-0.5 text-sm ${
          active ? "font-bold text-ink" : "border-transparent font-medium text-ink-soft group-hover:text-ink"
        }`}
        style={active ? { borderColor: accent } : undefined}
      >
        {label}
      </span>
    </button>
  );
}
