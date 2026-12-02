import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin-auth";
import { listSubscribers } from "@/lib/broadcast-data";
import { SubscribersTable, type SubRow } from "@/components/admin/subscribers-table";

export const metadata: Metadata = { title: "Subscribers", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function SubscribersPage() {
  await requireAdmin();
  const subs = await listSubscribers();

  const rows: SubRow[] = subs.map((s) => ({
    id: s.id,
    email: s.email,
    name: s.name,
    isArtist: s.isArtist,
    status: s.status,
    source: s.source,
    createdAt: s.createdAt.toISOString(),
    // Real opt-in date — confirmedAt carries the historical MailChimp subscribe
    // date; fall back to when the row was created.
    subscribedAt: (s.confirmedAt ?? s.createdAt).toISOString(),
  }));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold">Subscribers</h1>
        <p className="mt-1 text-ink-soft">The market&apos;s mailing list.</p>
      </div>
      <SubscribersTable rows={rows} />
    </div>
  );
}
