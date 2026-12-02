"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { StatusBadge, BoothFeeBadge, VoteTally, type Tally } from "@/components/admin/badges";
import { SafeImg } from "@/components/admin/safe-img";
import { ChevronUpIcon, ChevronDownIcon } from "@/components/icons";
import { setStatus } from "@/lib/admin-actions";
import { APPLY_FILTER_EVENT, FILTERS_CHANGED_EVENT, type QuickFilter } from "@/components/admin/stat-filter-tile";

export type Row = {
  id: number;
  name: string;
  medium: string;
  category: string;
  /** The signed-in juror's own vote on this application, if any. */
  myVote: "yes" | "maybe" | "no" | null;
  /** Name of the accepted artist this one shares a booth with, when matched. */
  sharesBoothWith: string | null;
  submittedAt: string;
  tally: Tally;
  status: string;
  boothFeePaid: boolean;
  /** Non-profit booth — no fee, so it's in neither payment filter. */
  nonprofit: boolean;
  photo: string | null;
};

const STATUS_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "pending", label: "To review" },
  { value: "accepted", label: "Accepted" },
  { value: "waitlisted", label: "Waitlisted" },
  { value: "rejected", label: "Rejected" },
  { value: "canceled", label: "Canceled" },
] as const;

const PAYMENT_OPTIONS = [
  { value: "all", label: "Any payment" },
  { value: "paid", label: "Fee paid" },
  { value: "unpaid", label: "Fee unpaid" },
] as const;

const VOTE_OPTIONS = [
  { value: "all", label: "Any votes" },
  { value: "needs_my_vote", label: "Needs my vote" },
  { value: "all_yes", label: "All yes" },
  { value: "no_yes", label: "No yeses" },
  { value: "my_maybe", label: "My maybes" },
] as const;

type SortCol = "name" | "medium" | "yes" | "status" | "fee" | "recent";
const STATUS_RANK: Record<string, number> = {
  accepted: 0,
  waitlisted: 1,
  under_review: 2,
  submitted: 3,
  rejected: 4,
  canceled: 5,
};

const selectCls =
  "h-10 rounded-lg border border-ink/20 bg-paper px-2.5 text-sm font-semibold text-ink outline-none focus:border-fern-deep focus:ring-1 focus:ring-fern-deep";

