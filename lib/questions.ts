// The clone interview has three parts:
//   1. Quick facts: taps, not typing. The plain things a date would ask about (smoking,
//      food, pets…), so a clone never has to guess them and can answer the other
//      person's dealbreakers honestly.
//   2. Questions in your own words. Each one targets something the clone needs to hold
//      its ground on a date.
//   3. Up to three follow-ups written for THIS person (lib/engine.ts followUps), aimed at
//      whatever their answers left vague.
// This file has no imports, so the browser, the server and scripts/eval.ts can all use it.

export const QUESTIONS: { q: string; hint: string }[] = [
  { q: "Describe a perfect Saturday in Chicago.", hint: "Where you'd go, who with, what time you'd wake up." },
  { q: "What are you looking for right now?", hint: "Something serious, casual, not sure? Anything specific?" },
  { q: "What would you never compromise on in a partner?", hint: "Your real dealbreakers. Be specific: “won't date a smoker” beats “honesty”." },
  { q: "How do you handle money?", hint: "Saver or spender? Would you go on a $300 weekend trip with friends?" },
  { q: "When you disagree with someone you care about, what do you actually do?", hint: "Go quiet, argue it out, joke, let it go?" },
  { q: "What's an opinion you hold that most people around you don't?", hint: "Anything: food, politics, campus, life." },
  { q: "Where do you see yourself after graduation?", hint: "City, job, grad school, kids someday or not." },
  { q: "Write a text to a friend the way you'd actually send it.", hint: "Your clone copies how you write: punctuation, emoji, slang." },
];

// ---------------------------------------------------------------------------
// Where someone is at the university
//
// The first version asked for "Year and major", which only fits undergraduates. Master's
// and PhD students use Dry Run too, so it is now two taps and a few words. It is still
// stored as one line in profiles.year, the line people see under a name:
//   "Third-year · Economics"   "Master's, first year · Computer Science"   "PhD, years 3–4 · Physics"

export const LEVELS: { id: string; label: string; years: string[] }[] = [
  { id: "college", label: "Undergrad", years: ["First-year", "Second-year", "Third-year", "Fourth-year"] },
  { id: "masters", label: "Master's", years: ["First year", "Second year"] },
  { id: "phd", label: "PhD", years: ["Years 1–2", "Years 3–4", "Year 5+"] },
  { id: "other", label: "Something else", years: [] },
];

/** `level` is a LEVELS id, `year` one of that level's years, `field` their own words. Any of them may be empty. */
export type Standing = { level: string; year: string; field: string };
export const NO_STANDING: Standing = { level: "", year: "", field: "" };
export const MAX_FIELD = 40;

/** Keeps a real level, a year that belongs to it, and a short field. Anything else is dropped. */
export function cleanStanding(raw: unknown): Standing {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const level = LEVELS.find((l) => l.id === r.level);
  const year = level?.years.find((y) => y === r.year) ?? "";
  const field = typeof r.field === "string" ? r.field.replace(/\s+/g, " ").trim().slice(0, MAX_FIELD) : "";
  return { level: level?.id ?? "", year, field };
}

/** The line shown under a person's name. */
export function standingLine(s: Standing): string {
  const year = s.year.toLowerCase();
  const head =
    s.level === "college"
      ? s.year || "Undergrad"
      : s.level === "masters"
        ? `Master's${year ? `, ${year}` : ""}`
        : s.level === "phd"
          ? `PhD${year ? `, ${year}` : ""}`
          : "";
  return [head, s.field].filter(Boolean).join(" · ").slice(0, 60);
}

/** The same thing as a sentence for the clone, so it never has to guess someone's year or subject. Null if they said nothing. */
export function standingFact(s: Standing): string | null {
  const year = s.year.toLowerCase();
  if (s.level === "college") return `Is ${year ? `a ${year}` : "an"} undergraduate${s.field ? ` studying ${s.field}` : ""}.`;
  if (s.level === "masters") return `Is a ${year ? `${year.replace(" ", "-")} ` : ""}master's student${s.field ? ` in ${s.field}` : ""}.`;
  if (s.level === "phd") return `Is a PhD student${year ? ` (${year})` : ""}${s.field ? ` in ${s.field}` : ""}.`;
  return s.field ? `Says this about what they do at the university: ${s.field}.` : null;
}

