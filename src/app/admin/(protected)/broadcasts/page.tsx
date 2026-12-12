import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { paypalStatus } from "@/lib/paypal";
import { listBroadcasts, broadcastReceiptSummaries, listTextSends } from "@/lib/broadcast-data";
import { getActiveCycle, getDecisionGroups } from "@/lib/admin-data";
import { getScheduledSends } from "@/lib/scheduled-sends";
import { ScheduledSends } from "@/components/admin/scheduled-sends";
import { SectionTabs } from "@/components/admin/section-tabs";
import { CancelBroadcastButton } from "@/components/admin/cancel-broadcast-button";
import { DeleteDraftButton } from "@/components/admin/delete-draft-button";
import { SendToOthersButton } from "@/components/admin/send-to-others-button";
import { ButtonLink } from "@/components/ui/button";
import { ClockIcon, CheckCircleIcon, DraftIcon, SendingIcon } from "@/components/icons";
import type { ComponentType } from "react";

export const metadata: Metadata = { title: "Email", robots: { index: false } };
export const dynamic = "force-dynamic";

const SEGMENT_LABEL: Record<string, string> = {
  all: "Everyone",
  artists: "Artists",
  non_artists: "Non-artists",
  accepted: "Accepted artists",
  waitlisted: "Waitlisted",
  applicants: "All applicants",
  survey_pending: "Accepted, haven’t answered the survey",
};

const STATUS_PILL: Record<string, { cls: string; label: string; Icon: ComponentType<{ size?: number; "aria-hidden"?: boolean }> }> = {
  draft: { cls: "bg-cream text-ink-soft", label: "Draft", Icon: DraftIcon },
  scheduled: { cls: "bg-sky-soft text-sky-deep", label: "Scheduled", Icon: ClockIcon },
  sending: { cls: "bg-cream text-ink-soft", label: "Sending", Icon: SendingIcon },
  sent: { cls: "bg-fern-soft text-fern-deep", label: "Sent", Icon: CheckCircleIcon },
};

function StatBit({
  n,
  label,
  pct,
  color,
}: {
  n: number;
  label: string;
  pct?: number | null;
  color: string;
}) {
  return (
    <span className={`font-semibold ${color}`}>
      {n} <span className="font-normal text-ink-soft">{label}</span>
      {pct != null && <span className="font-normal text-ink-soft/70"> ({pct}%)</span>}
    </span>
  );
}

function DecisionCard({
  href,
  title,
  total,
  notified,
  accent,
}: {
  href: string;
  title: string;
  total: number;
  notified: number;
  accent: string;
}) {
  return (
    <Link
      href={href}
      className="block rounded-xl bg-white p-5 shadow-[var(--shadow-card)] transition-transform hover:-translate-y-0.5"
    >
      <div className="flex items-baseline justify-between">
        <h3 className="font-display text-lg font-extrabold">{title}</h3>
        <span className="font-display text-3xl font-extrabold tabular-nums" style={{ color: accent }}>
          {total}
        </span>
      </div>
      <p className="mt-3 text-sm font-semibold">
        {notified === 0 ? (
          <span className="text-tangerine-deep">None notified yet →</span>
        ) : notified < total ? (
          <span className="text-tangerine-deep">
            {total - notified} still to notify →
          </span>
        ) : (
          <span className="text-fern-deep">All {total} notified ✓</span>
        )}
      </p>
    </Link>
  );
}

