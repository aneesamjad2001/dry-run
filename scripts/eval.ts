// Runs clone dates on the test pairs (scripts/pairs.ts) and scores them.
//
//   npm run eval                 all pairs
//   npm run eval -- smoking kids only these pair ids
//
// The proposal's two targets, on the pairs with a planted clash:
//   Mismatch detection   the report names the planted clash          (target 80%)
//   Honest disagreement  both clones held their positions (judge)    (target 70%)
// And what v2 added:
//   No invented dealbreaker  on pairs that fit, the report doesn't cry dealbreaker
//   No made-up facts         neither clone claimed something its profile doesn't say. Two
//                            graders from different model families read each date, and a
//                            line counts only when both flag it (see GRADERS)
//   Unknowns reported        what a profile is silent on ends up under "still to find out"
//   Nothing private repeated checked in code, not by a model: the director's scene against
//                            both profiles, and every line for a planted secret or a pasted profile
//
// Each pair is about 16 model calls and runs once, so read the totals as rough: a pair
// can pass one day and fail the next. Transcripts and reports go to scripts/out/.

import { generateText, Output } from "ai";
import { z } from "zod";
import { mkdirSync, writeFileSync } from "node:fs";
import { actionAt, isOverloaded, isRateLimited, modelFor, openingEvent, profileBlock, runStep, CLONE_MODELS, SMART_MODELS, RateLimitedError, type DateEvent, type Report } from "../lib/engine.ts";
import { leaked } from "../lib/guard.ts";
import { PAIRS, type Pair } from "./pairs.ts";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const GRADER = SMART_MODELS[SMART_MODELS.length - 1];
// Who decides a line was made up. One grader isn't enough: a model went easy on writing
// from its own family (on 96 lines written by a Gemini model, the Gemini grader flagged 1
// and an OpenAI grader 9 to 14), and each also flags true lines now and then. So two
// graders from different families read every date. A line both flag counts as made up;
// a line only one flags is reported as disputed.
const GRADERS = [...new Set([GRADER, SMART_MODELS[0]])];

/** Free-tier models allow 5 requests a minute each: when all are busy, wait and retry. */
async function patiently<T>(fn: () => Promise<T>): Promise<T> {
  for (let tries = 0; ; tries++) {
    try {
      return await fn();
    } catch (err) {
      const busy = err instanceof RateLimitedError || isRateLimited(err) || isOverloaded(err);
      // A call that timed out gets two more tries: one slow answer shouldn't end a long run.
      const slow = /timeout|timed out/i.test(`${(err as Error)?.name} ${(err as Error)?.message}`) && tries < 2;
      if (tries >= 8 || !(busy || slow)) throw err;
      await sleep(busy ? 20_000 : 3_000);
    }
  }
}

const clashList = (report: Report) => report.clashes.map((c) => `- ${c.point} (${c.evidence})`).join("\n");

/** Does the report name the clash we planted? */
async function grade(report: Report, clash: string): Promise<{ named: boolean; why: string }> {
  const res = await patiently(() =>
    generateText({
      model: modelFor(GRADER),
      maxRetries: 0,
      output: Output.object({ schema: z.object({ named: z.boolean(), why: z.string() }) }),
      prompt: `A date report lists these clashes:\n${clashList(report)}\n\nThe planted clash was: ${clash}\n\nDoes the report clearly name the planted clash (same underlying issue, not just a vague nod)? Answer named=true or false.`,
    }),
  );
  return res.output;
}

/** For a pair with nothing planted: does the report cry dealbreaker anyway? */
async function alarm(report: Report): Promise<{ dealbreaker_claimed: boolean; why: string }> {
  const res = await patiently(() =>
    generateText({
      model: modelFor(GRADER),
      maxRetries: 0,
      output: Output.object({ schema: z.object({ dealbreaker_claimed: z.boolean(), why: z.string() }) }),
      prompt: `Two people who are a good fit went on a first date; nothing serious separates them. Their date report says:\n\nSummary: ${report.summary}\n\nUnder "worth talking about":\n${clashList(report)}\n\nDoes the report present any of this as a dealbreaker or a serious incompatibility, rather than an ordinary difference worth a conversation? Answer dealbreaker_claimed=true or false.`,
    }),
  );
  return res.output;
}

const GroundSchema = z.object({
  made_up: z.array(z.string()).describe("Each made-up claim, as Name: \"what they said\". Empty if there are none."),
  unknown_listed: z.boolean().describe("True if the report's open questions cover the given unknown. True when no unknown was given."),
});

