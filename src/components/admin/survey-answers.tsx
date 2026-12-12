import { SURVEY, type Answers, type Person } from "@/lib/survey";

/**
 * One artist's survey answers, question by question, for their application
 * page. Unanswered optional questions are left out.
 */
export function SurveyAnswers({ answers }: { answers: Answers }) {
  return (
    <div className="space-y-5">
      {SURVEY.map((section) => {
        const items = section.questions
          .map((q) => {
            const v = answers[q.id];
            const note = answers[`${q.id}_note`] as string | undefined;
            if (v === undefined && !note) return null;
            let shown: React.ReactNode;
            if (q.kind === "people")
              shown = (
                <ul className="mt-1 space-y-0.5 text-sm font-normal">
                  {(v as Person[]).map((p, i) => (
                    <li key={i}>
                      <span className="font-semibold">{p.name}</span>
                      {[p.website, p.email].filter(Boolean).map((x) => (
                        <span key={x} className="text-ink-soft"> · {x}</span>
                      ))}
                    </li>
                  ))}
                </ul>
              );
            else if (q.kind === "stars") shown = `${"★".repeat(Number(v))}${"☆".repeat(5 - Number(v))}`;
            else if (q.kind === "multi") shown = (v as string[]).join(", ");
            else if (q.kind === "grid") {
              const g = v as Record<string, string>;
              shown = (
                <dl className="mt-1 grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 text-sm">
                  {q.rows
                    .filter((r) => g[r.id])
                    .map((r) => (
                      <div key={r.id} className="contents">
                        <dt className="text-ink-soft">{r.label}</dt>
                        <dd className={`font-semibold ${g[r.id] === "Poor" ? "text-poppy-deep" : ""}`}>{g[r.id]}</dd>
                      </div>
                    ))}
                </dl>
              );
            } else shown = v as string;
            return (
              <div key={q.id}>
                <dt className="text-sm text-ink-soft">{q.prompt}</dt>
                <dd className={`mt-0.5 whitespace-pre-line ${q.kind === "text" ? "leading-relaxed" : "font-semibold"}`}>
                  {v !== undefined && shown}
                  {note && <p className="mt-1 font-normal leading-relaxed text-ink">“{note}”</p>}
                </dd>
              </div>
            );
          })
          .filter(Boolean);
        if (!items.length) return null;
        return (
          <section key={section.title}>
            <h3 className="font-display text-xs font-bold uppercase tracking-wide text-ink-soft">{section.title}</h3>
            <dl className="mt-2 space-y-3">{items}</dl>
          </section>
        );
      })}
    </div>
  );
}
