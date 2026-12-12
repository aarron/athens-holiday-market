"use client";

import { useState, useTransition } from "react";
import { submitSurvey } from "@/lib/survey-actions";
import {
  SURVEY,
  SURVEY_TITLE,
  asksFollowUp,
  type Answers,
  type Person,
  type Question,
} from "@/lib/survey";
import { Button } from "@/components/ui/button";
import { HolidayTree } from "@/components/holiday-tree";
import { StatusMessage } from "@/components/ui/status-message";

const pillBase =
  "inline-flex cursor-pointer select-none items-center rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-berry";
const pillOff =
  "border-ink/20 bg-white text-ink-soft hover:border-ink/40 hover:text-ink";
const pillOn = "border-fern-deep bg-fern-soft text-fern-deeper";

const fieldCls =
  "mt-3 w-full rounded-lg border border-ink/20 bg-white px-3 py-2 text-base leading-relaxed focus:border-fern-deep focus:outline-none focus:ring-1 focus:ring-fern-deep";

const titleCls = "text-4xl font-extrabold sm:text-5xl";

export function SurveyForm({
  token,
  initial,
  preview,
  intro,
}: {
  token: string;
  initial: Answers | null;
  preview: boolean;
  intro: string;
}) {
  const [answers, setAnswers] = useState<Answers>(initial ?? {});
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const set = (id: string, v: Answers[string] | undefined) =>
    setAnswers((a) => {
      const next = { ...a };
      if (v === undefined || v === "" || (Array.isArray(v) && v.length === 0))
        delete next[id];
      else next[id] = v;
      return next;
    });

  if (done) {
    return (
      <>
        <h1 className={titleCls}>Thanks for sharing!</h1>
        <div className="ahm-rise mt-10 rounded-2xl bg-white px-6 pb-10 pt-8 text-center shadow-[var(--shadow-card)] sm:px-10">
          <HolidayTree className="mx-auto w-full max-w-[300px]" />
          <h2 className="mt-4 text-3xl font-extrabold">Thank you!</h2>
          <p className="mx-auto mt-3 max-w-md text-lg leading-relaxed text-ink-soft">
            {preview
              ? "This was a preview, so nothing was saved."
              : "Your answers are in, and they’ll help shape next year’s market."}
          </p>
          <p className="mx-auto mt-4 max-w-md font-display text-xl font-bold text-fuchsia-deep">
            Happy holidays to you and yours. We hope to see you next year!
          </p>
          {!preview && (
            <p className="mt-6 text-sm text-ink-soft">
              Need to change something? Just open your link again.
            </p>
          )}
        </div>
      </>
    );
  }

  return (
    <>
      <h1 className={titleCls}>{SURVEY_TITLE}</h1>
      <p className="mt-4 text-lg leading-relaxed text-ink-soft">{intro}</p>
      {initial && (
        <p className="mt-4 rounded-lg bg-fern-soft px-4 py-3 text-sm font-semibold text-fern-deeper">
          You&apos;ve already answered. Your answers are filled in below if
          you&apos;d like to change anything.
        </p>
      )}
      {preview && (
        <p className="mt-4 rounded-lg bg-cream px-4 py-3 text-sm font-semibold text-ink-soft">
          Preview: answers here aren&apos;t saved.
        </p>
      )}
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          setError("");
          start(async () => {
            const r = await submitSurvey(token, answers);
            if ("error" in r) {
              setError(r.error ?? "Couldn't save. Please try again.");
              return;
            }
            setDone(true);
            window.scrollTo({ top: 0, behavior: "smooth" });
          });
        }}
        className="mt-10 space-y-6"
      >
        {SURVEY.map((section, si) => (
          <section
            key={section.title}
            className="rounded-2xl bg-white p-5 shadow-[var(--shadow-card)] sm:p-7"
          >
            <div className="flex items-baseline justify-between gap-4">
              <p className="font-display text-xs font-bold uppercase tracking-wide text-fern-deep">
                {si + 1} of {SURVEY.length}
              </p>
              {si === 0 && (
                <p className="text-xs text-ink-soft">
                  <span className="text-poppy-deep">*</span> Required
                </p>
              )}
            </div>
            <h2 className="mt-1 text-xl font-extrabold">{section.title}</h2>
            {section.intro && (
              <p className="mt-1 text-ink-soft">{section.intro}</p>
            )}
            <div className="mt-5 divide-y divide-ink/10">
              {section.questions.map((q) => (
                <div key={q.id} className="py-5 first:pt-0 last:pb-0">
                  <QuestionField q={q} answers={answers} set={set} />
                </div>
              ))}
            </div>
          </section>
        ))}

        <div className="flex flex-wrap items-center gap-4">
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={pending}
            loadingLabel="Sending…"
          >
            {initial ? "Update my answers" : "Send my answers"}
          </Button>
          {error && <StatusMessage tone="error">{error}</StatusMessage>}
        </div>
      </form>
    </>
  );
}

