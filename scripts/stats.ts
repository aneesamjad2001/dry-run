// Adds up what people said after their dry runs: was the clone them, and did they meet?
// These are the product's two claims, measured with real people. It prints counts only:
// no names, no conversations, nobody's individual answer.
//
//   npm run stats
//
// Needs SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local (the same ones the app uses).

import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error("SUPABASE_URL and SUPABASE_SECRET_KEY are missing: add them to .env.local.");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });

type DateRow = { id: string; user_a: string; user_b: string | null; status: string; events: { speaker: string }[]; a_meet: boolean | null; b_meet: boolean | null; a_met: string | null; b_met: string | null };

/** Every row of a table, a page at a time: Supabase returns at most 1,000 rows per request. */
async function all<T>(table: string, columns: string): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(table).select(columns).order(columns.split(",")[0].trim()).range(from, from + 999);
    if (error) {
      console.error(`Couldn't read ${table}: ${error.message}\nHas supabase/migrations/20261130190000_fidelity_and_meetings.sql been run?`);
      process.exit(1);
    }
    rows.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) return rows;
  }
}

const pct = (n: number, of: number) => (of ? `${Math.round((100 * n) / of)}%` : "n/a");

const ratings = await all<{ date_id: string; user_id: string; rating: number }>("clone_ratings", "date_id, user_id, rating");
const flags = await all<{ date_id: string; user_id: string; line: number }>("line_flags", "date_id, user_id, line");
const dates = await all<DateRow>("dates", "id, user_a, user_b, status, events, a_meet, b_meet, a_met, b_met");
const byId = new Map(dates.map((d) => [d.id, d]));

// --- Did your clone sound like you? ---------------------------------------------------
const high = ratings.filter((r) => r.rating >= 4).length;
const mean = ratings.length ? ratings.reduce((n, r) => n + r.rating, 0) / ratings.length : 0;
console.log("Did your clone sound like you?  (1 = not me, 5 = that's me)");
console.log(`  answers: ${ratings.length}    4 or 5: ${high} (${pct(high, ratings.length)})    average: ${ratings.length ? mean.toFixed(1) : "n/a"}`);
console.log(`  ${[1, 2, 3, 4, 5].map((n) => `${n}: ${ratings.filter((r) => r.rating === n).length}`).join("   ")}`);

// --- "Not me" lines, among the dates where the person also gave a rating --------------
// (so the two numbers describe the same people)
let lines = 0;
let flagged = 0;
for (const r of ratings) {
  const d = byId.get(r.date_id);
  if (!d) continue;
  const side = d.user_a === r.user_id ? "a" : d.user_b === r.user_id ? "b" : null;
  if (!side) continue;
  lines += d.events.filter((e) => e.speaker === side).length;
  flagged += flags.filter((f) => f.date_id === r.date_id && f.user_id === r.user_id).length;
}
console.log(`\n"Not me" lines: ${flagged} of ${lines} clone lines in those dates (${pct(flagged, lines)})`);
console.log(`  (${flags.length} lines marked in all, by ${new Set(flags.map((f) => `${f.date_id}:${f.user_id}`)).size} people-on-a-date)`);

// --- Did you meet? ----------------------------------------------------------------------
const done = dates.filter((d) => d.status === "done");
const bothYes = done.filter((d) => d.a_meet === true && d.b_meet === true);
const met = bothYes.flatMap((d) => [d.a_met, d.b_met]).filter((m): m is string => !!m);
const pairsMet = bothYes.filter((d) => d.a_met === "yes" || d.b_met === "yes").length;
console.log(`\nDry runs finished: ${done.length}    both said yes: ${bothYes.length}`);
console.log(`Did you two meet?  answers: ${met.length}    yes: ${met.filter((m) => m === "yes").length}    not yet: ${met.filter((m) => m === "not_yet").length}    no: ${met.filter((m) => m === "no").length}`);
console.log(`  pairs where at least one says they met: ${pairsMet} of ${bothYes.length} (${pct(pairsMet, bothYes.length)})`);

console.log("\nThese are self-reports from whoever chose to answer, including test accounts. Read small numbers as small.");
