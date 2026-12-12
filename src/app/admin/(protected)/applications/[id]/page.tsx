import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getApplication,
  getJurors,
  getArtistForApplication,
  getParticipationHistory,
  getEmailComms,
  getAdjacentApplications,
  tally,
} from "@/lib/admin-data";
import { getSessionUser } from "@/lib/admin-auth";
import { displayStatus } from "@/lib/applications";
import { currentCategory } from "@/lib/mediums";
import { StatusBadge, BoothFeeBadge, VoteTally, VOTE_STATES, type VoteValue } from "@/components/admin/badges";
import {
  VoteButtons,
  CommentBox,
  DecisionControls,
  BoothFeePaidToggle,
  PublishControls,
  SendArtistLinkButton,
  DeleteApplicationButton,
} from "@/components/admin/controls";
import { PhotoGallery } from "@/components/admin/photo-gallery";
import { BoothFeeInvoice } from "@/components/admin/booth-fee-invoice";
import { AcceptanceEmailButton } from "@/components/admin/acceptance-email-button";
import { SetupEmailButton } from "@/components/admin/setup-email-button";
import { EmailEditor } from "@/components/admin/email-editor";
import { UserAvatar } from "@/components/admin/user-avatar";
import { setupEmailSentAt } from "@/lib/setup-email-status";
import { NonprofitToggle } from "@/components/admin/nonprofit-toggle";
import { isNonprofitCategory } from "@/lib/nonprofit";
import { Card } from "@/components/ui/card";
import { paypalConfigured } from "@/lib/paypal";
import { BackIcon, ExternalIcon, ArrowRightIcon } from "@/components/icons";
import { buttonClasses } from "@/components/ui/button";
import { getSurveyResponse } from "@/lib/survey-data";
import { SurveyAnswers } from "@/components/admin/survey-answers";
import type { Answers } from "@/lib/survey";

export const metadata: Metadata = { title: "Application", robots: { index: false } };
export const dynamic = "force-dynamic";

const RECEIPT_COLOR: Record<string, string> = {
  sent: "var(--color-ink-soft)",
  delivered: "var(--color-sky)",
  opened: "var(--color-fern-deep)",
  clicked: "var(--color-teal)",
  bounced: "var(--color-poppy)",
  complained: "var(--color-poppy)",
  failed: "var(--color-poppy)",
};

// Legacy "rejected" years read as waitlisted (see displayStatus).
const HISTORY_LABEL: Record<string, string> = {
  accepted: "Accepted",
  waitlisted: "Waitlisted",
  rejected: "Rejected",
  canceled: "Canceled",
  submitted: "Applied",
  under_review: "Applied",
};
const HISTORY_COLOR: Record<string, string> = {
  accepted: "var(--color-fern-deep)",
  waitlisted: "var(--color-tangerine-deep)",
  rejected: "var(--color-poppy-deep)",
  canceled: "var(--color-ink-soft)",
  submitted: "var(--color-ink)",
  under_review: "var(--color-sky-deep)",
};


