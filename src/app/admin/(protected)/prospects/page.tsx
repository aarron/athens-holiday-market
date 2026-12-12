import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { getActiveCycle } from "@/lib/admin-data";
import {
  getProspectSummary,
  listProspects,
  listResearchBatches,
  type ProspectStatus,
} from "@/lib/prospect-data";
import { inviteCounts, listInvitableProspects, inviteEmailHtml } from "@/lib/prospect-invite";
import { ResearchPanel } from "@/components/admin/research-panel";
import { ProspectGrid } from "@/components/admin/prospect-grid";
import { InvitePanel } from "@/components/admin/invite-panel";
import { buttonClasses } from "@/components/ui/button";

export const metadata: Metadata = { title: "Scouting", robots: { index: false } };
export const dynamic = "force-dynamic";

/** A count that doubles as a filter link; selected = bold label underlined in its color. */
function Stat({
  label,
  value,
  accent,
  href,
  active = false,
}: {
  label: string;
  value: number;
  accent: string;
  href?: string;
  active?: boolean;
}) {
  const body = (
    <>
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
    </>
  );
  return href ? (
    <Link href={href} aria-current={active ? "page" : undefined} className="group block rounded">
      {body}
    </Link>
  ) : (
    <div>{body}</div>
  );
}

export default async function ProspectsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireAdmin();
  const { status } = await searchParams;
  const cycle = await getActiveCycle();

  if (!cycle) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-extrabold">Scouting</h1>
        <div className="rounded-xl bg-white p-10 text-center shadow-[var(--shadow-card)]">
          <p className="text-ink-soft">Set an active cycle to start scouting artists.</p>
        </div>
      </div>
    );
  }

  // Default view is the "To review" inbox — the pile of untriaged prospects that
  // shrinks as you work. Explicit ?status=all shows everything.
  const view: ProspectStatus | "all" | "recommended" =
    status === "all" || status === "recommended"
      ? status
      : (["new", "shortlisted", "maybe", "passed"] as ProspectStatus[]).find((s) => s === status) ??
        "new";
  const [summary, cards, batches, invCounts, inviteRecipients] = await Promise.all([
    getProspectSummary(cycle.id),
    listProspects(
      cycle.id,
      view === "all" ? {} : view === "recommended" ? { source: "recommended" } : { status: view },
    ),
    listResearchBatches(cycle.id),
    inviteCounts(cycle.id),
    listInvitableProspects(cycle.id),
  ]);
  const invitePreview = inviteEmailHtml({ name: "there", token: "preview" });

  const filters: { key: ProspectStatus | "all" | "recommended"; label: string; n: number; accent: string }[] = [
    { key: "new", label: "To review", n: summary.new, accent: "var(--color-sky-deep)" },
    { key: "shortlisted", label: "Invite", n: summary.shortlisted, accent: "var(--color-fern-deep)" },
    { key: "maybe", label: "Maybe", n: summary.maybe, accent: "var(--color-tangerine-deep)" },
    { key: "passed", label: "Ignore", n: summary.passed, accent: "var(--color-ink-soft)" },
    // Suggested by artists in the post-market survey, whatever their triage state.
    { key: "recommended", label: "Recommended", n: summary.recommended, accent: "var(--color-fuchsia-deep)" },
    { key: "all", label: "All", n: summary.total, accent: "var(--color-ink)" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">Scouting</h1>
          <p className="mt-1 text-ink-soft">
            Artists we could invite to apply for {cycle.year}. Research is internal — these are
            prospects, not applicants.
          </p>
        </div>
        {summary.new > 0 && (
          <Link
            href="/admin/prospects/review"
            className={buttonClasses({ variant: "ink", size: "sm" })}
          >
            Review {summary.new} new →
          </Link>
        )}
      </div>

      {/* One card: the triage counts (which filter the grid below), then the
          two ways prospects come in and go out — auto-scout and invitations. */}
      <section className="divide-y divide-ink/10 rounded-xl bg-white shadow-[var(--shadow-card)]">
        <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[5fr_1fr] lg:gap-0">
          <div className="grid grid-cols-3 gap-4 sm:grid-cols-6">
            {filters.map((f) => (
              <Stat
                key={f.key}
                label={f.label}
                value={f.n}
                accent={f.accent}
                href={`/admin/prospects?status=${f.key}`}
                active={f.key === view}
              />
            ))}
          </div>
          <div className="lg:border-l lg:border-ink/10 lg:pl-6">
            <Stat label="Emailed" value={summary.invited} accent="var(--color-fuchsia-deep)" />
          </div>
        </div>
        <ResearchPanel batches={batches} bare />
        <InvitePanel
          ready={invCounts.ready}
          emailed={invCounts.invited}
          shortlisted={summary.shortlisted}
          previewHtml={invitePreview}
          recipients={inviteRecipients}
          bare
        />
      </section>

      {cards.length === 0 ? (
        <div className="rounded-xl bg-white p-10 text-center shadow-[var(--shadow-card)]">
          <p className="text-ink-soft">
            {view === "new"
              ? "🎉 Inbox zero — every prospect has been triaged."
              : "No prospects in this view."}
          </p>
        </div>
      ) : (
        <ProspectGrid cards={cards} viewStatus={view === "recommended" ? "all" : view} />
      )}
    </div>
  );
}