export function ApplicationsTable({
  rows,
  canDecide = false,
  bare = false,
}: {
  rows: Row[];
  canDecide?: boolean;
  bare?: boolean;
}) {
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_OPTIONS)[number]["value"]>("all");
  const [paymentFilter, setPaymentFilter] =
    useState<(typeof PAYMENT_OPTIONS)[number]["value"]>("all");
  const [voteFilter, setVoteFilter] = useState<(typeof VOTE_OPTIONS)[number]["value"]>("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const categories = useMemo(
    () => [...new Set(rows.map((r) => r.category))].sort((a, b) => a.localeCompare(b)),
    [rows],
  );
  const [sortCol, setSortCol] = useState<SortCol>("recent");
  const [dir, setDir] = useState<"asc" | "desc">("desc");
  // Decisions made inline from this table override the row's server status, so
  // filters/sort/badges react immediately (an accepted row leaves "To review").
  const [overrides, setOverrides] = useState<Record<number, string>>({});
  const statusOf = (r: Row) => overrides[r.id] ?? r.status;
  const [, startDecide] = useTransition();

  // Finalize a decision inline. Optimistic, reconciled: revert the override if
  // the server write fails. setStatus only changes status (no emails) — the
  // accepted-artist blast stays a separate, deliberate step.
  function decide(r: Row, next: string) {
    const prev = statusOf(r);
    if (next === prev) return;
    setOverrides((o) => ({ ...o, [r.id]: next }));
    startDecide(async () => {
      const res = await setStatus(r.id, next as never);
      if (!(res && "ok" in res && res.ok)) setOverrides((o) => ({ ...o, [r.id]: prev }));
    });
  }

  function sortBy(col: SortCol) {
    if (col === sortCol) setDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortCol(col);
      setDir(col === "name" || col === "medium" ? "asc" : "desc");
    }
  }

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const out = rows.filter((r) => {
      const status = statusOf(r);
      if (needle && !`${r.name} ${r.medium}`.toLowerCase().includes(needle)) return false;
      // status
      if (statusFilter === "pending") {
        if (status !== "submitted" && status !== "under_review") return false;
      } else if (statusFilter !== "all" && status !== statusFilter) {
        return false;
      }
      // votes: "all yes" and "no yeses" only count applications someone voted on
      const { yes, maybe, no } = r.tally;
      if (voteFilter === "all_yes" && !(yes > 0 && maybe === 0 && no === 0)) return false;
      if (voteFilter === "no_yes" && !(yes === 0 && maybe + no > 0)) return false;
      if (voteFilter === "my_maybe" && r.myVote !== "maybe") return false;
      if (voteFilter === "needs_my_vote" && r.myVote !== null) return false;
      if (categoryFilter !== "all" && r.category !== categoryFilter) return false;
      // payment (only meaningful for accepted artists)
      if (paymentFilter === "paid" && !(status === "accepted" && !r.nonprofit && r.boothFeePaid)) return false;
      if (paymentFilter === "unpaid" && !(status === "accepted" && !r.nonprofit && !r.boothFeePaid)) return false;
      return true;
    });
    out.sort((a, b) => {
      let cmp = 0;
      switch (sortCol) {
        case "name":
          cmp = a.name.localeCompare(b.name);
          break;
        case "medium":
          cmp = a.medium.localeCompare(b.medium);
          break;
        case "yes":
          cmp = a.tally.yes - b.tally.yes;
          break;
        case "status":
          cmp = (STATUS_RANK[statusOf(a)] ?? 9) - (STATUS_RANK[statusOf(b)] ?? 9);
          break;
        case "fee":
          cmp = Number(a.boothFeePaid) - Number(b.boothFeePaid);
          break;
        default:
          cmp = a.submittedAt.localeCompare(b.submittedAt);
      }
      return dir === "asc" ? cmp : -cmp;
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, q, statusFilter, paymentFilter, voteFilter, categoryFilter, sortCol, dir, overrides]);

  // Stat tiles above the table apply a filter on click; reset the other
  // dimensions so the list matches the tile's number.
  useEffect(() => {
    const on = (e: Event) => {
      const f = (e as CustomEvent<QuickFilter>).detail;
      setQ("");
      setVoteFilter("all");
      setCategoryFilter("all");
      setStatusFilter(f.status ?? "all");
      setPaymentFilter(f.payment ?? "all");
    };
    window.addEventListener(APPLY_FILTER_EVENT, on);
    return () => window.removeEventListener(APPLY_FILTER_EVENT, on);
  }, []);
  // ...and tell the tiles which one (if any) the current filters correspond to.
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent(FILTERS_CHANGED_EVENT, {
        detail: {
          status: statusFilter,
          payment: paymentFilter,
          other: !!q.trim() || voteFilter !== "all" || categoryFilter !== "all",
        },
      }),
    );
  }, [q, statusFilter, paymentFilter, voteFilter, categoryFilter]);

  const hasFilters =
    q || statusFilter !== "all" || paymentFilter !== "all" || voteFilter !== "all" || categoryFilter !== "all";

  // A plain render helper (not a component) so it doesn't reset state per render.
  const th = (col: SortCol, label: string) => (
    <th
      key={col}
      className="px-5 py-4 font-semibold"
      aria-sort={sortCol === col ? (dir === "asc" ? "ascending" : "descending") : "none"}
    >
      <button
        onClick={() => sortBy(col)}
        aria-label={`Sort by ${label}${sortCol === col ? (dir === "asc" ? ", ascending" : ", descending") : ""}`}
        className={`inline-flex items-center gap-1 uppercase tracking-wide transition-colors hover:text-ink ${
          sortCol === col ? "text-ink" : ""
        }`}
      >
        {label}
        {sortCol === col ? (
          dir === "asc" ? (
            <ChevronUpIcon size={12} aria-hidden />
          ) : (
            <ChevronDownIcon size={12} aria-hidden />
          )
        ) : (
          <ChevronDownIcon size={12} className="opacity-30" aria-hidden />
        )}
      </button>
    </th>
  );

  return (
    <div
      id="applications-table"
      className={`scroll-mt-4 ${bare ? "border-t border-ink/10" : "rounded-xl bg-white shadow-[var(--shadow-card)]"}`}
    >
      <div className="flex flex-wrap items-center gap-3 border-b border-ink/10 p-4">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search artists or mediums…"
          className="h-10 min-w-[180px] flex-1 rounded-lg border border-ink/20 bg-paper px-3 text-sm outline-none focus:border-fern-deep focus:ring-1 focus:ring-fern-deep"
        />
        <span className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Filter by:</span>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className={selectCls}
          aria-label="Filter by status"
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select
          value={voteFilter}
          onChange={(e) => setVoteFilter(e.target.value as typeof voteFilter)}
          className={selectCls}
          aria-label="Filter by votes"
        >
          {VOTE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className={selectCls}
          aria-label="Filter by medium"
        >
          <option value="all">All mediums</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value as typeof paymentFilter)}
          className={selectCls}
          aria-label="Filter by payment"
        >
          {PAYMENT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        {hasFilters && (
          <button
            onClick={() => {
              setQ("");
              setStatusFilter("all");
              setPaymentFilter("all");
              setVoteFilter("all");
              setCategoryFilter("all");
            }}
            className="h-10 rounded-lg px-3 text-sm font-semibold text-ink-soft hover:bg-cream"
          >
            Clear
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="border-b border-ink/10 text-xs text-ink-soft">
              {th("name", "Artist")}
              {th("medium", "Medium")}
              {th("yes", "Votes")}
              {th("status", "Status")}
              {th("fee", "Booth fee")}
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.id} className="group border-b border-ink/5 last:border-0 hover:bg-cream-soft">
                <td className="px-5 py-4">
                  <Link href={`/admin/applications/${r.id}`} className="flex items-center gap-3">
                    <SafeImg
                      src={r.photo}
                      alt=""
                      flowerSize={16}
                      className="h-10 w-10 shrink-0 rounded-lg object-cover"
                    />
                    <span className="font-display font-bold group-hover:text-fern-deep">{r.name}</span>
                  </Link>
                </td>
                <td className="max-w-[260px] px-5 py-4 text-ink-soft">
                  <span className="line-clamp-1">{r.medium}</span>
                  {r.sharesBoothWith && (
                    <span className="mt-0.5 block text-xs font-semibold text-fern-deep">
                      Shares a booth with {r.sharesBoothWith}
                    </span>
                  )}
                </td>
                <td className="px-5 py-4">
                  <VoteTally tally={r.tally} />
                </td>
                <td className="px-5 py-4">
                  <RowDecision
                    status={statusOf(r)}
                    canDecide={canDecide}
                    onDecide={(next) => decide(r, next)}
                  />
                </td>
                <td className="px-5 py-4">
                  <BoothFeeBadge paid={r.boothFeePaid} status={statusOf(r)} waived={r.nonprofit} />
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-ink-soft">
                  No applications match your filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="border-t border-ink/10 px-5 py-4 text-sm text-ink-soft">
        {filtered.length} of {rows.length} applications
      </div>
    </div>
  );
}

