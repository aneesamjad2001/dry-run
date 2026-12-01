import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanFacts, cleanStanding, contactLine, contactLink, contactWorks, factLines, parseContact, packAnswers, parseStanding, QUESTIONS, standingFact, standingLine, unpackAnswers } from "./questions.ts";

test("quick facts: only real options survive, and each becomes one sentence", () => {
  const facts = cleanFacts({ smoking: "Never", food: "Vegetarian", pets: "a dragon", made_up: "x", coffee: 3 });
  assert.deepEqual(facts, { smoking: "Never", food: "Vegetarian" });
  assert.deepEqual(factLines(facts), ["Doesn't smoke or vape.", "Is vegetarian: no meat or fish."]);
  assert.deepEqual(cleanFacts(null), {});
});

test("the interview round-trips through storage", () => {
  const core = QUESTIONS.map((_, i) => `answer ${i}`);
  const stored = packAnswers(core, [{ question: "Where is the line on dogs?", answer: "liking them is enough" }], { pets: "Allergic" });
  assert.equal(stored.length, QUESTIONS.length + 2);
  assert.deepEqual(unpackAnswers(stored), { core, facts: { pets: "Allergic" } });
});

test("interviews saved before facts existed still load", () => {
  const legacy = QUESTIONS.map((q, i) => ({ question: q.q, answer: `old ${i}` }));
  assert.deepEqual(unpackAnswers(legacy), { core: legacy.map((a) => a.answer), facts: {} });
  assert.deepEqual(unpackAnswers([]).core, QUESTIONS.map(() => ""));
});

test("where someone is at the university: one line for people, one sentence for the clone", () => {
  const ug = cleanStanding({ level: "college", year: "Third-year", field: "  Economics " });
  assert.equal(standingLine(ug), "Third-year · Economics");
  assert.equal(standingFact(ug), "Is a third-year undergraduate studying Economics.");

  const ms = cleanStanding({ level: "masters", year: "First year", field: "Computer Science" });
  assert.equal(standingLine(ms), "Master's, first year · Computer Science");
  assert.equal(standingFact(ms), "Is a first-year master's student in Computer Science.");

  const phd = cleanStanding({ level: "phd", year: "Years 3–4", field: "Physics" });
  assert.equal(standingLine(phd), "PhD, years 3–4 · Physics");
  assert.equal(standingFact(phd), "Is a PhD student (years 3–4) in Physics.");

  assert.equal(standingLine(cleanStanding({ level: "college" })), "Undergrad");
  // Nothing said: no line, and nothing for the clone to repeat.
  assert.equal(standingLine(cleanStanding({})), "");
  assert.equal(standingFact(cleanStanding({})), null);
});

test("only real levels and years survive, and a year has to belong to its level", () => {
  assert.deepEqual(cleanStanding({ level: "wizard", year: "Third-year", field: "x" }), { level: "", year: "", field: "x" });
  assert.deepEqual(cleanStanding({ level: "masters", year: "Fourth-year", field: 7 }), { level: "masters", year: "", field: "" });
  assert.equal(cleanStanding({ level: "phd", field: "a".repeat(200) }).field.length, 40);
  assert.deepEqual(cleanStanding("nope"), { level: "", year: "", field: "" });
});

test("a stored line reads back into its parts, including lines from the old free-text box", () => {
  for (const s of [
    { level: "college", year: "Third-year", field: "Economics" },
    { level: "college", year: "", field: "" },
    { level: "masters", year: "Second year", field: "Computer Science" },
    { level: "masters", year: "", field: "Public Policy" },
    { level: "phd", year: "Year 5+", field: "Physics" },
  ]) {
    assert.deepEqual(parseStanding(standingLine(s)), s);
  }
  // What the first version stored, and what the demo people have.
  assert.deepEqual(parseStanding("Fourth-year · Anthropology"), { level: "college", year: "Fourth-year", field: "Anthropology" });
  // Free text nobody could have predicted stays as their own words.
  assert.deepEqual(parseStanding("MPCS, part-time"), { level: "", year: "", field: "MPCS, part-time" });
  assert.deepEqual(parseStanding(""), { level: "", year: "", field: "" });
  // "Law, business or med" was a level once. A line it stored stays as it was, and a page
  // still open from then can't send that level any more.
  assert.deepEqual(parseStanding("Professional school · Law"), { level: "", year: "", field: "Professional school · Law" });
  assert.deepEqual(cleanStanding({ level: "professional", field: "Law" }), { level: "", year: "", field: "Law" });
});