/** Reads a stored line back into its parts, including lines written before the taps existed ("Third-year · Economics"). */
export function parseStanding(line: string): Standing {
  const [first, ...rest] = line.split(" · ");
  const head = first.trim();
  const field = rest.join(" · ").trim().slice(0, MAX_FIELD);
  const yearOf = (level: string, text: string) => LEVELS.find((l) => l.id === level)!.years.find((y) => y.toLowerCase() === text.trim().toLowerCase()) ?? "";
  const college = yearOf("college", head);
  if (college || /^undergrad$/i.test(head)) return { level: "college", year: college, field };
  const grad = /^(Master's|PhD)(?:,\s*(.+))?$/i.exec(head);
  if (grad) {
    const level = /^phd$/i.test(grad[1]) ? "phd" : "masters";
    return { level, year: yearOf(level, grad[2] ?? ""), field };
  }
  // Their own words from the old free-text box: keep them as the field. A line from the
  // "Law, business or med" choice, since removed ("Professional school · Law"), lands here too.
  return { level: "", year: "", field: line.trim().slice(0, MAX_FIELD) };
}

// ---------------------------------------------------------------------------
// How a match reaches you
//
// A free-text box got answers like "instagram" or "phone number": the name of an app with
// no handle or number in it. When both people then said yes, there was nothing to reach
// each other with. So people pick a way, type the handle, number or address, and it is
// checked. It is still stored as one line in profiles.contact, the line a match sees:
//   "@alex.runs on Instagram"   "773 555 0123 (call or text)"   "alex@uchicago.edu"

export const CONTACT_WAYS: { id: string; label: string; ask: string; hint: string }[] = [
  { id: "instagram", label: "Instagram", ask: "Your Instagram handle", hint: "Just the handle, e.g. alex.runs" },
  { id: "phone", label: "Phone", ask: "Your number", hint: "For a call or a text, e.g. 773 555 0123" },
  { id: "email", label: "Email", ask: "Your email", hint: "e.g. alex@uchicago.edu" },
  { id: "other", label: "Something else", ask: "Where, and your name there", hint: "e.g. Snapchat: alex.runs" },
];

/** `way` is a CONTACT_WAYS id; `value` is what they typed for it. */
export type Contact = { way: string; value: string };
export const NO_CONTACT: Contact = { way: "", value: "" };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Words that name a way of reaching someone without saying who or where.
const JUST_A_WAY = new Set(
  "a an and at by call cell contact dm dms discord email facebook fb gmail handle hit id ig imessage insta instagram is it its line linkedin mail me message messenger mine mobile my no number numbers on or phone reach signal snap snapchat telegram text texting the tiktok to twitter up username via wechat whatsapp x".split(" "),
);

/** The line a match will see, or what is missing from what they typed. */
export function contactLine(c: Contact): { line: string } | { error: string } {
  const value = (typeof c.value === "string" ? c.value : "").replace(/\s+/g, " ").trim();
  if (c.way === "instagram") {
    // People paste "@name", a profile link, or "instagram: name". Keep the name. The label is
    // only a label when something separates it from the name: without that, the letters are
    // the start of the handle itself ("igor" lost its "ig" and was refused; "ignacio.r" was
    // saved as "@nacio.r").
    const handle = value
      .replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "")
      .replace(/^(instagram|insta|ig)(\s*[:\-]\s*|\s+)/i, "")
      .replace(/^@/, "")
      .replace(/[/?].*$/, "");
    if (!/^[A-Za-z0-9._]{1,30}$/.test(handle) || JUST_A_WAY.has(handle.toLowerCase())) return { error: "Type your Instagram handle, like alex.runs." };
    return { line: `@${handle} on Instagram` };
  }
  if (c.way === "phone") {
    const digits = value.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 15 || /[A-Za-z]/.test(value)) return { error: "That doesn't look like a full phone number." };
    return { line: `${value.replace(/[^\d+()\- ]/g, "").trim()} (call or text)` };
  }
  if (c.way === "email") {
    if (!EMAIL.test(value) || value.length > 100) return { error: "That doesn't look like an email address." };
    return { line: value };
  }
  if (c.way === "other") {
    const said = value.toLowerCase().split(/[^a-z0-9._@+]+/).filter(Boolean);
    // It has to say who, not only where: something that isn't just the name of an app.
    if (value.length < 4 || !said.some((w) => !JUST_A_WAY.has(w))) return { error: "Say where and who, for example Snapchat: alex.runs." };
    return { line: value.slice(0, 100) };
  }
  return { error: "Pick how a match can reach you." };
}

/** Reads a stored line back into its parts, including lines from the old free-text box. */
export function parseContact(line: string): Contact {
  const text = line.trim();
  const insta = /^@([A-Za-z0-9._]{1,30}) on Instagram$/i.exec(text);
  if (insta) return { way: "instagram", value: insta[1] };
  if (EMAIL.test(text)) return { way: "email", value: text };
  const number = text.replace(/\s*\(call or text\)$/i, "");
  if (!/[A-Za-z]/.test(number) && number.replace(/\D/g, "").length >= 7) return { way: "phone", value: number };
  return text ? { way: "other", value: text } : NO_CONTACT;
}

/** False for a stored line that a match couldn't use ("instagram", "my number"). */
export function contactWorks(line: string): boolean {
  return "line" in contactLine(parseContact(line));
}

/** Where tapping the contact goes, when there is somewhere to go. */
export function contactLink(line: string): { href: string; label: string } | null {
  const c = parseContact(line);
  if (!("line" in contactLine(c))) return null;
  if (c.way === "instagram") return { href: `https://instagram.com/${c.value}`, label: "Open Instagram" };
  if (c.way === "phone") return { href: `sms:${c.value.replace(/[^\d+]/g, "")}`, label: "Send a text" };
  if (c.way === "email") return { href: `mailto:${c.value}`, label: "Write an email" };
  return null;
}

