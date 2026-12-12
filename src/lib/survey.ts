/**
 * The post-market artist survey: questions, choices and answer validation.
 * Pure (no server deps) so the form, the save action and the admin results
 * page all read the same definition. Questions are keyed by `id`; answers are
 * stored as JSON under those keys, so reword freely but don't reuse an id for
 * a different question.
 */

export const SURVEY_KEY = "2026-artists";
export const SURVEY_TITLE = "How did the market go?";

export type Question =
  | {
      id: string;
      kind: "choice";
      prompt: string;
      options: string[];
      required?: boolean;
      followUp?: string;
      /** Only ask the follow-up for these answers (default: any answer). */
      followUpWhen?: string[];
    }
  | { id: string; kind: "multi"; prompt: string; options: string[]; hint?: string }
  | { id: string; kind: "stars"; prompt: string; required?: boolean; low: string; high: string }
  | { id: string; kind: "grid"; prompt: string; rows: { id: string; label: string }[]; options: string[] }
  | { id: string; kind: "text"; prompt: string; placeholder?: string; required?: boolean }
  | { id: string; kind: "people"; prompt: string; hint?: string; addLabel: string };

/** One recommended artist from a "people" question. Only the name is required. */
export type Person = { name: string; website?: string; email?: string };

export type Section = { title: string; intro?: string; questions: Question[] };

const RUN = ["Smoothly", "Minor hiccups", "Real problems"];

export const SURVEY: Section[] = [
  {
    title: "Overall",
    questions: [
      { id: "overall", kind: "stars", prompt: "How was the market for you overall?", required: true, low: "Rough", high: "Wonderful" },
      {
        id: "vs_expectations",
        kind: "choice",
        prompt: "Compared to what you expected, it was…",
        options: ["Much better", "A bit better", "About what I expected", "A bit worse", "Much worse"],
        required: true,
      },
      {
        id: "expectations_gap",
        kind: "text",
        prompt: "If it didn't match what you expected, what was different?",
        placeholder: "Optional",
      },
      {
        id: "return",
        kind: "choice",
        prompt: "Would you apply again next year?",
        options: ["Definitely", "Probably", "Not sure", "Probably not", "Definitely not"],
        required: true,
        followUp: "What's keeping you from applying again?",
        followUpWhen: ["Probably not", "Definitely not"],
      },
    ],
  },
  {
    title: "Sales & traffic",
    questions: [
      {
        id: "sales_feeling",
        kind: "choice",
        prompt: "How do you feel about your sales?",
        options: ["Disappointed", "A little let down", "Satisfied", "Happy", "Thrilled"],
        required: true,
      },
      {
        id: "traffic",
        kind: "choice",
        prompt: "Foot traffic to your booth, compared to what you'd hoped:",
        options: ["More than I hoped", "About right", "Less than I hoped", "Much less"],
        required: true,
      },
      {
        id: "better_night",
        kind: "choice",
        prompt: "Which night was better for you?",
        options: ["Thursday", "Friday", "About the same"],
      },
      {
        id: "booth_spot",
        kind: "choice",
        prompt: "Were you happy with your booth spot?",
        options: ["Yes", "It was fine", "No"],
        followUp: "Anything about your spot we should know?",
      },
    ],
  },
  {
    title: "Setup & on site",
    questions: [
      { id: "setup", kind: "choice", prompt: "Setup (load-in) went…", options: RUN },
      { id: "teardown", kind: "choice", prompt: "Teardown went…", options: RUN },
      {
        id: "ratings",
        kind: "grid",
        prompt: "How was each of these?",
        options: ["Good", "OK", "Poor", "N/A"],
        rows: [
          { id: "communication", label: "Communication before the event" },
          { id: "booth_space", label: "Your booth space" },
          { id: "restrooms", label: "Restroom access" },
          { id: "food", label: "Food & drink" },
          { id: "neighbors", label: "Neighboring booths" },
          { id: "parking", label: "Parking & unloading" },
          { id: "help", label: "Help from us on the night" },
        ],
      },
      {
        id: "fix",
        kind: "text",
        prompt: "Anything that went wrong that we should fix?",
        placeholder: "Optional",
      },
    ],
  },
  {
    title: "Getting the word out",
    questions: [
      {
        id: "shared_images",
        kind: "choice",
        prompt: "Did you share the social media images we made for you?",
        options: [
          "Yes, more than once",
          "Yes, once",
          "Downloaded them but didn't post",
          "Didn't know about them",
          "Chose not to",
        ],
      },
      {
        id: "own_promo",
        kind: "multi",
        prompt: "How else did you promote the market?",
        hint: "Pick any that apply.",
        options: ["My own social posts", "My email list", "Told customers in person", "Didn't promote it"],
      },
      {
        id: "signs",
        kind: "choice",
        prompt: "Did any shoppers mention our signs around town?",
        options: ["Several did", "One or two", "None", "I didn't ask"],
      },
    ],
  },
  {
    title: "Last thoughts",
    questions: [
      { id: "keep", kind: "text", prompt: "What should we keep doing?" },
      { id: "change", kind: "text", prompt: "What's one thing we should change for next year?" },
      {
        id: "recommend",
        kind: "people",
        prompt: "Are there other artists we should invite to apply next year?",
        hint: "Add as many as you like. A website or email helps us reach them, but just a name is fine.",
        addLabel: "Add another artist",
      },
      { id: "anything_else", kind: "text", prompt: "Anything else you'd like to tell us?" },
    ],
  },
];

