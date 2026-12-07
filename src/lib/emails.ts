import { resend, EMAIL_FROM } from "@/lib/resend-client";
import { formatUsd } from "@/lib/money";
import { site } from "@/lib/site";
import { emailShell as wrap } from "@/lib/email-shell";

/** Confirmation that an artist's application was received. Best-effort. */
/**
 * Did an email actually go out? Resend returns `{ data, error: null }` on
 * success, so checking `"error" in res` is always true; check the value. Our
 * own senders return `{ skipped }` (email not configured) or `{ error: true }`.
 */
export function emailSent(res: unknown): boolean {
  if (!res || typeof res !== "object") return false;
  if ("skipped" in res) return false;
  return !("error" in res && (res as { error: unknown }).error);
}

export async function sendApplicationReceived(to: string, name: string) {
  if (!resend) {
    console.warn("[emails] RESEND not configured; skipping application-received email");
    return { skipped: true };
  }
  const inner = `
    <h1 style="margin:0 0 12px;font-size:24px">Thanks, ${escapeHtml(name)}! 🎉</h1>
    <p style="margin:0 0 14px;line-height:1.6">
      We've received your application for the ${site.event.year} ${site.name}. Every application is
      reviewed by our jury, and we'll email you with a decision on ${site.applications.decisionLabel}.
    </p>
    <p style="margin:0 0 14px;line-height:1.6">
      In the meantime, keep an eye on your inbox — and thank you for making beautiful things.
    </p>
    <p style="margin:0;line-height:1.6">Warmly,<br/>The ${site.name} team</p>`;
  try {
    const res = await resend.emails.send({
      from: EMAIL_FROM,
      to,
      subject: `We received your ${site.name} application`,
      html: wrap(inner),
    });
    // The Resend SDK reports failures in the response rather than throwing.
    if (res.error) console.error("[emails] application-received rejected by Resend:", to, res.error);
    return res;
  } catch (e) {
    console.error("[emails] failed to send application-received:", e);
    return { error: true };
  }
}

/** Alert admins that an artist submitted page changes to review. Best-effort. */
export async function sendArtistReviewAlert(to: string[], artistName: string) {
  if (!resend || to.length === 0) return { skipped: true };
  const url = `${site.url}/admin/artists`;
  const inner = `
    <h1 style="margin:0 0 12px;font-size:22px">A page is ready to review</h1>
    <p style="margin:0 0 14px;line-height:1.6">
      <strong>${escapeHtml(artistName)}</strong> just submitted changes to their public artist page.
      Review and approve before it goes live.
    </p>
    <p style="margin:0;line-height:1.6">
      <a href="${url}" style="color:#17a898;text-decoration:none;font-weight:700">Review in the admin →</a>
    </p>`;
  try {
    return await resend.emails.send({
      from: EMAIL_FROM,
      to,
      subject: `Review needed: ${artistName} updated their artist page`,
      html: wrap(inner),
    });
  } catch (e) {
    console.error("[emails] failed to send artist-review alert:", e);
    return { error: true };
  }
}

/** Celebrate an artist whose page just went live; point them to share tools. */
export async function sendArtistPageLive(to: string, name: string, slug: string) {
  if (!resend) return { skipped: true as const };
  const liveUrl = `${site.url}/artists/${slug}`;
  const inner = `
    <h1 style="margin:0 0 12px;font-size:24px">Your page is live! 🎉</h1>
    <p style="margin:0 0 14px;line-height:1.6">Hi ${escapeHtml(name)}, your artist page is now published on the
      ${site.event.year} ${site.name} site. Take a look:</p>
    <p style="margin:0 0 18px"><a href="${liveUrl}" style="color:#17a898;text-decoration:none;font-weight:700">${liveUrl}</a></p>
    <p style="margin:0 0 14px;line-height:1.6">Next, help shoppers find you: your <strong>artist hub</strong> has
      ready-made graphics and captions to post on Instagram and Facebook, plus everything you'll need for
      event day — booth layout, setup times, and the Big City Bread menu.</p>
    <p style="margin:0 0 18px"><a href="${site.url}/artist" style="display:inline-block;background:#3f7d22;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:700">Open your artist hub →</a></p>
    <p style="margin:0;font-size:13px;color:#6b6b6b;line-height:1.6">Log in with this email address — the link is one-time, no password needed. Tag ${site.social.instagram} in your posts and we'll reshare you.</p>`;
  try {
    return await resend.emails.send({
      from: EMAIL_FROM,
      to,
      subject: `🎉 Your ${site.name} page is live`,
      html: wrap(inner),
    });
  } catch (e) {
    console.error("[emails] failed to send page-live email:", e);
    return { error: true as const };
  }
}

