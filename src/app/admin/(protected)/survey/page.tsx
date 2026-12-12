import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { getSurveyResults } from "@/lib/survey-data";
import { SURVEY, type Answers, type Person, type Question } from "@/lib/survey";

export const metadata: Metadata = { title: "Survey", robots: { index: false } };
export const dynamic = "force-dynamic";

type Resp = { applicationId: number; name: string; answers: Answers };

const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);

// Grid answer colors, best to worst; "N/A" stays neutral.
const GRID_TONE: Record<string, string> = {
  Good: "bg-fern-deep",
  OK: "bg-tangerine",
  Poor: "bg-poppy-deep",
  "N/A": "bg-ink/15",
};

export default async function SurveyResultsPage() {
  await requireAdmin();
  const { responses, pending, invited } = await getSurveyResults();
  const n = responses.length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold">Survey</h1>
        <p className="mt-1 text-ink-soft">
          What this year&apos;s artists told us after the market. Each artist&apos;s own answers are also on their
          application.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Answered" value={`${n} of ${invited}`} sub={`${pct(n, invited)}% response rate`} />
        <Stat label="Overall rating" value={avgStars(responses)} sub="out of 5" />
        <Stat
          label="Would apply again"
          value={n ? `${pct(countIn(responses, "return", ["Definitely", "Probably"]), countAnswered(responses, "return"))}%` : "–"}
          sub="definitely or probably"
        />
      </div>

      {n === 0 ? (
        <div className="rounded-xl bg-white p-10 text-center shadow-[var(--shadow-card)]">
          <p className="text-ink-soft">No answers yet. They&apos;ll show up here as artists fill in the survey.</p>
        </div>
      ) : (
        SURVEY.map((section) => (
          <section key={section.title} className="rounded-xl bg-white p-6 shadow-[var(--shadow-card)]">
            <h2 className="font-display text-sm font-bold uppercase tracking-wide text-ink-soft">{section.title}</h2>
            <div className="mt-2 divide-y divide-ink/10">
              {section.questions.map((q) => (
                <div key={q.id} className="py-5 last:pb-0">
                  <QuestionResult q={q} responses={responses} />
                </div>
              ))}
            </div>
          </section>
        ))
      )}

      {pending.length > 0 && (
        <section className="rounded-xl bg-white p-6 shadow-[var(--shadow-card)]">
          <h2 className="font-display text-sm font-bold uppercase tracking-wide text-ink-soft">
            Haven&apos;t answered yet ({pending.length})
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            Reach just these artists in Email &amp; Text with &ldquo;Accepted, haven&apos;t answered the survey&rdquo;.
          </p>
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm">
            {pending.map((p) => (
              <li key={p.id}>
                <Link href={`/admin/applications/${p.id}`} className="hover:underline">
                  {p.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-xl bg-white p-5 shadow-[var(--shadow-card)]">
      <p className="text-sm text-ink-soft">{label}</p>
      <p className="mt-1 font-display text-3xl font-extrabold tabular-nums">{value}</p>
      <p className="text-xs text-ink-soft">{sub}</p>
    </div>
  );
}

function avgStars(rs: Resp[]) {
  const v = rs.map((r) => Number(r.answers.overall)).filter((x) => x >= 1);
  return v.length ? (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) : "–";
}
const countAnswered = (rs: Resp[], id: string) => rs.filter((r) => r.answers[id] !== undefined).length;
const countIn = (rs: Resp[], id: string, vals: string[]) =>
  rs.filter((r) => vals.includes(r.answers[id] as string)).length;

function Bars({ rows, total }: { rows: { label: string; count: number }[]; total: number }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <ul className="mt-3 space-y-1.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,13rem)_1fr_4.5rem] items-center gap-3 text-sm">
          <span className="truncate">{r.label}</span>
          <span className="h-3 overflow-hidden rounded-full bg-ink/5">
            <span className="block h-full rounded-full bg-fern-deep" style={{ width: `${(r.count / max) * 100}%` }} />
          </span>
          <span className="text-right tabular-nums text-ink-soft">
            {r.count} <span className="text-xs">({pct(r.count, total)}%)</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Quotes({ items }: { items: { r: Resp; text: string; tag?: string }[] }) {
  if (!items.length) return <p className="mt-2 text-sm text-ink-soft">No written answers yet.</p>;
  return (
    <ul className="mt-3 space-y-3">
      {items.map(({ r, text, tag }) => (
        <li key={r.applicationId} className="border-l-2 border-ink/10 pl-3">
          <p className="whitespace-pre-line leading-relaxed">{text}</p>
          <p className="mt-0.5 text-xs text-ink-soft">
            <Link href={`/admin/applications/${r.applicationId}#survey`} className="hover:underline">
              {r.name}
            </Link>
            {tag && <> · {tag}</>}
          </p>
        </li>
      ))}
    </ul>
  );
}

function Head({ q, answered }: { q: Question; answered: number }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h3 className="font-display font-bold">{q.prompt}</h3>
      <span className="text-xs text-ink-soft">{answered} answered</span>
    </div>
  );
}

function QuestionResult({ q, responses }: { q: Question; responses: Resp[] }) {
  if (q.kind === "people") {
    const items = responses.flatMap((r) =>
      ((r.answers[q.id] as Person[] | undefined) ?? []).map((p, i) => ({ r, p, key: `${r.applicationId}-${i}` })),
    );
    return (
      <>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display font-bold">{q.prompt}</h3>
          <Link href="/admin/prospects?status=recommended" className="text-xs text-ink-soft underline hover:text-ink">
            {items.length} in Scouting
          </Link>
        </div>
        {items.length === 0 ? (
          <p className="mt-2 text-sm text-ink-soft">No recommendations yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-ink/10 text-sm">
            {items.map(({ r, p, key }) => (
              <li key={key} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2">
                <span className="font-semibold">{p.name}</span>
                {p.website && <span className="text-ink-soft">{p.website}</span>}
                {p.email && <span className="text-ink-soft">{p.email}</span>}
                <Link href={`/admin/applications/${r.applicationId}#survey`} className="ml-auto text-xs text-ink-soft hover:underline">
                  from {r.name}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </>
    );
  }

  if (q.kind === "text") {
    const items = responses
      .filter((r) => typeof r.answers[q.id] === "string")
      .map((r) => ({ r, text: r.answers[q.id] as string }));
    return (
      <>
        <Head q={q} answered={items.length} />
        <Quotes items={items} />
      </>
    );
  }

  if (q.kind === "stars") {
    const answered = countAnswered(responses, q.id);
    const rows = [5, 4, 3, 2, 1].map((s) => ({
      label: `${"★".repeat(s)}${"☆".repeat(5 - s)}`,
      count: responses.filter((r) => r.answers[q.id] === String(s)).length,
    }));
    return (
      <>
        <Head q={q} answered={answered} />
        <Bars rows={rows} total={answered} />
      </>
    );
  }

  if (q.kind === "choice") {
    const answered = countAnswered(responses, q.id);
    const rows = q.options.map((o) => ({ label: o, count: responses.filter((r) => r.answers[q.id] === o).length }));
    const notes = q.followUp
      ? responses
          .filter((r) => typeof r.answers[`${q.id}_note`] === "string")
          .map((r) => ({ r, text: r.answers[`${q.id}_note`] as string, tag: r.answers[q.id] as string }))
      : [];
    return (
      <>
        <Head q={q} answered={answered} />
        <Bars rows={rows} total={answered} />
        {notes.length > 0 && (
          <div className="mt-4">
            <p className="text-sm font-semibold text-ink-soft">{q.followUp}</p>
            <Quotes items={notes} />
          </div>
        )}
      </>
    );
  }

  if (q.kind === "multi") {
    const answered = countAnswered(responses, q.id);
    const rows = q.options.map((o) => ({
      label: o,
      count: responses.filter((r) => ((r.answers[q.id] as string[] | undefined) ?? []).includes(o)).length,
    }));
    return (
      <>
        <Head q={q} answered={answered} />
        <Bars rows={rows} total={answered} />
      </>
    );
  }

  // grid: one stacked bar per row
  const answered = countAnswered(responses, q.id);
  return (
    <>
      <Head q={q} answered={answered} />
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft">
        {q.options.map((o) => (
          <span key={o} className="inline-flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-sm ${GRID_TONE[o] ?? "bg-ink/30"}`} />
            {o}
          </span>
        ))}
      </div>
      <ul className="mt-3 space-y-2">
        {q.rows.map((row) => {
          const vals = responses
            .map((r) => (r.answers[q.id] as Record<string, string> | undefined)?.[row.id])
            .filter((v): v is string => !!v);
          const counts = q.options.map((o) => ({ o, c: vals.filter((v) => v === o).length }));
          const poor = counts.find((x) => x.o === "Poor")?.c ?? 0;
          return (
            <li key={row.id} className="grid grid-cols-[minmax(0,13rem)_1fr_4.5rem] items-center gap-3 text-sm">
              <span className="truncate">{row.label}</span>
              <span className="flex h-3 overflow-hidden rounded-full bg-ink/5" title={counts.map((x) => `${x.o}: ${x.c}`).join(" · ")}>
                {counts.map((x) =>
                  x.c ? (
                    <span key={x.o} className={GRID_TONE[x.o] ?? "bg-ink/30"} style={{ width: `${pct(x.c, vals.length)}%` }} />
                  ) : null,
                )}
              </span>
              <span className={`text-right text-xs tabular-nums ${poor ? "font-semibold text-poppy-deep" : "text-ink-soft"}`}>
                {poor ? `${poor} poor` : `${vals.length} rated`}
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}
