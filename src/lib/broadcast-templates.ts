import { site } from "@/lib/site";

export type BroadcastTemplate = {
  id: string;
  name: string;
  subject: string;
  body: string;
};

/**
 * Editable starting points adapted from past market emails. Dates/fees pull from
 * site config where possible; organizers tweak the rest each year.
 */
export function getBroadcastTemplates(): BroadcastTemplate[] {
  const day1 = site.event.days[0].label;
  const day2 = site.event.days[1].label;
  const time = site.event.timeLabel;
  const year = site.event.year;
  const signoff = "— Ansley, Brent, Jamie, Jim, Ryan and (in our hearts) Kenneth";

  return [
    {
      id: "applications-open",
      name: "Applications are open",
      subject: `${site.name} ${year} — applications are open`,
      body: `Hey there,

We hope this finds you well and making what you make! It's time to apply for the ${year} ${site.name}.

**Application deadline:** ${site.applications.closesLabel}
**Event dates:** ${day1} & ${day2}, ${time}
**Booth fee:** $75 total for both nights

[Apply for a space](${site.url}/apply)

You'll need a Google/Gmail account to fill out the application and upload photos of your work.

**Space details**

- Location: the Big City Bread Cafe courtyard and parking area. All spaces are outside and close together.
- Tents are not allowed.
- Size: 3×6 ft (with a little wiggle room).
- You must be present both nights during sale hours, and set up / take down both nights.
- Bring your own lights, extension cords, tables, chairs, tablecloths, and display items.
- Power is provided at central locations — bring your own cords and lighting.
- Rain or shine.

**Jurying & deadlines**

- Applications are reviewed by a 5-member jury.
- Notifications go out by email on a date to be announced.
- If accepted, the booth fee is due via PayPal by the payment deadline.
- A waiting list is maintained; unpaid spots go to the next artist.

We look forward to seeing your work — and your smiling faces in December.

The BCB Art Collective`,
    },
    {
      id: "accepted",
      name: "You've been accepted",
      subject: `You're in! ${site.name} ${year} 🎉`,
      body: `Hi {{first_name}},

Congratulations! You've been accepted into the ${year} ${site.name} at Big City Bread. We had SO many great applicants this year — you're one of the chosen few!

{{shared_booth_note}}

Your **{{booth_fee}} booth fee** is due via PayPal by the payment deadline. Watch for a PayPal payment request in the next few days and follow the prompts. We'll email you a confirmation once payment is received.

There is a waiting list for this event. If you don't pay by the deadline, your space will be offered to another artist.

An email with setup instructions will follow closer to the event.

**Important info**

- **Dates:** ${day1} & ${day2}, ${time}
- **Your space:** a 6'×3' outdoor space with little wiggle room. No tents. Booths are assigned at check-in; your Thursday space is also your Friday space.
- **Bring:** all tables, chairs, tablecloths, lighting, extension cords, and anything else to display your work.
- **Be present** during sale hours, and set up / take down BOTH nights. Please be professional, tidy, and on time.
- **Lighting:** it's a night market and it gets dark — well-lit booths sell more.
- **Weather:** rain or shine, no refunds for weather.

Booth fees are donated to local charity. Now get to work making lots of great art to sell!

${signoff}`,
    },
    {
      // Draft for the organizers to edit before sending: the acceptance email
      // for the year's two non-profit booths — same logistics, no booth fee.
      id: "nonprofit-accepted",
      name: "Non-profit accepted (no booth fee)",
      subject: `You're in! ${site.name} ${year} 🎉`,
      body: `Hi {{first_name}},

We're delighted to welcome you as one of this year's two non-profit booths at the ${year} ${site.name} at Big City Bread.

**There's no booth fee for non-profits.**

An email with setup instructions will follow closer to the event.

**Important info**

- **Dates:** ${day1} & ${day2}, ${time}
- **Your space:** a 6'×3' outdoor space with little wiggle room. No tents. Booths are assigned at check-in; your Thursday space is also your Friday space.
- **Bring:** all tables, chairs, tablecloths, lighting, extension cords, and anything else for your table.
- **Be present** during sale hours, and set up / take down BOTH nights.
- **Lighting:** it's a night market and it gets dark — a well-lit table draws people in.
- **Weather:** rain or shine.

We're so glad to have you with us.

${signoff}`,
    },
    {
      id: "waitlist",
      name: "Waitlist notification",
      subject: `${site.name} ${year}`,
      body: `Hi {{first_name}},

Once again we were blown away by all the talent our little market attracts. Thank you so much for spending your valuable time applying.

**We have you on the waiting list.** If one of the accepted artists can't attend, we'll contact you.

Thanks so much, and we hope you apply again next year.

${signoff}`,
    },
    {
      // Send to the "Accepted" segment about 11 days out, nudging artists to
      // post their share kit. Edit the day count if sending on another date.
      id: "social-kit-reminder",
      name: "Social kit reminder (11 days out)",
      subject: `11 days to go: start sharing the ${site.name} 🎄`,
      body: `Hi {{first_name}},

The ${site.name} is just 11 days away: **${day1}, and ${day2}, ${time}** in the Big City Bread courtyard.

Now is the time to tell your followers you'll be there. Your social media kit has ready-to-post images, sized for Instagram and Facebook posts and stories, with your photo and the market branding built in. It also has a couple of ready-made captions.

[[Get your social media kit]](${site.url}/artist)

Log in with this email address. We'll send you a one-time link, so there's no password to remember.

**A few tips**

- Post on Facebook, Instagram and anywhere else your customers follow you, such as TikTok, Threads, Bluesky or your newsletter.
- Tag **${site.social.instagram}** and use **${site.social.hashtag}** so we can reshare your posts.
- Post more than once. Share a teaser now, a sneak peek of new work next week and a "see you tonight" post on market day.

The more we all share, the bigger the crowd. Thank you for helping spread the word!

${signoff}`,
    },
    {
      id: "pre-event",
      name: "Everything you need to know (pre-event)",
      subject: `Everything you need to know — ${site.name} ${year}`,
      body: `The market is almost here! Here's everything you need to know.

**Event:** ${day1} & ${day2}, ${time}. **Setup begins at 3:30pm.**

**Your space**

- A minimum 6'×3' outdoor space. Tents are not allowed.
- Provide your own tables, tablecloths, and display materials.
- Setup and teardown are required both evenings; the same space applies both nights.

**Logistics**

- Contact Jamie Voivedich for parking passes and pre-order dinner forms.
- Unload and move your vehicle before setup.
- Please be professional, punctual, and tidy.

**Lighting:** it's a nighttime market — lighting is key. Visit beforehand or check our Facebook photos to understand the space.

**Promotion:** follow and share our Facebook page. Ansley is coordinating a social campaign — send a short bio if you'd like to be featured.

**Attendance:** report cancellations immediately. Booth fees are nonrefundable; no-shows without notice won't be invited back.

See you there!

${signoff}`,
    },
  ];
}
