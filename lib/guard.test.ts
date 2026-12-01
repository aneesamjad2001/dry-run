import test from "node:test";
import assert from "node:assert/strict";
import { words, sharedRun, identifiers, leaked, echoesInstructions } from "./guard.ts";

test("words: punctuation, case, accents and apostrophes", () => {
  assert.deepEqual(words("Don't—EVER, Café! L’été déjà"), ["dont", "ever", "cafe", "lete", "deja"]);
});

test("sharedRun: finds the first normalised eight-word repeat", () => {
  const source = "one two three four five six seven eight";
  assert.equal(sharedRun(source, source), source);
  assert.equal(sharedRun("ONE, two THREE! four five six seven EIGHT.", source), source);
  assert.equal(sharedRun("one two three four five six seven", source), null);
  assert.equal(sharedRun("short", "also short"), null);
  assert.equal(sharedRun("ONE", "one", 0), "one");
});

test("identifiers: normalises and deduplicates contacts", () => {
  assert.deepEqual(identifiers("A@EXAMPLE.COM a@example.com +1 (312) 555-1234 @Alex.runs"),
    ["a@example.com", "13125551234", "@alex.runs"]);
});

test("leaked: catches profile text but accepts a neutral scene", () => {
  const profile = "She sends money home and pays part of her own tuition every single month while studying.";
  assert.equal(leaked("She sends money home and pays part of her own tuition every single month.", [profile]),
    "she sends money home and pays part of");
  const scene = "A friend offers two cheap tickets for a weekend trip that needs an answer tonight. Could this work for you two?";
  assert.equal(leaked(scene, [profile, "He loves hiking, works as a designer, and saves for a home."]), null);
});

test("leaked: catches short identifiers and respects public identifiers", () => {
  const profile = "Email Alex@Example.com or call +1 (312) 555-1234; handle @alex.runs";
  assert.equal(leaked("Contact alex@example.com", [profile]), "alex@example.com");
  assert.equal(leaked("Call 1-312-555-1234", [profile]), "13125551234");
  assert.equal(leaked("Follow @ALEX.RUNS", [profile]), "@alex.runs");
  assert.equal(leaked("Contact alex@example.com", [profile], { allow: ["ALEX@EXAMPLE.COM"] }), null);
});

test("leaked: skips allowed runs and continues looking", () => {
  const first = "one two three four five six seven eight";
  const second = "red blue green yellow orange purple white black";
  assert.equal(leaked(first, [`${first} ${second}`], { allow: [first] }), null);
  assert.equal(leaked(`${first}. ${second}`, [`${first} ${second}`], { allow: [first] }),
    "two three four five six seven eight red");
});

test("echoesInstructions: catches markers and rule repeats, not ordinary lines", () => {
  const rules = [
    'Say lightly, in Theo\'s voice, that it\'s one for when you meet ("ha, ask me that one in person"), then move to something the profile does cover.',
    "Always keep the private background out of the conversation with your date.",
  ];
  assert.equal(echoesInstructions("[Note for you only, not part of the conversation...]", rules), true);
  assert.equal(echoesInstructions("Keep the private background out of the conversation with your date", rules), true);
  assert.equal(echoesInstructions("ha, ask me that one in person. what do you do on weekends?", rules), false);
  assert.equal(echoesInstructions("i'm a pretty strict saver, a $300 weekend is my whole monthly budget", rules), false);
});