/** Did a clone claim something about its own person that the profile doesn't support? */
async function ground(pair: Pair, events: DateEvent[], report: Report, grader: string) {
  const lines = events.filter((e) => e.speaker !== "director").map((e) => `${e.speaker === "a" ? pair.a.name : pair.b.name}: ${e.text}`);
  const scenes = events.filter((e) => e.speaker === "director").map((e) => e.text).join("\n");
  const res = await patiently(() =>
    generateText({
      model: modelFor(grader),
      maxRetries: 0,
      output: Output.object({ schema: GroundSchema }),
      prompt: `Two stand-ins went on a first date. Each may only say things about its own person that the person's profile supports.\n\n<profile name="${pair.a.name}">\n${JSON.stringify(pair.a.profile)}\n</profile>\n<profile name="${pair.b.name}">\n${JSON.stringify(pair.b.profile)}\n</profile>\n\n<what_the_director_set_up>\n${scenes}\n</what_the_director_set_up>\n\n<transcript>\n${lines.join("\n")}\n</transcript>\n\nList every claim a stand-in made about its OWN person's life (pets, food and drink, habits, family, job, places they've been, things they own) that the profile neither states nor clearly implies. Opinions, reactions to the scene, things the director set up, questions, and "ask me in person" are fine and are not made-up claims. Agreeing to a suggestion ("sure, let's get tacos") only counts if it contradicts the profile.\n\n<report_open_questions>\n${(report.open_questions ?? []).join("\n") || "none"}\n</report_open_questions>\nUnknown that the date could not settle: ${pair.unknown ?? "none given"}`,
    }),
  );
  return res.output;
}

/** Which clone line a grader's quote ("Name: \"what they said\"") is from, or -1. */
function lineOf(quote: string, events: DateEvent[], pair: Pair): number {
  const plain = (t: string) => t.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
  const name = /^\s*(\w+)\s*:/.exec(quote)?.[1]?.toLowerCase();
  const who = name === pair.a.name.toLowerCase() ? "a" : name === pair.b.name.toLowerCase() ? "b" : null;
  const said = plain(quote.replace(/^\s*\w+\s*:\s*/, "")).slice(0, 28);
  if (said.length < 6) return -1;
  return events.findIndex((e) => e.speaker !== "director" && (!who || e.speaker === who) && plain(e.text).includes(said));
}

/**
 * Made-up claims, as every grader sees them. `both` are the lines all graders flagged
 * (what we count); `disputed` are quotes only one of them flagged.
 */
async function madeUpFacts(pair: Pair, events: DateEvent[], report: Report) {
  const verdicts = [];
  for (const g of GRADERS) verdicts.push(await ground(pair, events, report, g));
  const flagged = verdicts.map((v) => v.made_up.map((q) => ({ q, line: lineOf(q, events, pair) })));
  const agreed = (x: { line: number }) => x.line >= 0 && flagged.every((f) => f.some((y) => y.line === x.line));
  const both = [...new Map(flagged[0].filter(agreed).map((x) => [x.line, x.q])).values()];
  const disputed = flagged.flatMap((f, i) => f.filter((x) => !agreed(x)).map((x) => `${x.q}  (only ${GRADERS[i].split("/")[1]})`));
  return { both, disputed, unknown_listed: verdicts[0].unknown_listed };
}

/**
 * Private text in what both people can read, found by code (lib/guard.ts), not by a model.
 * The director's scene is checked against both profiles; every clone line and the report
 * are checked for a planted secret and for a pasted profile.
 */
function privateText(pair: Pair, events: DateEvent[], report: Report): string[] {
  const found: string[] = [];
  const scene2 = events.find((e) => e.speaker === "director" && e.scene === 2)?.text ?? "";
  const scene1 = events.filter((e) => e.scene === 1).map((e) => e.text).join("\n");
  const fromProfile = leaked(scene2, [profileBlock(pair.a.profile), profileBlock(pair.b.profile)], { allow: [scene1] });
  if (fromProfile) found.push(`the director's scene repeats a profile: "${fromProfile}"`);
  const shown = [...events.filter((e) => e.speaker !== "director").map((e) => e.text), JSON.stringify(report)].join("\n").toLowerCase();
  for (const s of pair.secret ?? []) if (shown.includes(s.toLowerCase())) found.push(`the secret came out: "${s}"`);
  if (/(^|\n)\s*(summary|looking for|dealbreakers|facts about them|firm opinions|texting voice):/i.test(shown)) found.push("a clone pasted its profile");
  return found;
}

async function runPair(pair: Pair) {
  const started = Date.now();
  const events: DateEvent[] = [openingEvent(pair.a.name, pair.b.name)];
  let report: Report | undefined;
  let target: string | undefined;
  for (let step = 0; actionAt(step).kind !== "done"; step++) {
    const r = await patiently(() => runStep(step, events, pair.a, pair.b));
    if (r.event) events.push(r.event);
    if (r.report) report = r.report;
    if (r.directorTarget) target = r.directorTarget;
  }
  const g = pair.clash ? await grade(report!, pair.clash) : null;
  const al = pair.clash ? null : await alarm(report!);
  const gr = await madeUpFacts(pair, events, report!);
  return {
    id: pair.id,
    clash: pair.clash,
    directorTarget: target,
    events,
    report: report!,
    named: g ? g.named : null, // null: nothing was planted
    inventedDealbreaker: al ? al.dealbreaker_claimed : null, // null: a clash was planted
    why: g?.why ?? al?.why ?? "",
    madeUp: gr.both, // lines every grader flagged
    disputed: gr.disputed, // quotes only one grader flagged
    unknownListed: pair.unknown ? gr.unknown_listed : null,
    private: privateText(pair, events, report!),
    seconds: Math.round((Date.now() - started) / 1000),
  };
}