/**
 * Ask an artist to revise their submitted page before we publish it. The note
 * is the admin's own words, sent verbatim; it also shows in their hub.
 */
export async function sendArtistChangesRequested(
  to: string,
  name: string,
  note: string,
  { live = false }: { live?: boolean } = {},
) {
  if (!resend) return { skipped: true as const };
  const noteHtml = escapeHtml(note).replace(/\n/g, "<br>");
  const intro = live
    ? `Hi ${escapeHtml(name)}, thanks for building your artist page for the ${site.event.year} ${site.name}. We'd like you to make a few updates to it:`
    : `Hi ${escapeHtml(name)}, thanks for submitting your artist page for the ${site.event.year} ${site.name}. Before we publish it, we'd like you to make a few changes:`;
  const footer = live
    ? "Your page stays up as it is while you work. Make the changes, then submit and we'll publish the update."
    : "Your draft is saved just as you left it. Make the changes, then submit again and we'll take another look.";
  const inner = `
    <h1 style="margin:0 0 12px;font-size:24px">${live ? "A few updates to your artist page" : "A few changes before your page goes live"}</h1>
    <p style="margin:0 0 14px;line-height:1.6">${intro}</p>
    <div style="margin:0 0 18px;padding:14px 16px;border-left:4px solid #e8833a;background:#fdf6ee;line-height:1.6">${noteHtml}</div>
    <p style="margin:0 0 18px"><a href="${site.url}/artist#edit" style="display:inline-block;background:#3f7d22;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:700">Update your page →</a></p>
    <p style="margin:0;font-size:13px;color:#6b6b6b;line-height:1.6">${footer} Log in with this email address — the link is one-time, no password needed.</p>`;
  try {
    return await resend.emails.send({
      from: EMAIL_FROM,
      to,
      subject: live ? `A few updates to your ${site.name} page` : `A few changes to your ${site.name} page`,
      html: wrap(inner),
    });
  } catch (e) {
    console.error("[emails] failed to send changes-requested email:", e);
    return { error: true as const };
  }
}

/** Nudge an accepted artist who hasn't built their page yet. Best-effort. */
export async function sendArtistPageReminder(to: string, name: string) {
  if (!resend) return { skipped: true as const };
  const inner = `
    <h1 style="margin:0 0 12px;font-size:22px">Your booth's page is waiting on you 🎨</h1>
    <p style="margin:0 0 14px;line-height:1.6">Hi ${escapeHtml(name)}, congratulations again on being accepted to the
      ${site.event.year} ${site.name}! We noticed your artist page isn't live yet.</p>
    <p style="margin:0 0 14px;line-height:1.6">It only takes a few minutes — we've pre-filled it with your
      application photos and words. Just log in, review, add any photos you like, and submit.
      A great page helps shoppers find you and plan their visit.</p>
    <p style="margin:0 0 18px"><a href="${site.url}/artist/login" style="display:inline-block;background:#3f7d22;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:700">Finish your artist page →</a></p>
    <p style="margin:0;font-size:13px;color:#6b6b6b;line-height:1.6">Log in with the email you applied with — the button sends a one-time link, no password needed.</p>`;
  try {
    return await resend.emails.send({
      from: EMAIL_FROM,
      to,
      subject: `Don't forget to set up your ${site.name} artist page`,
      html: wrap(inner),
    });
  } catch (e) {
    console.error("[emails] failed to send artist-page reminder:", e);
    return { error: true as const };
  }
}