export const MIN_ANSWER = 3;
export const MAX_ANSWER = 800;
export const MAX_FOLLOW_UPS = 3;

/** One tap each. `line` is the sentence the clone gets, written about the person. */
export const FACTS: { id: string; q: string; options: { label: string; line: string }[] }[] = [
  {
    id: "smoking",
    q: "Do you smoke or vape?",
    options: [
      { label: "Never", line: "Doesn't smoke or vape." },
      { label: "Sometimes", line: "Smokes or vapes sometimes, socially." },
      { label: "Yes", line: "Smokes or vapes regularly." },
    ],
  },
  {
    id: "drinking",
    q: "Do you drink?",
    options: [
      { label: "No", line: "Doesn't drink alcohol." },
      { label: "Socially", line: "Drinks socially." },
      { label: "Yes", line: "Drinks regularly and enjoys it." },
    ],
  },
  {
    id: "food",
    q: "How do you eat?",
    options: [
      { label: "Everything", line: "Eats everything, meat included." },
      { label: "Vegetarian", line: "Is vegetarian: no meat or fish." },
      { label: "Vegan", line: "Is vegan: no animal products." },
      { label: "Halal", line: "Eats halal." },
      { label: "Kosher", line: "Keeps kosher." },
    ],
  },
  {
    id: "coffee",
    q: "Coffee?",
    options: [
      { label: "Love it", line: "Drinks coffee and loves it." },
      { label: "Tea person", line: "Doesn't drink coffee; prefers tea." },
      { label: "Neither", line: "Doesn't drink coffee or tea." },
    ],
  },
  {
    id: "pets",
    q: "Pets?",
    options: [
      { label: "I have a dog", line: "Has a dog and loves dogs." },
      { label: "I have a cat", line: "Has a cat and loves cats." },
      { label: "Love them, none yet", line: "Loves animals but doesn't have a pet right now." },
      { label: "Not a pet person", line: "Is not a pet person and doesn't want one." },
      { label: "Allergic", line: "Is allergic to pets, so can't live with one." },
    ],
  },
  {
    id: "kids",
    q: "Kids someday?",
    options: [
      { label: "Yes", line: "Wants kids someday." },
      { label: "No", line: "Doesn't want kids." },
      { label: "Not sure", line: "Isn't sure yet about having kids." },
    ],
  },
  {
    id: "faith",
    q: "Is faith part of your life?",
    options: [
      { label: "Yes, a big part", line: "Faith is a big part of their life." },
      { label: "A little", line: "Faith is a small part of their life." },
      { label: "Not really", line: "Isn't religious." },
    ],
  },
  {
    id: "weekend",
    q: "Friday night?",
    options: [
      { label: "Out", line: "Likes going out on a Friday night." },
      { label: "In", line: "Likes staying in on a Friday night." },
      { label: "Depends", line: "Sometimes goes out on a Friday, sometimes stays in." },
    ],
  },
];

export type FactChoices = Record<string, string>; // fact id -> option label

/** Keeps only real fact ids with real option labels. Anything else is dropped. */
export function cleanFacts(raw: unknown): FactChoices {
  const out: FactChoices = {};
  if (!raw || typeof raw !== "object") return out;
  for (const f of FACTS) {
    const v = (raw as Record<string, unknown>)[f.id];
    if (typeof v === "string" && f.options.some((o) => o.label === v)) out[f.id] = v;
  }
  return out;
}

/** The sentences a clone gets for the facts this person tapped. */
export function factLines(choices: FactChoices): string[] {
  return FACTS.flatMap((f) => {
    const o = f.options.find((x) => x.label === choices[f.id]);
    return o ? [o.line] : [];
  });
}

// How the whole interview is stored in profiles.answers (one jsonb array, no schema
// change): the typed questions as "q0".."q7", follow-ups as "f0".., taps as "fact:<id>".
export type StoredAnswer = { id?: string; question: string; answer: string };

export function packAnswers(core: string[], followUps: { question: string; answer: string }[], facts: FactChoices): StoredAnswer[] {
  return [
    ...QUESTIONS.map((q, i) => ({ id: `q${i}`, question: q.q, answer: core[i] ?? "" })),
    ...followUps.map((f, i) => ({ id: `f${i}`, question: f.question, answer: f.answer })),
    ...FACTS.filter((f) => facts[f.id]).map((f) => ({ id: `fact:${f.id}`, question: f.q, answer: facts[f.id] })),
  ];
}

export function unpackAnswers(stored: StoredAnswer[]): { core: string[]; facts: FactChoices } {
  const legacy = stored.every((a) => !a.id); // saved before ids existed: the 8 questions, in order
  const core = QUESTIONS.map((_, i) => (legacy ? stored[i]?.answer : stored.find((a) => a.id === `q${i}`)?.answer) ?? "");
  const facts = cleanFacts(Object.fromEntries(stored.filter((a) => a.id?.startsWith("fact:")).map((a) => [a.id!.slice(5), a.answer])));
  return { core, facts };
}