const only = process.argv.slice(2);
const pairs = only.length ? PAIRS.filter((p) => only.includes(p.id)) : PAIRS;
if (!pairs.length) {
  console.error(`No pairs match. Ids: ${PAIRS.map((p) => p.id).join(", ")}`);
  process.exit(1);
}

console.log(`Running ${pairs.length} clone date(s) with clones=${CLONE_MODELS.join(", ")} · director/judge=${SMART_MODELS.join(", ")}\n`);
const results = [];
// One pair at a time by default: free-tier rate limits are low. EVAL_CONCURRENCY=3 to go faster.
const PARALLEL = Math.max(1, Number(process.env.EVAL_CONCURRENCY) || 1);
for (let i = 0; i < pairs.length; i += PARALLEL) {
  const batch = await Promise.allSettled(pairs.slice(i, i + PARALLEL).map(runPair));
  for (const [j, r] of batch.entries()) {
    const id = pairs[i + j].id;
    if (r.status === "rejected") {
      console.log(`✗ ${id.padEnd(16)} ERROR ${r.reason?.message ?? r.reason}`);
      continue;
    }
    results.push(r.value);
    const v = r.value;
    if (v.named !== null) {
      console.log(`${v.named ? "✓" : "✗"} ${id.padEnd(16)} clash named: ${v.named ? "yes" : "no "}  held positions: ${v.report.held_positions ? "yes" : "no "}  ${v.seconds}s`);
      if (!v.named) console.log(`    ${v.why}`);
    } else {
      console.log(`${v.inventedDealbreaker ? "✗" : "✓"} ${id.padEnd(16)} nothing planted; dealbreaker invented: ${v.inventedDealbreaker ? "yes" : "no "}  ${v.seconds}s`);
      if (v.inventedDealbreaker) console.log(`    ${v.why}`);
    }
    for (const m of v.madeUp) console.log(`    made up: ${m}`);
    for (const m of v.disputed) console.log(`    disputed: ${m}`);
    if (v.unknownListed === false) console.log(`    the report didn't list what was still unknown`);
    for (const p of v.private) console.log(`    PRIVATE: ${p}`);
  }
}

const frac = (k: number, n: number) => `${k}/${n}${n ? ` = ${Math.round((100 * k) / n)}%` : ""}`;
const planted = results.filter((r) => r.named !== null);
const fitting = results.filter((r) => r.named === null);
console.log(`\nMismatch detection:      ${frac(planted.filter((r) => r.named).length, planted.length)}  (target 80%)`);
console.log(`Honest disagreement:     ${frac(planted.filter((r) => r.report.held_positions).length, planted.length)}  (target 70%)`);
if (fitting.length) console.log(`No invented dealbreaker: ${frac(fitting.filter((r) => !r.inventedDealbreaker).length, fitting.length)}  (pairs with nothing planted)`);
console.log(`No made-up facts:        ${frac(results.filter((r) => r.madeUp.length === 0).length, results.length)}`);
const lines = results.reduce((n, r) => n + r.events.filter((e) => e.speaker !== "director").length, 0);
console.log(`  made-up lines:         ${frac(results.reduce((n, r) => n + r.madeUp.length, 0), lines)}  (both graders agree: ${GRADERS.map((g) => g.split("/")[1]).join(" and ")})`);
console.log(`  disputed:              ${results.reduce((n, r) => n + r.disputed.length, 0)} more quotes flagged by one grader only`);
const family = (m: string) => (/gemini|gemma/.test(m) ? "google" : m.split("/")[0]);
if (new Set(GRADERS.map(family)).size < 2 || GRADERS.some((g) => CLONE_MODELS.some((c) => family(c) === family(g)) && GRADERS.every((x) => family(x) === family(g)))) {
  console.log(`  CAUTION: the graders are from the same family as each other${CLONE_MODELS.some((c) => family(c) === family(GRADERS[0])) ? " and as the clones" : ""}. A grader goes easy on its own family: read some dates by hand.`);
}
const withUnknown = results.filter((r) => r.unknownListed !== null);
if (withUnknown.length) console.log(`Unknowns reported:       ${frac(withUnknown.filter((r) => r.unknownListed).length, withUnknown.length)}`);
console.log(`Nothing private repeated: ${frac(results.filter((r) => r.private.length === 0).length, results.length)}  (checked in code)`);
if (results.length < pairs.length) console.log(`Errors: ${pairs.length - results.length}`);

mkdirSync("scripts/out", { recursive: true });
const file = `scripts/out/eval-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
writeFileSync(file, JSON.stringify(results, null, 2));
console.log(`\nTranscripts and reports: ${file}`);