/** "October 31": the booth-fee due date, same every year. */
export function boothFeeDueLabel(): string {
  const { month, day } = site.applications.boothFeeDue;
  return `${new Date(Date.UTC(2000, month - 1, day)).toLocaleString("en-US", { month: "long", timeZone: "UTC" })} ${day}`;
}

/**
 * Nudge an accepted artist whose booth fee is still unpaid, linking the
 * invoice. `when` picks the scheduled copy (due date / day after, approved by
 * Aarron Oct 2026); without it, the general reminder (admin's manual button).
 */
export async function sendBoothFeeReminder(
  to: string,
  name: string,
  amount: number,
  invoiceUrl: string | null,
  when?: "due" | "overdue",
) {
  if (!resend) return { skipped: true as const };
  const fee = formatUsd(amount);
  const dueLabel = boothFeeDueLabel();
  const payButton = invoiceUrl
    ? `<p style="margin:0 0 18px"><a href="${invoiceUrl}" style="display:inline-block;background:#d21c96;color:#fff;text-decoration:none;padding:12px 26px;border-radius:8px;font-weight:700">Pay your ${fee} booth fee →</a></p>`
    : `<p style="margin:0 0 14px;line-height:1.6">Look for the PayPal invoice in your inbox (check spam too) and follow the Pay Now button.</p>`;
  const copy =
    when === "due"
      ? {
          subject: `Your ${site.name} booth fee is due today`,
          heading: "A quick reminder: your booth fee is due today",
          text: `Hi ${escapeHtml(name)}, we're so glad you'll be at the ${site.event.year} ${site.name}!
      Your <strong>${fee} booth fee</strong> is due today, <strong>${dueLabel}</strong>, and it's still showing as unpaid.`,
        }
      : when === "overdue"
        ? {
            subject: `Your ${site.name} booth fee was due yesterday`,
            heading: "Your booth fee is past due",
            text: `Hi ${escapeHtml(name)}, your <strong>${fee} booth fee</strong> was due yesterday, <strong>${dueLabel}</strong>,
      and we haven't received it yet. Please pay as soon as you can so we can hold your space at the market.`,
          }
        : {
            subject: `Reminder: your ${site.name} booth fee`,
            heading: "A quick reminder about your booth fee",
            text: `Hi ${escapeHtml(name)}, we're so glad you'll be at the ${site.event.year} ${site.name}!
      Your <strong>${fee} booth fee</strong> is still showing as unpaid, and your space is held until it's in.`,
          };
  const inner = `
    <h1 style="margin:0 0 12px;font-size:22px">${copy.heading}</h1>
    <p style="margin:0 0 14px;line-height:1.6">${copy.text}</p>
    ${payButton}
    <p style="margin:0;font-size:13px;color:#6b6b6b;line-height:1.6">Already paid? Thank you — you can ignore this, it may have crossed in the mail.
      Questions? Just reply to this email.</p>`;
  try {
    return await resend.emails.send({
      from: EMAIL_FROM,
      to,
      subject: copy.subject,
      html: wrap(inner),
    });
  } catch (e) {
    console.error("[emails] failed to send booth-fee reminder:", e);
    return { error: true as const };
  }
}

export const CONTACT_TO = process.env.CONTACT_FORM_TO || "";

/** Event-day logistics for an accepted artist (setup, booth, what to bring). */
export type ArtistLogisticsKind = "setup" | "week";

/**
 * Setup details for accepted artists. "setup" goes out Nov 15; "week" the
 * Monday before the market, leading with who to call or text. Both list the
 * setup details from site.artistInfo, so they stay in step with the hub.
 */