/**
 * Inline decision control for a row: Accept / Waitlist / Reject buttons that
 * finalize the status right from the overview. The button matching the current
 * status is filled; clicking it again clears the decision, moving the row back
 * to "To review". Non-admins (judges) can't decide, so they see a read-only
 * status pill instead of the buttons.
 */
function RowDecision({
  status,
  canDecide,
  onDecide,
}: {
  status: string;
  canDecide: boolean;
  onDecide: (next: string) => void;
}) {
  if (!canDecide) return <StatusBadge status={status} />;
  const btn = (value: string, label: string, color: string) => {
    const active = status === value;
    return (
      <button
        type="button"
        onClick={() => onDecide(active ? "submitted" : value)}
        aria-pressed={active}
        title={active ? "Click again to clear this decision" : `Mark ${label.toLowerCase()}ed`}
        className={`h-8 rounded-lg border-2 px-2.5 font-display text-xs font-bold transition-colors hover:bg-cream ${active ? "" : "text-ink-muted hover:text-ink"}`}
        style={
          active
            ? { backgroundColor: color, borderColor: color, color: "#fff" }
            : { borderColor: "rgba(23,22,27,0.15)" }
        }
      >
        {label}
      </button>
    );
  };
  return (
    <div className="flex items-center gap-1.5">
      {btn("accepted", "Accept", "var(--color-fern-deep)")}
      {btn("waitlisted", "Waitlist", "var(--color-tangerine)")}
      {btn("rejected", "Reject", "var(--color-poppy)")}
    </div>
  );
}
