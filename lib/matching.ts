// Match Night pairing. No imports, so it runs anywhere and is easy to test.
//
// Gale-Shapley needs two groups: one proposes, the other accepts or trades up, and the
// result is stable (no two people across the groups would both rather have each other).
// A room of people isn't two groups, so we make them:
//   1. Two people can be paired only if each is open to meeting the other.
//   2. Split the room in two so that as many of those possible pairs as we can cross the
//      split (for a room of women and men looking for each other, that is exactly women
//      on one side and men on the other). Ties go to the split people would like best.
//   3. Run Gale-Shapley across the split.
//   4. Anyone left over goes round again among themselves.

export type Seeker = {
  id: string;
  iAm: "woman" | "man" | "nonbinary" | null; // null = preferred not to say
  openTo: "women" | "men" | "everyone";
};

export type Prefs = Record<string, string[]>; // person id -> the others, favourite first

export function accepts(a: Seeker, b: Seeker): boolean {
  if (a.id === b.id) return false;
  if (a.openTo === "everyone") return true;
  return a.openTo === "women" ? b.iAm === "woman" : b.iAm === "man";
}

export const mutual = (a: Seeker, b: Seeker) => accepts(a, b) && accepts(b, a);

/**
 * Classic Gale-Shapley with incomplete lists. `prefs[x]` lists who x would accept,
 * favourite first; someone missing from a list is never matched to its owner.
 * Proposers get the best partner any stable matching can give them.
 */
export function galeShapley(proposers: string[], receivers: string[], prefs: Prefs): [string, string][] {
  const receiverSet = new Set(receivers);
  const rank = new Map(receivers.map((r) => [r, new Map((prefs[r] ?? []).map((p, i) => [p, i]))]));
  const list = new Map(proposers.map((p) => [p, (prefs[p] ?? []).filter((r) => receiverSet.has(r))]));
  const next = new Map(proposers.map((p) => [p, 0]));
  const holds = new Map<string, string>(); // receiver -> proposer they're holding on to
  const free = [...proposers];
  while (free.length) {
    const p = free.pop()!;
    const options = list.get(p)!;
    const i = next.get(p)!;
    if (i >= options.length) continue; // asked everyone they'd accept
    next.set(p, i + 1);
    const r = options[i];
    const mine = rank.get(r)!.get(p);
    if (mine === undefined) {
      free.push(p); // r wouldn't accept p
      continue;
    }
    const current = holds.get(r);
    if (current === undefined) holds.set(r, p);
    else if (mine < rank.get(r)!.get(current)!) {
      holds.set(r, p);
      free.push(current);
    } else free.push(p);
  }
  return [...holds].map(([r, p]) => [p, r]);
}

/** Splits people in two so the most possible pairs cross the split; ties go to `liking`, then to even sides. */
export function split(ids: string[], possible: (a: string, b: string) => boolean, liking: (a: string, b: string) => number): [string[], string[]] {
  const n = ids.length;
  if (n < 2) return [ids, []];
  const edge: boolean[][] = ids.map((a) => ids.map((b) => a !== b && possible(a, b)));
  const like: number[][] = ids.map((a) => ids.map((b) => (a === b ? 0 : liking(a, b))));
  const score = (side: boolean[]) => {
    let cut = 0;
    let liked = 0;
    let left = 0;
    for (let i = 0; i < n; i++) {
      if (side[i]) left++;
      for (let j = i + 1; j < n; j++) {
        if (side[i] !== side[j] && edge[i][j]) {
          cut++;
          liked += like[i][j];
        }
      }
    }
    return [cut, liked, -Math.abs(n - 2 * left)];
  };
  const better = (x: number[], y: number[]) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2];

  let best = ids.map((_, i) => i % 2 === 0);
  let bestScore = score(best);
  if (n <= 16) {
    // Small room: try every split (the first person stays on the left, so each is tried once).
    for (let mask = 0; mask < 1 << (n - 1); mask++) {
      const side = ids.map((_, i) => i === 0 || ((mask >> (i - 1)) & 1) === 1);
      const s = score(side);
      if (better(s, bestScore) > 0) [best, bestScore] = [side, s];
    }
  } else {
    // Big room: move one person at a time while it helps.
    for (let improved = true; improved; ) {
      improved = false;
      for (let i = 0; i < n; i++) {
        const side = best.slice();
        side[i] = !side[i];
        const s = score(side);
        if (better(s, bestScore) > 0) {
          [best, bestScore] = [side, s];
          improved = true;
        }
      }
    }
  }
  return [ids.filter((_, i) => best[i]), ids.filter((_, i) => !best[i])];
}

/** Pairs up a room. Returns the pairs and anyone who couldn't be paired this time. */
export function matchRoom(people: Seeker[], prefs: Prefs): { pairs: [string, string][]; unmatched: string[] } {
  const byId = new Map(people.map((p) => [p.id, p]));
  const possible = (a: string, b: string) => mutual(byId.get(a)!, byId.get(b)!);
  // Each list keeps only people who could really be paired with its owner; anyone the
  // ranking missed goes on the end, so a missing ranking never blocks a pair.
  const lists: Prefs = {};
  for (const p of people) {
    const ok = people.filter((q) => possible(p.id, q.id)).map((q) => q.id);
    const ranked = (prefs[p.id] ?? []).filter((id, i, all) => ok.includes(id) && all.indexOf(id) === i);
    lists[p.id] = [...ranked, ...ok.filter((id) => !ranked.includes(id))];
  }
  const liking = (a: string, b: string) => {
    const ia = lists[a].indexOf(b);
    const ib = lists[b].indexOf(a);
    return (ia < 0 ? 0 : people.length - ia) + (ib < 0 ? 0 : people.length - ib);
  };

  const pairs: [string, string][] = [];
  let left = people.map((p) => p.id);
  while (left.length >= 2) {
    const [a, b] = split(left, possible, liking);
    const made = galeShapley(a, b, lists);
    if (!made.length) break;
    pairs.push(...made);
    const taken = new Set(made.flat());
    left = left.filter((id) => !taken.has(id));
  }
  return { pairs, unmatched: left };
}