test("a contact has to say who, not only where (people typed just \"instagram\" or \"phone number\")", () => {
  // The name of an app is not a way to reach anyone.
  for (const [way, value] of [["other", "instagram"], ["other", "phone number"], ["other", "my insta"], ["other", "dm me on ig"], ["instagram", "instagram"], ["instagram", ""], ["phone", "phone"], ["phone", "12345"], ["email", "email"], ["email", "alex@uchicago"], ["", "@alex.runs"]]) {
    assert.ok("error" in contactLine({ way, value }), `${way}: "${value}" should not pass`);
  }
  // What people actually paste for Instagram all comes out the same.
  for (const value of ["alex.runs", "@alex.runs", " @alex.runs ", "https://www.instagram.com/alex.runs/", "instagram.com/alex.runs?igsh=abc", "insta: alex.runs", "ig - alex.runs"].map((v) => v.replace(/^instagram\.com/, "https://instagram.com"))) {
    assert.deepEqual(contactLine({ way: "instagram", value }), { line: "@alex.runs on Instagram" }, value);
  }
  assert.deepEqual(contactLine({ way: "phone", value: "(773) 555-0123" }), { line: "(773) 555-0123 (call or text)" });
  assert.deepEqual(contactLine({ way: "phone", value: "+44 20 7946 0958" }), { line: "+44 20 7946 0958 (call or text)" });
  assert.deepEqual(contactLine({ way: "email", value: " alex@uchicago.edu " }), { line: "alex@uchicago.edu" });
  assert.deepEqual(contactLine({ way: "other", value: "Snapchat: alex.runs" }), { line: "Snapchat: alex.runs" });
  assert.deepEqual(contactLine({ way: "other", value: "whatsapp +1 773 555 0123" }), { line: "whatsapp +1 773 555 0123" });
});

test("a stored contact reads back into its parts, and old unusable ones are recognised", () => {
  for (const c of [{ way: "instagram", value: "alex.runs" }, { way: "phone", value: "773 555 0123" }, { way: "email", value: "alex@uchicago.edu" }, { way: "other", value: "Snapchat: alex.runs" }]) {
    const made = contactLine(c);
    assert.ok("line" in made);
    assert.deepEqual(parseContact(made.line), c);
    assert.equal(contactWorks(made.line), true);
  }
  // Lines from the old free-text box.
  assert.equal(contactWorks("@alex.runs on Instagram"), true);
  assert.equal(contactWorks("sam.e2e@example.com"), true);
  assert.equal(contactWorks("773-555-0123"), true);
  assert.equal(contactWorks("insta: sam_g"), true);
  assert.equal(contactWorks("instagram"), false);
  assert.equal(contactWorks("phone number"), false);
  assert.equal(contactWorks(""), false);
  assert.deepEqual(parseContact(""), { way: "", value: "" });
});

test("a contact that can be tapped goes somewhere", () => {
  assert.deepEqual(contactLink("@alex.runs on Instagram"), { href: "https://instagram.com/alex.runs", label: "Open Instagram" });
  assert.deepEqual(contactLink("+1 (773) 555-0123 (call or text)"), { href: "sms:+17735550123", label: "Send a text" });
  assert.deepEqual(contactLink("alex@uchicago.edu"), { href: "mailto:alex@uchicago.edu", label: "Write an email" });
  assert.equal(contactLink("Snapchat: alex.runs"), null);
  assert.equal(contactLink("instagram"), null);
});

test("an Instagram handle that starts with ig or insta keeps all its letters", () => {
  const line = (value: string) => contactLine({ way: "instagram", value });
  // The label used to be cut off even with nothing after it, which ate the start of real handles.
  assert.deepEqual(line("igor"), { line: "@igor on Instagram" });
  assert.deepEqual(line("ignacio.r"), { line: "@ignacio.r on Instagram" });
  assert.deepEqual(line("instagramlover"), { line: "@instagramlover on Instagram" });
  assert.deepEqual(line("insta_queen"), { line: "@insta_queen on Instagram" });
  assert.deepEqual(line("https://instagram.com/igor/"), { line: "@igor on Instagram" });
  assert.deepEqual(line("instagram.com/igor"), { line: "@igor on Instagram" });
  // A label with a separator is still read as a label.
  assert.deepEqual(line("ig: alex.runs"), { line: "@alex.runs on Instagram" });
  assert.deepEqual(line("instagram - alex.runs"), { line: "@alex.runs on Instagram" });
  assert.deepEqual(line("insta alex.runs"), { line: "@alex.runs on Instagram" });
  assert.deepEqual(line("IG:@alex.runs"), { line: "@alex.runs on Instagram" });
  // And the name of the app alone is still not a way to reach anyone.
  for (const just of ["instagram", "insta", "ig", "IG", "@instagram"]) assert.ok("error" in line(just), just);
  // A saved line reads back as usable, with a link to the right account.
  assert.equal(contactWorks("@igor on Instagram"), true);
  assert.deepEqual(contactLink("@ignacio.r on Instagram"), { href: "https://instagram.com/ignacio.r", label: "Open Instagram" });
});
