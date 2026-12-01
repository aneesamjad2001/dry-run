// Re-runs ONLY the judge on dates saved by `npm run eval`, and grades the new reports the
// same way. A change to the report prompt can be tried in a few minutes on the same
// conversations, instead of re-running every date and comparing different ones.
//
//   npm run rejudge -- scripts/out/eval-2026-11-30T21-42-11-087Z.json [more files] [pair ids]
//
// Prints, per date: whether the old and the new report name the planted clash, what is
// listed as still to find out, and the conversation starters.

import { generateText, Output } from "ai";
import { z } from "zod";
import { readFileSync } from "node:fs";
import { isOverloaded, isRateLimited, judge, modelFor, RateLimitedError, SMART_MODELS, type DateEvent, type Report } from "../lib/engine.ts";
import { PAIRS } from "./pairs.ts";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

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

// The same question scripts/eval.ts asks.
async function named(report: Report, clash: string): Promise<boolean> {
  const res = await patiently(() =>
    generateText({
      model: modelFor(SMART_MODELS[SMART_MODELS.length - 1]),
      maxRetries: 0,
      output: Output.object({ schema: z.object({ named: z.boolean(), why: z.string() }) }),
      prompt: `A date report lists these clashes:\n${report.clashes.map((c) => `- ${c.point} (${c.evidence})`).join("\n")}\n\nThe planted clash was: ${clash}\n\nDoes the report clearly name the planted clash (same underlying issue, not just a vague nod)? Answer named=true or false.`,
    }),
  );
  return res.output.named;
}

type Saved = { id: string; clash: string | null; events: DateEvent[]; report: Report; named: boolean | null };

// Arguments ending in .json are files; anything else is a pair id to keep (none = all).
const files = process.argv.slice(2).filter((a) => a.endsWith(".json"));
const only = process.argv.slice(2).filter((a) => !a.endsWith(".json"));
if (!files.length) {
  console.error("Give one or more files from scripts/out/.");
  process.exit(1);
}

const words = (s: string) => s.trim().split(/\s+/).length;
let total = 0;
let before = 0;
let after = 0;
let oldWords = 0;
let newWords = 0;

for (const file of files) {
  for (const saved of JSON.parse(readFileSync(file, "utf8")) as Saved[]) {
    const pair = PAIRS.find((p) => p.id === saved.id);
    // Pairs with nothing planted have no clash to name; the full eval scores those.
    if (!pair || !saved.clash || (only.length && !only.includes(saved.id))) continue;
    const report = await patiently(() => judge(saved.events, pair.a.name, pair.b.name));
    const ok = await named(report, saved.clash);
    total++;
    before += saved.named ? 1 : 0;
    after += ok ? 1 : 0;
    oldWords += saved.report.starters.reduce((n, s) => n + words(s), 0) / saved.report.starters.length;
    newWords += report.starters.reduce((n, s) => n + words(s), 0) / report.starters.length;
    console.log(`\n${saved.id.padEnd(12)} clash named: ${saved.named ? "yes" : "no "} -> ${ok ? "yes" : "no "}   held positions: ${report.held_positions ? "yes" : "no"}`);
    if (pair.unknown) console.log(`  should be still to find out: ${pair.unknown}`);
    console.log(`  still to find out: ${(report.open_questions ?? []).join(" | ") || "(nothing)"}`);
    for (const s of report.starters) console.log(`  ask: ${s}`);
    console.log(`  date idea: ${report.date_idea || "(none)"}`);
  }
}

console.log(`\nClash named: ${before}/${total} before, ${after}/${total} now`);
console.log(`Words per starter: ${Math.round(oldWords / total)} before, ${Math.round(newWords / total)} now`);