export default async function EmailHubPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; group?: string; invoicing?: string }>;
}) {
  const sp = await searchParams;
  const sentCount = Number(sp.sent);
  const sentLabel: Record<string, string> = {
    accepted: "acceptance",
    nonprofit: "non-profit acceptance",
    waitlist: "waitlist",
  };
  await requireAdmin();
  const [broadcasts, cycle, textSends, scheduled, receipts, paypal] = await Promise.all([
    listBroadcasts(),
    getActiveCycle(),
    listTextSends(),
    getScheduledSends(),
    broadcastReceiptSummaries(),
    paypalStatus(),
  ]);

  const groups = cycle ? await getDecisionGroups(cycle.id) : null;
  const totalToNotify = groups
    ? groups.accepted.total - groups.accepted.notified +
      (groups.nonprofit.total - groups.nonprofit.notified) +
      (groups.waitlist.total - groups.waitlist.notified) +
      (groups.rejected.total - groups.rejected.notified)
    : 0;
  const hasDecisions =
    !!groups && groups.accepted.total + groups.nonprofit.total + groups.waitlist.total + groups.rejected.total > 0;
  const yq = cycle ? `?year=${cycle.year}` : "";

  const decisionsPanel = hasDecisions && groups && (
    <>
      {totalToNotify > 0 ? (
        <section>
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-extrabold">Send decisions</h2>
              <p className="mt-1 text-sm text-ink-soft">
                {cycle?.name} — applicants are waiting to hear back. You&apos;ll review the full list
                and votes before anything sends.
              </p>
            </div>
            <span className="rounded-full bg-tangerine px-3 py-1 text-sm font-bold text-white">
              {totalToNotify} to notify
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <DecisionCard href={`/admin/decisions/accepted${yq}`} title="Accepted" total={groups.accepted.total} notified={groups.accepted.notified} accent="var(--color-fern-deep)" />
            <DecisionCard href={`/admin/decisions/nonprofit${yq}`} title="Non-profits" total={groups.nonprofit.total} notified={groups.nonprofit.notified} accent="var(--color-sky-deep)" />
            <DecisionCard href={`/admin/decisions/waitlist${yq}`} title="Waitlist" total={groups.waitlist.total} notified={groups.waitlist.notified} accent="var(--color-tangerine)" />
            <DecisionCard href={`/admin/decisions/rejected${yq}`} title="Rejected" total={groups.rejected.total} notified={groups.rejected.notified} accent="var(--color-poppy-deep)" />
          </div>
        </section>
      ) : (
        <section className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-fern-soft px-5 py-3 text-sm">
          <span className="font-semibold text-fern-deep">
            ✓ All decisions sent — {groups.accepted.total} accepted, {groups.nonprofit.total} non-profit,{" "}
            {groups.waitlist.total} waitlisted,{" "}
            {groups.rejected.total} rejected notified.
          </span>
          <Link href={`/admin/decisions/accepted${yq}`} className="font-semibold link">
            Review
          </Link>
        </section>
      )}
    </>
  );

  const emailTable = (
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-display text-xl font-extrabold">Email</h2>
        <ButtonLink href="/admin/broadcasts/new" variant="create" size="sm">
          + New email
        </ButtonLink>
      </div>

      {broadcasts.length === 0 ? (
        <div className="rounded-xl bg-white p-10 text-center shadow-[var(--shadow-card)]">
          <p className="text-ink-soft">No emails yet. Compose your first announcement.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl bg-white shadow-[var(--shadow-card)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-ink/10 text-xs uppercase tracking-wide text-ink-soft">
                  <th className="px-5 py-4 font-semibold">Subject</th>
                  <th className="px-5 py-4 font-semibold">Recipients</th>
                  <th className="px-5 py-4 font-semibold">When</th>
                  <th className="px-5 py-4 font-semibold">Status</th>
                  <th className="px-5 py-4 font-semibold sr-only">Actions</th>
                </tr>
              </thead>
              <tbody>
                {broadcasts.map((b) => {
                  const st = STATUS_PILL[b.status] ?? STATUS_PILL.draft;
                  const href =
                    b.status === "draft"
                      ? `/admin/broadcasts/new?draft=${b.id}`
                      : b.status === "scheduled"
                        ? `/admin/broadcasts/new?edit=${b.id}`
                        : `/admin/broadcasts/${b.id}`;
                  const when =
                    b.status === "scheduled" && b.scheduledFor
                      ? new Date(b.scheduledFor).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })
                      : b.sentAt
                        ? new Date(b.sentAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                        : "—";
                  const rate = receipts[b.id];
                  return (
                    <tr key={b.id} className="border-b border-ink/5 align-top last:border-0">
                      <td className="px-5 py-4">
                        <Link href={href} className="font-display font-bold hover:text-fern-deep">
                          {b.name || b.subject || "Untitled draft"}
                        </Link>
                        {b.name && b.subject && (
                          <span className="mt-0.5 block text-xs text-ink-soft/70">{b.subject}</span>
                        )}
                        {b.status === "sent" &&
                          (rate ? (
                            <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                              <StatBit n={rate.opened} label="opened" pct={rate.openRate} color="text-fern-deep" />
                              <StatBit n={rate.clicked} label="clicked" color="text-teal-deep" />
                              {rate.bounced > 0 && (
                                <StatBit n={rate.bounced} label="bounced" color="text-tangerine-deep" />
                              )}
                            </span>
                          ) : (
                            <span className="mt-1 block text-xs text-ink-soft/60">Awaiting receipts…</span>
                          ))}
                      </td>
                      <td className="px-5 py-4 text-ink-soft">
                        {SEGMENT_LABEL[b.segment] ?? b.segment}
                        {b.status !== "draft" && (
                          <span className="block text-xs">{b.recipientCount} recipients</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-ink-soft">{when}</td>
                      <td className="px-5 py-4">
                        <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold ${st.cls}`}>
                          <st.Icon size={12} aria-hidden />
                          {st.label}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        {b.status === "scheduled" && (
                          <div className="flex items-center justify-end gap-3">
                            <Link href={`/admin/broadcasts/new?edit=${b.id}`} className="link whitespace-nowrap text-sm font-semibold">
                              Edit
                            </Link>
                            <CancelBroadcastButton id={b.id} />
                          </div>
                        )}
                        {b.status === "draft" && <DeleteDraftButton id={b.id} />}
                        {b.status === "sent" && <SendToOthersButton broadcastId={b.id} />}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );

  // Decisions live at the top of the Email tab — the first thing to handle when
  // applicants are waiting, above the announcement list.
  const emailPanel = (
    <div className="space-y-8">
      {decisionsPanel}
      {emailTable}
    </div>
  );

  const textPanel = (
    <section>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-extrabold">Text messages</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Event-day heads-ups (load-in time, weather, reminders) sent straight to phones via SMS.
          </p>
        </div>
        <ButtonLink href="/admin/broadcasts/text/new" variant="create" size="sm">
          + New text
        </ButtonLink>
      </div>

      {textSends.length === 0 ? (
        <div className="rounded-xl bg-white p-10 text-center shadow-[var(--shadow-card)]">
          <p className="text-ink-soft">No texts sent yet.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl bg-white shadow-[var(--shadow-card)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-ink/10 text-xs uppercase tracking-wide text-ink-soft">
                  <th className="px-5 py-4 font-semibold">Message</th>
                  <th className="px-5 py-4 font-semibold">Recipients</th>
                  <th className="px-5 py-4 font-semibold">When</th>
                  <th className="px-5 py-4 font-semibold">Delivered</th>
                </tr>
              </thead>
              <tbody>
                {textSends.map((t) => (
                  <tr key={t.id} className="border-b border-ink/5 align-top last:border-0">
                    <td className="px-5 py-4">
                      <p className="line-clamp-2 max-w-md font-display font-bold">{t.message}</p>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-ink-soft">
                      {t.recipientCount} {t.recipientCount === 1 ? "phone" : "phones"}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-ink-soft">
                      {new Date(t.createdAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4">
                      <span className="font-semibold text-fern-deep">{t.sentCount} sent</span>
                      {t.failedCount > 0 && (
                        <span className="ml-2 text-tangerine-deep">{t.failedCount} failed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );

  const tabs = [
    { id: "email", label: "Email", badge: totalToNotify || undefined, content: emailPanel },
    { id: "text", label: "Text", content: textPanel },
    { id: "scheduled", label: "Automations", content: <ScheduledSends data={scheduled} /> },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold">Email &amp; Text</h1>
        <p className="mt-1 text-ink-soft">Decisions, announcements, and event-day texts.</p>
      </div>

      {paypal.state === "connected" && paypal.mode === "live" ? (
        <p className="text-sm text-ink-soft">
          <span className="font-semibold text-fern-deep">PayPal: live and connected.</span>
          {!paypal.webhook && " The payment webhook ID is missing, so payments won't be marked paid automatically."}
        </p>
      ) : (
        <div role="alert" className="rounded-xl bg-poppy-soft px-5 py-3.5 text-sm text-poppy-deep">
          <p className="font-semibold">
            {paypal.state === "sandbox-in-production"
              ? "PayPal is in sandbox (test) mode, so booth-fee invoicing is switched off. Set PAYPAL_ENV to live with live keys."
              : paypal.state === "missing-keys"
                ? "PayPal keys aren't set, so booth-fee invoicing is switched off."
                : paypal.state === "auth-failed"
                  ? `PayPal rejected the ${paypal.mode} keys. Check the client ID and secret.`
                  : "PayPal is in sandbox (test) mode. Invoices won't reach anyone."}
          </p>
        </div>
      )}

      {Number.isFinite(sentCount) && sentCount > 0 && sp.group && sentLabel[sp.group] && (
        <div role="status" className="rounded-xl bg-fern-soft px-5 py-3.5 text-sm">
          <p className="font-semibold text-fern-deep">
            ✓ Sent {sentCount} {sentLabel[sp.group]} email{sentCount === 1 ? "" : "s"}.
          </p>
          {sp.invoicing === "1" && (
            <p className="mt-0.5 text-ink-soft">
              Booth-fee invoices are being created in PayPal in the background — about a minute for everyone. When
              they&apos;re done, it&apos;s noted in{" "}
              <Link href="/admin/activity" className="font-semibold link">
                Activity
              </Link>
              .
            </p>
          )}
        </div>
      )}

      <SectionTabs tabs={tabs} initial="email" />
    </div>
  );
}