function Prompt({ q, id }: { q: Question; id?: string }) {
  return (
    <p id={id} className="font-display text-lg font-bold leading-snug">
      {q.prompt}
      {"required" in q && q.required && (
        <span className="text-poppy-deep" aria-hidden>
          {" *"}
        </span>
      )}
    </p>
  );
}

function QuestionField({
  q,
  answers,
  set,
}: {
  q: Question;
  answers: Answers;
  set: (id: string, v: Answers[string] | undefined) => void;
}) {
  const labelId = `q-${q.id}`;

  if (q.kind === "people") {
    const saved = (answers[q.id] as Person[] | undefined) ?? [];
    const rows: Person[] = saved.length ? saved : [{ name: "" }];
    const update = (i: number, patch: Partial<Person>) =>
      set(
        q.id,
        rows.map((r, j) => (j === i ? { ...r, ...patch } : r)),
      );
    const inputCls = fieldCls.replace("mt-3 ", "mt-1 ");
    return (
      <fieldset>
        <legend>
          <Prompt q={q} />
        </legend>
        {q.hint && <p className="mt-0.5 text-sm text-ink-soft">{q.hint}</p>}
        <ul className="mt-3 space-y-3">
          {rows.map((r, i) => (
            <li
              key={i}
              className="border-t border-ink/10 pt-3 first:border-t-0 first:pt-0"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">
                  Artist {i + 1}
                </span>
                {rows.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      set(
                        q.id,
                        rows.filter((_, j) => j !== i),
                      )
                    }
                    className="text-xs font-semibold text-ink-soft underline hover:text-poppy-deep"
                    aria-label={`Remove artist ${i + 1}`}
                  >
                    Remove
                  </button>
                )}
              </div>
              <div className="mt-2 grid gap-3 sm:grid-cols-3">
                <label className="text-sm font-semibold">
                  Name
                  <input
                    value={r.name}
                    maxLength={200}
                    onChange={(e) => update(i, { name: e.target.value })}
                    className={inputCls}
                    autoComplete="off"
                  />
                </label>
                <label className="text-sm font-semibold">
                  Website{" "}
                  <span className="font-normal text-ink-soft">(optional)</span>
                  <input
                    value={r.website ?? ""}
                    maxLength={500}
                    inputMode="url"
                    placeholder="site or Instagram"
                    onChange={(e) => update(i, { website: e.target.value })}
                    className={inputCls}
                    autoComplete="off"
                  />
                </label>
                <label className="text-sm font-semibold">
                  Email{" "}
                  <span className="font-normal text-ink-soft">(optional)</span>
                  <input
                    type="email"
                    value={r.email ?? ""}
                    maxLength={254}
                    onChange={(e) => update(i, { email: e.target.value })}
                    className={inputCls}
                    autoComplete="off"
                  />
                </label>
              </div>
            </li>
          ))}
        </ul>
        {rows.length < 25 && (
          <button
            type="button"
            onClick={() => set(q.id, [...rows, { name: "" }])}
            className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-dashed border-ink/30 px-4 py-2 text-sm font-semibold text-ink-soft transition-colors hover:border-fern-deep hover:text-fern-deeper"
          >
            <span aria-hidden className="text-base leading-none">
              +
            </span>{" "}
            {q.addLabel}
          </button>
        )}
      </fieldset>
    );
  }

  if (q.kind === "text") {
    return (
      <div>
        <label htmlFor={`f-${q.id}`} className="block">
          <Prompt q={q} />
        </label>
        <textarea
          id={`f-${q.id}`}
          rows={4}
          maxLength={4000}
          placeholder={q.placeholder}
          value={(answers[q.id] as string) ?? ""}
          onChange={(e) => set(q.id, e.target.value)}
          className={fieldCls}
        />
      </div>
    );
  }

  if (q.kind === "stars") {
    const cur = Number(answers[q.id] ?? 0);
    return (
      <fieldset>
        <legend>
          <Prompt q={q} />
        </legend>
        <div
          className="mt-3 flex items-center gap-1.5"
          role="radiogroup"
          aria-label={q.prompt}
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <label
              key={n}
              className="cursor-pointer has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-berry rounded"
            >
              <input
                type="radio"
                name={q.id}
                value={n}
                checked={cur === n}
                onChange={() => set(q.id, String(n))}
                className="sr-only"
              />
              <span
                aria-hidden
                className={`block text-4xl leading-none transition-colors ${n <= cur ? "text-tangerine" : "text-ink/15 hover:text-tangerine/50"}`}
              >
                ★
              </span>
              <span className="sr-only">
                {n} of 5
                {n === 1 ? ` (${q.low})` : n === 5 ? ` (${q.high})` : ""}
              </span>
            </label>
          ))}
        </div>
        <div className="mt-1 flex w-[13.5rem] justify-between text-xs text-ink-soft">
          <span>{q.low}</span>
          <span>{q.high}</span>
        </div>
      </fieldset>
    );
  }

  if (q.kind === "choice") {
    const cur = answers[q.id] as string | undefined;
    const noteId = `${q.id}_note`;
    return (
      <fieldset>
        <legend>
          <Prompt q={q} />
        </legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {q.options.map((o) => (
            <label
              key={o}
              className={`${pillBase} ${cur === o ? pillOn : pillOff}`}
            >
              <input
                type="radio"
                name={q.id}
                value={o}
                checked={cur === o}
                onChange={() => set(q.id, o)}
                className="sr-only"
              />
              {o}
            </label>
          ))}
        </div>
        {asksFollowUp(q, cur) && (
          <div className="mt-4">
            <label
              htmlFor={`f-${noteId}`}
              className="text-sm font-semibold text-ink-soft"
            >
              {q.followUp} <span className="font-normal">(optional)</span>
            </label>
            <textarea
              id={`f-${noteId}`}
              rows={2}
              maxLength={4000}
              value={(answers[noteId] as string) ?? ""}
              onChange={(e) => set(noteId, e.target.value)}
              className={fieldCls.replace("mt-3", "mt-1.5")}
            />
          </div>
        )}
      </fieldset>
    );
  }

  if (q.kind === "multi") {
    const cur = (answers[q.id] as string[] | undefined) ?? [];
    return (
      <fieldset>
        <legend>
          <Prompt q={q} />
        </legend>
        {q.hint && <p className="mt-0.5 text-sm text-ink-soft">{q.hint}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          {q.options.map((o) => {
            const on = cur.includes(o);
            return (
              <label key={o} className={`${pillBase} ${on ? pillOn : pillOff}`}>
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() =>
                    set(q.id, on ? cur.filter((x) => x !== o) : [...cur, o])
                  }
                  className="sr-only"
                />
                {o}
              </label>
            );
          })}
        </div>
      </fieldset>
    );
  }

  // grid
  const cur = (answers[q.id] as Record<string, string> | undefined) ?? {};
  return (
    <div role="group" aria-labelledby={labelId}>
      <Prompt q={q} id={labelId} />
      <div className="mt-3 divide-y divide-ink/5">
        {q.rows.map((r) => (
          <fieldset
            key={r.id}
            className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
          >
            <legend className="float-left text-[0.95rem] font-medium sm:w-56 sm:shrink-0">
              {r.label}
            </legend>
            <div className="clear-left flex flex-wrap gap-1.5 sm:clear-none">
              {q.options.map((o) => (
                <label
                  key={o}
                  className={`${pillBase} px-3 py-1.5 text-xs ${cur[r.id] === o ? pillOn : pillOff}`}
                >
                  <input
                    type="radio"
                    name={`${q.id}-${r.id}`}
                    value={o}
                    checked={cur[r.id] === o}
                    onChange={() => set(q.id, { ...cur, [r.id]: o })}
                    className="sr-only"
                  />
                  {o}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
    </div>
  );
}