export function artistLogisticsEmail(name: string, kind: ArtistLogisticsKind = "setup") {
  const setup = site.artistInfo.setup
    .map((s) => `<li style="margin:0 0 6px;line-height:1.6">${escapeHtml(s)}</li>`)
    .join("");
  const { contact } = site.artistInfo;
  const tel = `+1${contact.phone.replace(/\D/g, "")}`;
  const intro =
    kind === "week"
      ? `
    <h1 style="margin:0 0 12px;font-size:23px">See you this week! 🎄</h1>
    <p style="margin:0 0 14px;line-height:1.6">Hi ${escapeHtml(name)}, the ${site.event.year} ${site.name} is this
      ${site.event.days[0].label.split(",")[0]} and ${site.event.days[1].label.split(",")[0]}, and we can't wait to see you.</p>
    <p style="margin:0 0 16px;padding:14px 16px;background:#fbf6ea;border-radius:8px;line-height:1.6">If you have any
      questions, please call or text ${escapeHtml(contact.name)} at
      <a href="tel:${tel}" style="color:#3f7d22;font-weight:700;text-decoration:none">${escapeHtml(contact.phone)}</a>.</p>`
      : `
    <h1 style="margin:0 0 12px;font-size:23px">Getting ready for the market</h1>
    <p style="margin:0 0 14px;line-height:1.6">Hi ${escapeHtml(name)}, we can't wait to see you at the ${site.event.year}
      ${site.name}! Here's what you need for event day.</p>`;
  const inner = `${intro}
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 12px">
      <tr><td style="padding:2px 0;line-height:1.6"><strong>When:</strong> ${site.event.days[0].label} &amp; ${site.event.days[1].label}, ${site.event.timeLabel}</td></tr>
      <tr><td style="padding:2px 0;line-height:1.6"><strong>Where:</strong> ${site.location.name}, ${site.location.street}, ${site.location.city}</td></tr>
    </table>
    <p style="margin:0 0 6px;font-weight:700">Setup</p>
    <ul style="margin:0 0 14px;padding-left:20px">${setup}</ul>
    <p style="margin:0 0 14px;line-height:1.6">${escapeHtml(site.artistInfo.menuNote)}</p>
    <p style="margin:0 0 18px"><a href="${site.url}/artist" style="display:inline-block;background:#3f7d22;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:700">Open your artist hub →</a></p>
    <p style="margin:0;font-size:13px;color:#6b6b6b;line-height:1.6">Your hub always has the latest — booth layout, setup times, and the Big City Bread menu. Log in with this email address.</p>`;
  return {
    subject:
      kind === "week" ? `See you this week at the ${site.name}!` : `Event-day details for the ${site.name}`,
    html: wrap(inner),
  };
}

/** Email one accepted artist their setup details (admin's manual button). */
export async function sendArtistLogistics(to: string, name: string) {
  if (!resend) return { skipped: true as const };
  try {
    return await resend.emails.send({ from: EMAIL_FROM, to, ...artistLogisticsEmail(name, "setup") });
  } catch (e) {
    console.error("[emails] failed to send artist logistics:", e);
    return { error: true as const };
  }
}

/** Annual nudge to submit paid-ad info to NPR + The Flagpole. Best-effort. */
export async function sendNprFlagpoleReminder(to: string) {
  if (!resend) return { skipped: true as const };
  const inner = `
    <h1 style="margin:0 0 12px;font-size:22px">Time to book NPR + Flagpole ads 📻</h1>
    <p style="margin:0 0 14px;line-height:1.6">Hi Jamie — a heads-up that it's the window to submit our advertising info to
      <strong>WUGA / NPR</strong> and <strong>The Flagpole</strong> for the December ${site.event.year} ${site.name}.</p>
    <p style="margin:0 0 14px;line-height:1.6">This one has slipped past us in years before, and the deadlines fill up — please
      get our ad details over to both outlets this week. It has to be done by a person, so it's on your list. 🙌</p>
    <p style="margin:0;font-size:13px;color:#6b6b6b;line-height:1.6">You're getting this because the site sends an automatic
      reminder in the second week of November each year.</p>`;
  try {
    return await resend.emails.send({
      from: EMAIL_FROM,
      to,
      subject: `Reminder: submit NPR + Flagpole ads for the ${site.name}`,
      html: wrap(inner),
    });
  } catch (e) {
    console.error("[emails] failed to send NPR/Flagpole reminder:", e);
    return { error: true as const };
  }
}