export default async function ApplicationDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const appId = Number(id);
  if (!Number.isFinite(appId)) notFound();

  const [app, jurors, me] = await Promise.all([getApplication(appId), getJurors(), getSessionUser()]);
  if (!app) notFound();

  const [artistProfile, history, comms, nav, setupSentAt, survey] = await Promise.all([
    getArtistForApplication(appId),
    getParticipationHistory(app.email, app.name, appId),
    getEmailComms(app.email, app),
    getAdjacentApplications(appId),
    setupEmailSentAt(app),
    getSurveyResponse(appId),
  ]);
  // Email history, plus the setup-details email (tracked outside Resend broadcasts).
  const emails = setupSentAt
    ? [...comms, { label: "Setup details email", sentAt: setupSentAt, status: "sent", statusAt: null }].sort(
        (a, b) => (b.sentAt?.getTime() ?? 0) - (a.sentAt?.getTime() ?? 0),
      )
    : comms;

  // Heading shows only the category; the artist's own words for their medium
  // go under About the work.
  const category = app.mediumCategory ? currentCategory(app.mediumCategory) : null;
  const mediumWords = app.medium?.trim().replace(/[\s,;&/-]+$/, "") || null;

  const meEmail = me?.email?.toLowerCase();
  const myVote = app.votes.find((v) => v.user.email.toLowerCase() === meEmail)?.value;
  const voteByUser = new Map(app.votes.map((v) => [v.user.id, v.value]));
  // Every vote in the tally gets a row: "Me" first, then the judges, then anyone
  // else who voted here (admins vote too — their votes used to count in the
  // tally without appearing in the list, which confused the jury).
  const otherVoters = [...jurors, ...app.votes.map((v) => v.user)]
    .filter((u, i, all) => all.findIndex((x) => x.id === u.id) === i)
    .filter((u) => u.email.toLowerCase() !== meEmail);
  const voteRows = [
    { key: "me", label: "Me", isMe: true, vote: myVote },
    ...otherVoters.map((u) => ({ key: String(u.id), label: u.name ?? u.email, isMe: false, vote: voteByUser.get(u.id) })),
  ];
  const isAdmin = me?.role === "admin";

  // Artists added last minute have no real application: show what they put on
  // their artist page (live content first, else their submitted draft).
  const pageDraft = artistProfile?.pendingContent ?? null;
  const pagePhotos =
    artistProfile && artistProfile.photos.length > 0
      ? artistProfile.photos
      : (pageDraft?.photoUrls ?? []).map((url, i) => ({ id: -(i + 1), url }));
  const photosFromPage = app.photos.length === 0 && pagePhotos.length > 0;
  const photos = photosFromPage ? pagePhotos : app.photos;
  const pageWords = [
    artistProfile?.statement || pageDraft?.statement,
    artistProfile?.bio || pageDraft?.bio,
  ].filter((s): s is string => !!s?.trim());
  const wordsFromPage = !app.description?.trim() && pageWords.length > 0;
  const website = app.website || artistProfile?.website || pageDraft?.website || null;

  const appSocials = (app.socials ?? {}) as Record<string, string>;
  const socials = Object.values(appSocials).some((v) => v?.trim())
    ? appSocials
    : ((artistProfile?.socials as Record<string, string> | null) ?? pageDraft?.socials ?? {});
  const socialLinks = Object.entries(socials)
    .filter(([, v]) => v && v.trim())
    .map(([key, v]) => ({ key, url: socialUrl(key, v) }));

  return (
    <div>
      <div>
        <Link href="/admin" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-fern-deep">
          <BackIcon size={16} aria-hidden />
          All applications
        </Link>
      </div>

      {/* Header: the name/medium/history block flexes and wraps internally, while
          the prev/next nav is shrink-0 and right-anchored, so the buttons stay in
          the same top-right spot on every application (judges click them a lot;
          a long history row used to push them onto a new line at the left). */}
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4 sm:flex-nowrap">
        <div className="min-w-0 flex-1">
          {/* Name on its own line; one quiet line under it: status and the
              category the work is filed under. */}
          <h1 className="text-3xl font-extrabold">{app.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <StatusBadge status={displayStatus(app.status, app.cycle.year)} />
            {category && <span className="text-base text-ink-soft">{category}</span>}
          </div>
          {history.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
                History:
              </span>
              {history.map(({ year, status: raw }) => ({ year, status: displayStatus(raw, year) })).map((h) => (
                <span
                  key={h.year}
                  className="rounded-full bg-cream px-2.5 py-0.5 text-xs font-semibold text-ink-soft"
                >
                  {h.year} ·{" "}
                  <span style={{ color: HISTORY_COLOR[h.status] ?? "var(--color-ink-soft)" }}>
                    {HISTORY_LABEL[h.status] ?? h.status}
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>

        {nav && (
          <div className="ml-auto flex shrink-0 items-center gap-2 text-sm">
            <span className="tabular-nums text-ink-soft">
              {nav.position} of {nav.total}
            </span>
            {nav.prevId ? (
              <Link href={`/admin/applications/${nav.prevId}`} className={buttonClasses({ variant: "secondary", size: "sm" })}>
                <BackIcon size={15} aria-hidden /> Prev
              </Link>
            ) : (
              <span className={buttonClasses({ variant: "secondary", size: "sm", className: "pointer-events-none opacity-40" })}>
                <BackIcon size={15} aria-hidden /> Prev
              </span>
            )}
            {nav.nextId ? (
              <Link href={`/admin/applications/${nav.nextId}`} className={buttonClasses({ variant: "secondary", size: "sm" })}>
                Next <ArrowRightIcon size={15} aria-hidden />
              </Link>
            ) : (
              <span className={buttonClasses({ variant: "secondary", size: "sm", className: "pointer-events-none opacity-40" })}>
                Next <ArrowRightIcon size={15} aria-hidden />
              </span>
            )}
          </div>
        )}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]">
        {/* Main column */}
        <div className="space-y-8">
          {/* Photos (click to enlarge), about the work, artist details, and jury
              notes: one surface split by rules. */}
          <div className="rounded-xl bg-white p-6 shadow-[var(--shadow-card)]">
            {photos.length > 0 && (
              <>
                <PhotoGallery photos={photos} />
                {photosFromPage && artistProfile && (
                  <p className="mt-2 text-xs text-ink-soft">
                    From their artist page. The first photo is the cover used for social images.{" "}
                    <Link href={`/admin/artists/${artistProfile.id}`} className="font-semibold link">
                      Change cover
                    </Link>
                  </p>
                )}
                <hr className="my-6 border-ink/10" />
              </>
            )}
            <h2 className="font-display text-sm font-bold uppercase tracking-wide text-ink-soft">
              About the work
            </h2>
            {mediumWords && (
              <p className="mt-2 text-sm">
                <span className="font-semibold text-ink-soft">Medium:</span> {mediumWords}
              </p>
            )}
            {wordsFromPage ? (
              <>
                {pageWords.map((w, i) => (
                  <p key={i} className="mt-2 whitespace-pre-line leading-relaxed">
                    {w}
                  </p>
                ))}
                <p className="mt-2 text-xs text-ink-soft">From their artist page.</p>
              </>
            ) : (
              <p className="mt-2 whitespace-pre-line leading-relaxed">{app.description}</p>
            )}

            <hr className="my-6 border-ink/10" />

            <h2 className="font-display text-sm font-bold uppercase tracking-wide text-ink-soft">
              Artist details
            </h2>
            <dl className="mt-4 divide-y divide-ink/5">
              {app.businessName && <DetailRow label="Business">{app.businessName}</DetailRow>}
              <DetailRow label="Email">
                <EmailEditor applicationId={app.id} email={app.email} canEdit={isAdmin} />
              </DetailRow>
              <DetailRow label="Mobile">{app.phone ?? "—"}</DetailRow>
              <DetailRow label="Website">
                {website ? (
                  <a
                    href={website.startsWith("http") ? website : `https://${website}`}
                    target="_blank"
                    rel="noreferrer"
                    className="break-all link"
                  >
                    {website}
                  </a>
                ) : (
                  "—"
                )}
              </DetailRow>
              <DetailRow label="Share a booth?">
                {app.shareBooth ? `Yes${app.shareBoothWith ? ` — ${app.shareBoothWith}` : ""}` : "No"}
              </DetailRow>
              <DetailRow label="Code of Conduct">
                {app.conductAgreedAt
                  ? `Agreed ${app.conductAgreedAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" })}`
                  : "Not on record"}
              </DetailRow>
              {socialLinks.length > 0 && (
                <DetailRow label="Socials">
                  <div className="flex flex-wrap gap-2">
                    {socialLinks.map(({ key, url }) => (
                      <a
                        key={key}
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className={buttonClasses({ variant: "secondary", size: "xs", pill: true, className: "capitalize" })}
                      >
                        {key}
                        <ExternalIcon size={13} aria-hidden />
                      </a>
                    ))}
                  </div>
                </DetailRow>
              )}
            </dl>

            <hr className="my-6 border-ink/10" />

            <h2 className="font-display text-sm font-bold uppercase tracking-wide text-ink-soft">
              Jury notes{app.comments.length > 0 && ` (${app.comments.length})`}
            </h2>
            <ul className="mt-3 divide-y divide-ink/10">
              {app.comments.map((c) => (
                <li key={c.id} className="flex gap-3 py-3">
                  <UserAvatar email={c.user.email} size={32} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="truncate font-display font-bold">{c.user.name ?? c.user.email}</span>
                      <span className="shrink-0 text-xs text-ink-soft">{new Date(c.createdAt).toLocaleDateString()}</span>
                    </div>
                    <p className="mt-0.5 whitespace-pre-line text-sm text-ink-soft">{c.body}</p>
                  </div>
                </li>
              ))}
              {app.comments.length === 0 && (
                <li className="text-sm text-ink-soft">No notes yet. Start the conversation.</li>
              )}
            </ul>
            <CommentBox applicationId={app.id} />
          </div>

          {survey && me?.role === "admin" && (
            <div id="survey" className="rounded-xl bg-white p-6 shadow-[var(--shadow-card)]">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-lg font-bold">Survey answers</h2>
                <span className="text-xs text-ink-soft">
                  {new Date(survey.updatedAt).toLocaleDateString()} ·{" "}
                  <Link href="/admin/survey" className="underline hover:text-ink">
                    All answers
                  </Link>
                </span>
              </div>
              <div className="mt-4">
                <SurveyAnswers answers={survey.answers as Answers} />
              </div>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <aside className="space-y-6">
          {/* Voting + decision, one box split by rules. */}
          <Card>
            <h2 className="font-display text-sm font-bold uppercase tracking-wide text-ink-soft">Your vote</h2>
            <div className="mt-3">
              <VoteButtons applicationId={app.id} myVote={myVote} />
            </div>

            <hr className="my-5 border-ink/10" />

            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold uppercase tracking-wide text-ink-soft">Jury votes</h2>
              <VoteTally tally={tally(app.votes)} />
            </div>
            <ul className="mt-4 space-y-2 border-t border-ink/5 pt-4">
              {voteRows.map((r) => {
                const s = r.vote ? VOTE_STATES[r.vote as VoteValue] : null;
                return (
                  <li key={r.key} className="flex items-center justify-between text-sm">
                    <span className={r.isMe ? "font-semibold" : undefined}>
                      {r.label}
                      {r.isMe && !s && <span className="ml-1.5 font-normal text-ink-soft">(not voted yet)</span>}
                    </span>
                    {s ? (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-bold"
                        style={{ backgroundColor: `${s.hue}1a`, color: s.text }}
                      >
                        <s.Icon size={14} aria-hidden />
                        {s.label}
                      </span>
                    ) : (
                      <span className="text-ink-soft/40">—</span>
                    )}
                  </li>
                );
              })}
            </ul>

            {isAdmin && (
              <>
                <hr className="my-5 border-ink/10" />
                <DecisionControls applicationId={app.id} status={displayStatus(app.status, app.cycle.year)} />
              </>
            )}

          {/* Booth fee + emails share the vote card, set apart by a hairline and extra space. */}
          {isAdmin && (
            <>
              <hr className="-mx-5 my-8 border-ink/10" />
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-display text-sm font-bold uppercase tracking-wide text-ink-soft">Booth fee</h2>
                <BoothFeeBadge paid={app.boothFeePaid} status={app.status} waived={isNonprofitCategory(app.mediumCategory)} />
              </div>
              <NonprofitToggle applicationId={app.id} on={isNonprofitCategory(app.mediumCategory)} />
              {isNonprofitCategory(app.mediumCategory) ? (
                <p className="mt-3 text-sm text-ink-soft">
                  Non-profit booths are free. No invoice or payment reminders will be sent.
                </p>
              ) : (
                <>
                  <div className="mt-4">
                    <BoothFeePaidToggle applicationId={app.id} status={app.status} paid={app.boothFeePaid} />
                  </div>
                  <div className="mt-5">
                    <BoothFeeInvoice
                      applicationId={app.id}
                      status={app.status}
                      paid={app.boothFeePaid}
                      invoiceId={app.paypalInvoiceId}
                      invoiceUrl={app.paypalInvoiceUrl}
                      invoicedAt={app.boothFeeInvoicedAt ? new Date(app.boothFeeInvoicedAt).toISOString() : null}
                      configured={paypalConfigured()}
                      email={app.email}
                    />
                  </div>
                </>
              )}

              <div className="mt-5 border-t border-ink/10 pt-5">
                <h2 className="font-display text-sm font-bold uppercase tracking-wide text-ink-soft">Emails</h2>
                {app.status === "accepted" && (!app.decisionSentAt || !setupSentAt) && (
                  <div className="mt-3 space-y-2">
                    {!app.decisionSentAt && <AcceptanceEmailButton applicationId={app.id} />}
                    {!setupSentAt && <SetupEmailButton applicationId={app.id} />}
                  </div>
                )}
                {/* Resend either one, e.g. after the artist asks us to use a new address. */}
                {app.status === "accepted" && (app.decisionSentAt || setupSentAt) && (
                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
                    {app.decisionSentAt && <AcceptanceEmailButton applicationId={app.id} resend />}
                    {setupSentAt && <SetupEmailButton applicationId={app.id} resend />}
                  </div>
                )}
                {emails.length === 0 ? (
                  <p className="mt-2 text-sm text-ink-soft">
                    None yet. Decisions and broadcasts go out from{" "}
                    <Link href="/admin/broadcasts" className="font-semibold link">
                      Email &amp; Text
                    </Link>
                    .
                  </p>
                ) : (
                  <ul className="mt-2 divide-y divide-ink/10">
                    {emails.map((c, i) => (
                      <li key={i} className="py-2.5 text-sm">
                        <div className="font-semibold leading-snug">{c.label}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-ink-soft">
                          <span>{c.sentAt ? new Date(c.sentAt).toLocaleDateString() : "—"}</span>
                          <span aria-hidden>·</span>
                          <span
                            className="font-bold capitalize"
                            style={{ color: RECEIPT_COLOR[c.status] ?? "var(--color-ink)" }}
                          >
                            {c.status}
                          </span>
                          {c.statusAt && c.status !== "sent" && (
                            <span>{new Date(c.statusAt).toLocaleDateString()}</span>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
          </Card>

          {isAdmin && app.status === "accepted" && (
            <Card>
              <h2 className="font-display text-sm font-bold uppercase tracking-wide text-ink-soft">Artist page</h2>
              <div className="mt-3">
                <SendArtistLinkButton email={app.email} />
                <p className="mt-2 text-xs text-ink-soft/70">
                  Sends a magic link so the artist builds their own page — you review before it goes
                  live. Or publish directly from their application:
                </p>
              </div>
              <hr className="my-5 border-ink/10" />
              <PublishControls
                applicationId={app.id}
                published={artistProfile?.published ?? false}
                slug={artistProfile?.slug}
              />
            </Card>
          )}

          {isAdmin && (
            <Card>
              <h2 className="mb-3 font-display text-sm font-bold uppercase tracking-wide text-poppy-deep">
                Danger zone
              </h2>
              <DeleteApplicationButton applicationId={app.id} name={app.name} />
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}

function socialUrl(platform: string, value: string) {
  const v = value.trim();
  if (/^https?:\/\//i.test(v)) return v;
  const handle = v.replace(/^@/, "");
  const bases: Record<string, string> = {
    instagram: "https://instagram.com/",
    facebook: "https://facebook.com/",
    tiktok: "https://tiktok.com/@",
    etsy: "https://etsy.com/shop/",
  };
  if (bases[platform]) return bases[platform] + handle;
  return `https://${v}`;
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-2.5 first:pt-0 last:pb-0">
      <dt className="text-xs font-semibold uppercase tracking-wide text-ink-soft">{label}</dt>
      <dd className="min-w-0 text-right font-medium">{children}</dd>
    </div>
  );
}
