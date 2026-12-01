import type { Metadata } from "next";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Code of Conduct",
  description:
    "How artists, booth helpers, and everyone taking part in the Athens Holiday Market are expected to treat each other, our host Big City Bread, and our shoppers — and what happens if they don't.",
  alternates: { canonical: "/code-of-conduct" },
};

/**
 * Code of Conduct for artists and market participants. Applicants must agree
 * to it on the application form (and invited artists on the finish-profile
 * form); the agreement time is stored on the application (conduct_agreed_at).
 */
export default function CodeOfConductPage() {
  const H2 = "font-display text-xl font-extrabold sm:text-2xl";
  const P = "mt-3 text-ink-soft";
  const UL = "mt-3 list-disc space-y-2 pl-5 text-ink-soft marker:text-fern-deep";
  const { contact } = site.artistInfo;
  return (
    <div className="mx-auto max-w-2xl px-6 pb-24 pt-24 sm:px-8 sm:pt-28">
      <h1 className="text-4xl font-extrabold leading-[1.05] sm:text-5xl">Code of Conduct</h1>
      <p className="mt-4 text-sm text-ink-soft">Last updated: December 2026</p>
      <p className="mt-6 text-lg text-ink-soft">
        The {site.name} is a small, volunteer-run market held as a guest of {site.host.name}. It only
        works when everyone involved treats each other with respect. This code applies to everyone who
        takes part: artists, anyone helping in a booth, booth partners, volunteers, and organizers.
        Every artist agrees to it when they apply.
      </p>

      <div className="mt-12 space-y-10">
        <section>
          <h2 className={H2}>1. Treat everyone with respect</h2>
          <p className={P}>
            Be courteous and professional with shoppers, other artists, volunteers, organizers, and
            especially the staff of {site.host.name}. Their staff are working during the market, and
            their space is their business. Follow their directions and rules regarding the use of their
            building, courtyard, restrooms, parking, and electricity. It&apos;s always a good idea to
            express gratitude for the use of their space. We are only here because they host us.
          </p>
        </section>

        <section>
          <h2 className={H2}>2. Behavior we don&apos;t accept</h2>
          <p className={P}>
            The following are not tolerated at the market, during setup and breakdown, or in
            communication with anyone connected to it, in person or online:
          </p>
          <ul className={UL}>
            <li>
              Harassment of any kind, including sexual harassment, unwanted touching or attention,
              intimidation, stalking, and following or photographing someone who has asked you not to.
            </li>
            <li>
              Discrimination or slurs based on race, ethnicity, religion, sex, gender identity, sexual
              orientation, disability, age, or any other part of who someone is.
            </li>
            <li>
              Yelling at, insulting, threatening, or belittling anyone, including {site.host.name}{" "}
              staff, volunteers, shoppers, and other artists.
            </li>
            <li>
              Publicly accusing someone of theft or other wrongdoing. If you think something has been
              stolen or someone has acted badly, don&apos;t confront them. Bring it to an organizer,
              who will handle it.
            </li>
            <li>
              Theft, damaging property, or taking space, power, or supplies that aren&apos;t yours.
            </li>
            <li>
              Being intoxicated in a way that affects your behavior or anyone&apos;s safety.
            </li>
            <li>
              Anything that puts people at risk, including blocking walkways or exits and ignoring
              safety directions from organizers or venue staff.
            </li>
          </ul>
        </section>

        <section>
          <h2 className={H2}>3. Conduct away from the market</h2>
          <p className={P}>
            We may also consider credible information about a participant&apos;s conduct outside the
            market, such as harassment of others, when deciding who takes part. That applies when
            reviewing applications and after an artist has been accepted.
          </p>
        </section>

        <section>
          <h2 className={H2}>4. You&apos;re responsible for your booth</h2>
          <p className={P}>
            Artists are responsible for the conduct of everyone working or helping in their booth.
            Make sure your helpers know this code too.
          </p>
        </section>

        <section>
          <h2 className={H2}>5. Reporting a problem</h2>
          <p className={P}>
            If something happens that makes you or anyone else feel unsafe or mistreated, tell an
            organizer right away. During the market, call or text {contact.name} at{" "}
            <a href={`tel:+1${contact.phone.replace(/\D/g, "")}`} className="link">
              {contact.phone}
            </a>
            . At any time, email{" "}
            <a href={`mailto:${site.contactEmail}`} className="link">
              {site.contactEmail}
            </a>
            . We take every report seriously and will keep it as private as we can. If anyone is in
            immediate danger, call 911.
          </p>
        </section>

        <section>
          <h2 className={H2}>6. Consequences</h2>
          <p className={P}>
            The organizers decide how to respond to a breach of this code, based on what happened.
            Depending on how serious it is, we may:
          </p>
          <ul className={UL}>
            <li>Give a warning.</li>
            <li>
              Ask you to close your booth and leave the market immediately, for the rest of that
              night or for both nights.
            </li>
            <li>Withdraw an acceptance before the market.</li>
            <li>Remove your artist page from this website.</li>
            <li>Decline your applications to future markets.</li>
          </ul>
          <p className={P}>
            <strong className="text-ink">Booth fees are non-refundable</strong>, including when an
            artist is asked to leave or has their acceptance withdrawn because of their conduct.
          </p>
        </section>

        <section>
          <h2 className={H2}>7. Changes to this code</h2>
          <p className={P}>
            We may update this code from time to time. The current version is always on this page.
            Questions? Email{" "}
            <a href={`mailto:${site.contactEmail}`} className="link">
              {site.contactEmail}
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