// The judges/organizer who post to social in the run-up to the event.
// (Brent & Ryan focus on event-day logistics and are intentionally excluded.)
// Emails kept in env, not source (comma-separated in SOCIAL_POSTING_TEAM).
export const SOCIAL_POSTING_TEAM = (process.env.SOCIAL_POSTING_TEAM || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

/** Prompt the posting team to download + post artist spotlights weekly.
 *  `zipUrl` (when given) is a direct download of every artist's branded feed +
 *  story images in one zip, so there's nothing to generate by hand. */
export async function sendJudgeSocialKit(to: string[], zipUrl?: string) {
  if (!resend || to.length === 0) return { skipped: true as const };
  const hubUrl = `${site.url}/admin/social-kit`;
  const download = zipUrl
    ? `<p style="margin:0 0 8px"><a href="${zipUrl}" style="display:inline-block;background:#3f7d22;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:700">Download all spotlights (zip) →</a></p>
       <p style="margin:0 0 18px;font-size:13px;color:#6b6b6b;line-height:1.6">One zip with every artist's feed + story image. Or <a href="${hubUrl}" style="color:#17a898;font-weight:600;text-decoration:none">browse them one at a time →</a></p>`
    : `<p style="margin:0 0 18px"><a href="${hubUrl}" style="display:inline-block;background:#3f7d22;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:700">Open the social kit →</a></p>`;
  const inner = `
    <h1 style="margin:0 0 12px;font-size:22px">Time to spotlight our artists ✨</h1>
    <p style="margin:0 0 14px;line-height:1.6">Our ${site.event.year} lineup is set — let's build buzz for the
      ${site.name}! We've made ready-to-post spotlight images for every artist, so there's nothing to chase down.</p>
    <p style="margin:0 0 14px;line-height:1.6">The plan: post <strong>one artist spotlight each week</strong> leading up to
      the market (${site.event.days[0].label} &amp; ${site.event.days[1].label}) on Instagram and Facebook. Each image is
      sized for both feed and stories.</p>
    ${download}
    <p style="margin:0;font-size:13px;color:#6b6b6b;line-height:1.6">Tag ${site.social.instagram} so posts are easy to reshare.</p>`;
  try {
    return await resend.emails.send({
      from: EMAIL_FROM,
      to,
      subject: `Post an artist spotlight each week — your ${site.name} social kit`,
      html: wrap(inner),
    });
  } catch (e) {
    console.error("[emails] failed to send judge social kit:", e);
    return { error: true as const };
  }
}

/** Let an accepted artist know their ready-to-share promo images are waiting in
 *  their hub. Fires once they've built their page, or ~7 days after acceptance. */
export async function sendArtistSocialKit(to: string, name: string) {
  if (!resend) return { skipped: true as const };
  const first = (name || "").trim().split(/\s+/)[0] || "there";
  const inner = `
    <h1 style="margin:0 0 12px;font-size:23px">Your share kit is ready ✨</h1>
    <p style="margin:0 0 14px;line-height:1.6">Hi ${escapeHtml(first)}, we've made you ready-to-post images to help
      shoppers find your booth at the ${site.event.year} ${site.name} — sized for both Instagram/Facebook feed and
      stories, with your photo and the market branding built in.</p>
    <p style="margin:0 0 14px;line-height:1.6">They're in your artist hub, along with a couple of ready-made captions.
      Grab them, post, and tag ${site.social.instagram} — we'll reshare you.</p>
    <p style="margin:0 0 18px"><a href="${site.url}/artist" style="display:inline-block;background:#3f7d22;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:700">Get your share images →</a></p>
    <p style="margin:0;font-size:13px;color:#6b6b6b;line-height:1.6">Log in with this email address — one-time link, no password needed.</p>`;
  try {
    return await resend.emails.send({
      from: EMAIL_FROM,
      to,
      subject: `Your ${site.name} share kit is ready`,
      html: wrap(inner),
    });
  } catch (e) {
    console.error("[emails] failed to send artist social kit:", e);
    return { error: true as const };
  }
}

/** Forward a contact-form message to the organizer inbox. */
export async function sendContactEmail(name: string, email: string, message: string) {
  if (!resend) {
    console.warn("[emails] RESEND not configured; contact message not forwarded");
    return { skipped: true as const };
  }
  const inner = `
    <h1 style="margin:0 0 12px;font-size:22px">New message from the website</h1>
    <p style="margin:0 0 6px"><strong>Name:</strong> ${escapeHtml(name)}</p>
    <p style="margin:0 0 14px"><strong>Email:</strong> ${escapeHtml(email)}</p>
    <div style="border-top:1px solid #e6e0d2;padding-top:14px;white-space:pre-wrap;line-height:1.6">${escapeHtml(message)}</div>`;
  try {
    return await resend.emails.send({
      from: EMAIL_FROM,
      to: CONTACT_TO,
      replyTo: email,
      subject: `Contact form: ${name}`,
      html: wrap(inner),
    });
  } catch (e) {
    console.error("[emails] failed to forward contact message:", e);
    return { error: true as const };
  }
}

/** Forward a public SMS opt-in to the organizer inbox as a consent record. */
export async function sendSmsOptIn(record: {
  name: string;
  phone: string;
  consentText: string;
  when: string;
  ip: string;
}) {
  if (!resend) {
    console.warn("[emails] RESEND not configured; SMS opt-in not forwarded");
    return { skipped: true as const };
  }
  const inner = `
    <h1 style="margin:0 0 12px;font-size:22px">New SMS opt-in</h1>
    <p style="margin:0 0 6px"><strong>Name:</strong> ${escapeHtml(record.name || "—")}</p>
    <p style="margin:0 0 6px"><strong>Mobile:</strong> ${escapeHtml(record.phone)}</p>
    <p style="margin:0 0 6px"><strong>When:</strong> ${escapeHtml(record.when)}</p>
    <p style="margin:0 0 14px"><strong>IP:</strong> ${escapeHtml(record.ip)}</p>
    <div style="border-top:1px solid #e6e0d2;padding-top:14px;line-height:1.6"><strong>Consented to:</strong><br>${escapeHtml(record.consentText)}</div>`;
  try {
    return await resend.emails.send({
      from: EMAIL_FROM,
      to: CONTACT_TO || site.contactEmail,
      subject: `SMS opt-in: ${record.phone}`,
      html: wrap(inner),
    });
  } catch (e) {
    console.error("[emails] failed to forward SMS opt-in:", e);
    return { error: true as const };
  }
}

/** Send a one-time magic login link. */
export async function sendMagicLink(to: string, url: string) {
  // Always log in dev so links are testable without a verified sending domain.
  if (process.env.NODE_ENV !== "production") {
    console.log(`\n🔗 Magic link for ${to}:\n${url}\n`);
  }
  if (!resend) return { skipped: true as const };
  const inner = `
    <h1 style="margin:0 0 12px;font-size:24px">Log in to ${site.name}</h1>
    <p style="margin:0 0 16px;line-height:1.6">Click the button below to log in. This link works once and expires in 30 minutes.</p>
    <p style="margin:0 0 20px"><a href="${url}" style="display:inline-block;background:#17161b;color:#faf5ea;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:700">Log in</a></p>
    <p style="margin:0;font-size:13px;color:#6b6b6b;line-height:1.6;word-break:break-all">Or paste this link into your browser:<br/>${url}</p>`;
  try {
    return await resend.emails.send({
      from: EMAIL_FROM,
      to,
      subject: `Your login link for ${site.name}`,
      html: wrap(inner),
    });
  } catch (e) {
    console.error("[emails] failed to send magic link:", e);
    return { error: true as const };
  }
}

/** Invite a directly-added artist to complete their profile via a magic link. */
export async function sendArtistInvite(to: string, name: string, url: string) {
  if (process.env.NODE_ENV !== "production") {
    console.log(`\n🔗 Artist invite for ${to}:\n${url}\n`);
  }
  if (!resend) return { skipped: true as const };
  const first = (name || "").trim().split(/\s+/)[0] || "there";
  const inner = `
    <h1 style="margin:0 0 12px;font-size:24px">You're in the ${site.event.year} ${site.name}!</h1>
    <p style="margin:0 0 16px;line-height:1.6">Hi ${escapeHtml(first)} — we've added you to this year's market. The last step is to complete your artist profile so we can build your public page. It takes a few minutes and this link works once, expiring in 30 minutes.</p>
    <p style="margin:0 0 20px"><a href="${url}" style="display:inline-block;background:#3f7d22;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:700">Complete my profile</a></p>
    <p style="margin:0;font-size:13px;color:#6b6b6b;line-height:1.6;word-break:break-all">Or paste this link into your browser:<br/>${url}</p>`;
  try {
    return await resend.emails.send({
      from: EMAIL_FROM,
      to,
      subject: `Complete your ${site.name} artist profile`,
      html: wrap(inner),
    });
  } catch (e) {
    console.error("[emails] failed to send artist invite:", e);
    return { error: true as const };
  }
}

type Decision = "accepted" | "waitlisted" | "rejected";

const DECISION_COPY: Record<Decision, { subject: string; heading: string; body: string }> = {
  accepted: {
    subject: `You're in! ${site.name} ${site.event.year}`,
    heading: "Congratulations — you're in! 🎉",
    body: `We're delighted to welcome you to the ${site.event.year} ${site.name}. We'll follow up soon with booth details, your booth fee, and setup and logistics for the market on ${site.event.days[0].label} and ${site.event.days[1].label}. Please keep an eye on your inbox.`,
  },
  waitlisted: {
    subject: `${site.name} ${site.event.year} — waitlist`,
    heading: "You're on the waitlist",
    body: `Thank you for applying to the ${site.event.year} ${site.name}. Your work impressed the jury, and we've placed you on our waitlist. Spots do open up — if one becomes available, we'll reach out right away.`,
  },
  rejected: {
    subject: `${site.name} ${site.event.year} — application update`,
    heading: "Thank you for applying",
    body: `Thank you for applying to the ${site.event.year} ${site.name}. We received many wonderful applications this year and, after careful review, we weren't able to offer you a booth this time. We'd genuinely love for you to apply again next year.`,
  },
};

function ctaButton(href: string, label: string) {
  return `<p style="margin:0 0 18px"><a href="${href}" style="display:inline-block;background:#3f7d22;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:700">${label}</a></p>`;
}

/**
 * The accepted-artist "build your page" call-to-action, as a self-contained
 * HTML block. Shared by the single decision email and the batch decision send
 * so an accepted artist always gets the same prominent next step — log in and
 * build their page — no matter which path notified them.
 */
export function artistPageCtaBlock(to: string, opts: { nonprofit?: boolean; fresh?: boolean } = {}) {
  // Non-profits have a page too, but it's about the organization, and many
  // (added directly, not via the application) have no photos or words yet.
  if (opts.nonprofit) {
    return `<div style="margin:16px 0 0;padding:16px 18px;background:#f1f7ec;border-radius:10px">
    <p style="margin:0 0 10px;line-height:1.6"><strong>Next step — set up your page on our site.</strong>
    Shoppers can find you in our directory before the market. Log in with this email address
    (<strong>${escapeHtml(to)}</strong>), tell visitors about your organization and what they'll find at your table,
    add a few photos, and submit it for us to publish.</p>
    ${ctaButton(`${site.url}/artist/login`, "Set up your page →")}
    <p style="margin:0;font-size:13px;color:#6b6b6b;line-height:1.6">The button emails you a one-time login link — no password needed.</p>
  </div>`;
  }
  return `<div style="margin:16px 0 0;padding:16px 18px;background:#f1f7ec;border-radius:10px">
    <p style="margin:0 0 10px;line-height:1.6"><strong>Next step — build your artist page.</strong>
    ${opts.fresh ? "" : "We've started it for you with your application photos and words. "}Log in with this email address
    (<strong>${escapeHtml(to)}</strong>), review it, add or swap photos, and submit it for us to publish.</p>
    ${ctaButton(`${site.url}/artist/login`, "Build your artist page →")}
    <p style="margin:0;font-size:13px;color:#6b6b6b;line-height:1.6">The button emails you a one-time login link — no password needed.</p>
  </div>`;
}

/** Send an applicant their decision. Best-effort. */
/**
 * `fresh`: an artist added directly (no application), whose page starts empty —
 * drops the "we've started it with your application photos" line.
 */
export async function sendDecisionEmail(
  to: string,
  name: string,
  decision: Decision,
  opts: { fresh?: boolean } = {},
) {
  if (!resend) {
    console.warn("[emails] RESEND not configured; skipping decision email");
    return { skipped: true as const };
  }
  const c = DECISION_COPY[decision];
  // Accepted artists get a clear next step: build their public page.
  const buildPage = decision === "accepted" ? artistPageCtaBlock(to, { fresh: opts.fresh }) : "";
  const inner = `
    <h1 style="margin:0 0 12px;font-size:24px">${c.heading}</h1>
    <p style="margin:0 0 14px;line-height:1.6">Hi ${escapeHtml(name)},</p>
    <p style="margin:0 0 14px;line-height:1.6">${c.body}</p>
    ${buildPage}
    <p style="margin:0;line-height:1.6">Warmly,<br/>The ${site.name} team</p>`;
  try {
    const res = await resend.emails.send({ from: EMAIL_FROM, to, subject: c.subject, html: wrap(inner) });
    return res;
  } catch (e) {
    console.error("[emails] failed to send decision email:", e);
    return { error: true as const };
  }
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/**
 * "Payment received" — sent once, automatically, when PayPal reports an
 * accepted artist's booth-fee invoice paid (see /api/paypal/webhook). Copy
 * approved by Aarron on 2026-10-15. `amount` is the artist's own fee ($75, or
 * $37.50 for a shared booth).
 */
export async function sendBoothFeePaid(to: string, name: string, amount: number) {
  if (!resend) return { skipped: true as const };
  const first = (name || "").trim().split(/\s+/)[0] || "there";
  const day1 = site.event.days[0].label;
  const day2 = site.event.days[1].label;
  const inner = `
    <p style="margin:0 0 14px;line-height:1.6">Hi ${escapeHtml(first)},</p>
    <p style="margin:0 0 14px;line-height:1.6">We've received your <strong>${formatUsd(amount)} booth fee</strong> — thank you! Your space at the ${site.event.year} ${site.name} is all set.</p>
    <p style="margin:0 0 14px;line-height:1.6">As always, booth fees are donated to local charity.</p>
    <p style="margin:0 0 8px;line-height:1.6"><strong>What's next</strong></p>
    <ul style="margin:0 0 18px;padding-left:20px;line-height:1.7">
      <li><strong>Your artist page:</strong> if you haven't built it yet, now's a great time — it's how shoppers find you before the market.</li>
      <li><strong>Setup details</strong> will come by email closer to the event.</li>
      <li><strong>Dates:</strong> ${day1} &amp; ${day2}, ${site.event.timeLabel}, in the Big City Bread courtyard.</li>
    </ul>
    ${ctaButton(`${site.url}/artist/login`, "Build your artist page →")}
    <p style="margin:0 0 14px;line-height:1.6">See you in December!</p>
    <p style="margin:0;line-height:1.6">— Ansley, Brent, Jamie, Jim, Ryan and (in our hearts) Kenneth</p>`;
  try {
    const res = await resend.emails.send({
      from: EMAIL_FROM,
      to,
      subject: `Payment received — see you at the ${site.name}!`,
      html: wrap(inner),
    });
    if (res.error) console.error("[emails] booth-fee-paid rejected by Resend:", to, res.error);
    return res;
  } catch (e) {
    console.error("[emails] failed to send booth-fee-paid:", e);
    return { error: true as const };
  }
}
