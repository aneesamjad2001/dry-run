import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanFacts, cleanStanding, factLines, packAnswers, parseStanding, QUESTIONS, standingFact, standingLine, unpackAnswers } from "./questions.ts";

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

  assert.equal(standingLine(cleanStanding({ level: "professional", field: "Law" })), "Professional school · Law");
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
    { level: "professional", year: "", field: "Law" },
  ]) {
    assert.deepEqual(parseStanding(standingLine(s)), s);
  }
  // What the first version stored, and what the demo people have.
  assert.deepEqual(parseStanding("Fourth-year · Anthropology"), { level: "college", year: "Fourth-year", field: "Anthropology" });
  // Free text nobody could have predicted stays as their own words.
  assert.deepEqual(parseStanding("MPCS, part-time"), { level: "", year: "", field: "MPCS, part-time" });
  assert.deepEqual(parseStanding(""), { level: "", year: "", field: "" });
});
