import test from "node:test";
import assert from "node:assert/strict";
import { accepts, galeShapley, matchRoom, split, type Prefs, type Seeker } from "./matching.ts";

const s = (id: string, iAm: Seeker["iAm"], openTo: Seeker["openTo"]): Seeker => ({ id, iAm, openTo });

/** True if some proposer and receiver would both rather have each other than who they got. */
function unstable(pairs: [string, string][], proposers: string[], receivers: string[], prefs: Prefs): boolean {
  const partner = new Map(pairs.flatMap(([p, r]) => [[p, r], [r, p]] as [string, string][]));
  const prefers = (x: string, y: string) => {
    const i = prefs[x].indexOf(y);
    const cur = partner.get(x);
    return i >= 0 && (cur === undefined || i < prefs[x].indexOf(cur));
  };
  return proposers.some((p) => receivers.some((r) => prefers(p, r) && prefers(r, p)));
}

test("Gale-Shapley: the textbook example gives the proposer-optimal stable matching", () => {
  const prefs: Prefs = {
    a: ["x", "y", "z"], b: ["y", "x", "z"], c: ["x", "y", "z"],
    x: ["b", "a", "c"], y: ["a", "b", "c"], z: ["a", "b", "c"],
  };
  const pairs = galeShapley(["a", "b", "c"], ["x", "y", "z"], prefs);
  assert.deepEqual(Object.fromEntries(pairs), { a: "x", b: "y", c: "z" });
  assert.equal(unstable(pairs, ["a", "b", "c"], ["x", "y", "z"], prefs), false);
});

test("Gale-Shapley: stable on many random rooms, and nobody is paired with someone they left off their list", () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const shuffle = <T,>(xs: T[]) => xs.map((x) => [rnd(), x] as const).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
  for (let round = 0; round < 200; round++) {
    const n = 1 + Math.floor(rnd() * 6);
    const m = 1 + Math.floor(rnd() * 6);
    const ps = Array.from({ length: n }, (_, i) => `p${i}`);
    const rs = Array.from({ length: m }, (_, i) => `r${i}`);
    const prefs: Prefs = {};
    for (const p of ps) prefs[p] = shuffle(rs).slice(0, 1 + Math.floor(rnd() * m));
    for (const r of rs) prefs[r] = shuffle(ps).slice(0, 1 + Math.floor(rnd() * n));
    const pairs = galeShapley(ps, rs, prefs);
    for (const [p, r] of pairs) assert.ok(prefs[p].includes(r) && prefs[r].includes(p));
    assert.equal(new Set(pairs.flat()).size, pairs.length * 2, "nobody is in two pairs");
    assert.equal(unstable(pairs, ps, rs, prefs), false);
  }
});

test("who is open to whom", () => {
  assert.equal(accepts(s("a", "woman", "men"), s("b", "man", "women")), true);
  assert.equal(accepts(s("a", "woman", "men"), s("b", "woman", "everyone")), false);
  assert.equal(accepts(s("a", null, "everyone"), s("b", "nonbinary", "everyone")), true);
  assert.equal(accepts(s("a", "man", "women"), s("b", null, "everyone")), false); // b didn't say
});

test("a room of women and men looking for each other splits into women and men", () => {
  const room = [s("w1", "woman", "men"), s("m1", "man", "women"), s("w2", "woman", "men"), s("m2", "man", "women")];
  const ok = (a: string, b: string) => a[0] !== b[0];
  const [left, right] = split(room.map((p) => p.id), ok, () => 0);
  assert.deepEqual([left.sort(), right.sort()], [["w1", "w2"], ["m1", "m2"]]);
});

test("matchRoom: everyone open to everyone gets paired, by what they'd like", () => {
  const room = ["a", "b", "c", "d"].map((id) => s(id, null, "everyone"));
  const prefs: Prefs = { a: ["b", "c", "d"], b: ["a", "c", "d"], c: ["d", "a", "b"], d: ["c", "a", "b"] };
  const { pairs, unmatched } = matchRoom(room, prefs);
  assert.deepEqual(pairs.map((p) => [...p].sort().join("")).sort(), ["ab", "cd"]);
  assert.deepEqual(unmatched, []);
});

test("matchRoom: never pairs two people who aren't open to each other; odd one out is unmatched", () => {
  const room = [s("w1", "woman", "men"), s("w2", "woman", "women"), s("w3", "woman", "women"), s("m1", "man", "women"), s("m2", "man", "men")];
  const { pairs, unmatched } = matchRoom(room, {});
  assert.deepEqual(pairs.map((p) => [...p].sort().join("+")).sort(), ["m1+w1", "w2+w3"]);
  assert.deepEqual(unmatched, ["m2"]);
});

test("matchRoom: a second round pairs people the first split left on the same side", () => {
  // Two women open to women and two men open to men: no split can put both possible
  // pairs across it, so the second pair is made in a second round.
  const room = [s("w1", "woman", "women"), s("w2", "woman", "women"), s("m1", "man", "men"), s("m2", "man", "men")];
  const { pairs, unmatched } = matchRoom(room, {});
  assert.deepEqual(pairs.map((p) => [...p].sort().join("+")).sort(), ["m1+m2", "w1+w2"]);
  assert.deepEqual(unmatched, []);
});

test("matchRoom: a ranking that names strangers or repeats people is ignored safely", () => {
  const room = [s("a", null, "everyone"), s("b", null, "everyone")];
  const { pairs } = matchRoom(room, { a: ["zzz", "b", "b"], b: [] });
  assert.equal(pairs.length, 1);
});