/** Whether a choice question's follow-up applies to the picked answer. */
export function asksFollowUp(q: { followUp?: string; followUpWhen?: string[] }, picked: string | undefined): boolean {
  return !!q.followUp && !!picked && (!q.followUpWhen || q.followUpWhen.includes(picked));
}

export const QUESTIONS = SURVEY.flatMap((s) => s.questions);

export type Answers = Record<string, string | string[] | Record<string, string> | Person[]>;

const MAX_TEXT = 4000;
const MAX_PEOPLE = 25;

/** Rows with a name, trimmed and capped; website and email kept only when given. */
export function cleanPeople(v: unknown): Person[] {
  if (!Array.isArray(v)) return [];
  const out: Person[] = [];
  for (const row of v.slice(0, MAX_PEOPLE)) {
    if (!row || typeof row !== "object") continue;
    const r = row as Record<string, unknown>;
    const str = (x: unknown, n: number) => (typeof x === "string" ? x.trim().slice(0, n) : "");
    const name = str(r.name, 200);
    if (!name) continue;
    const website = str(r.website, 500);
    const email = str(r.email, 254);
    out.push({ name, ...(website && { website }), ...(email && { email }) });
  }
  return out;
}

/**
 * Keep only answers that match the survey (known ids, offered choices, capped
 * text). Returns the cleaned answers, or the first required question missing.
 */
export function cleanAnswers(raw: unknown): { answers: Answers } | { missing: string } {
  const input = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: Answers = {};
  for (const q of QUESTIONS) {
    const v = input[q.id];
    if (q.kind === "choice") {
      if (typeof v === "string" && q.options.includes(v)) out[q.id] = v;
      const note = input[`${q.id}_note`];
      if (q.followUp && asksFollowUp(q, out[q.id] as string | undefined) && typeof note === "string" && note.trim())
        out[`${q.id}_note`] = note.trim().slice(0, MAX_TEXT);
    } else if (q.kind === "stars") {
      if (typeof v === "string" && ["1", "2", "3", "4", "5"].includes(v)) out[q.id] = v;
    } else if (q.kind === "multi") {
      if (Array.isArray(v)) {
        const picked = q.options.filter((o) => v.includes(o));
        if (picked.length) out[q.id] = picked;
      }
    } else if (q.kind === "grid") {
      if (v && typeof v === "object") {
        const row: Record<string, string> = {};
        for (const r of q.rows) {
          const x = (v as Record<string, unknown>)[r.id];
          if (typeof x === "string" && q.options.includes(x)) row[r.id] = x;
        }
        if (Object.keys(row).length) out[q.id] = row;
      }
    } else if (q.kind === "people") {
      const people = cleanPeople(v);
      if (people.length) out[q.id] = people;
    } else if (q.kind === "text") {
      if (typeof v === "string" && v.trim()) out[q.id] = v.trim().slice(0, MAX_TEXT);
    }
    if ("required" in q && q.required && out[q.id] === undefined) return { missing: q.prompt };
  }
  return { answers: out };
}
