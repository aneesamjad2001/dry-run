// The privacy model says a private profile never reaches the other person, and a clone
// never shows its instructions. The prompts ask for that; this checks it. Two places
// could leak: the director's scene (it reads both profiles) and a clone line that
// repeats its own rules or private note.
//
// It catches text repeated word for word (and emails, phone numbers and @handles, which
// are too short for that), not a paraphrase. It is a guard, not a guarantee.
// No imports, so it runs anywhere and is easy to test. Written by Codex, reviewed by Claude.

/** Lowercased words with punctuation and accents removed, so "Don't—ever" and "dont ever" compare equal. */
export function words(text: string): string[] {
  return text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/(?<=[\p{L}\p{N}])['’](?=[\p{L}\p{N}])/gu, "")
    .split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

function shingles(text: string, min: number): string[] {
  const parts = words(text);
  return Array.from({ length: Math.max(0, parts.length - min + 1) }, (_, i) => parts.slice(i, i + min).join(" "));
}

/** The first run of `min` or more consecutive words that `output` shares with `source`, or null. */
export function sharedRun(output: string, source: string, min = 8): string | null {
  min = Math.max(1, Math.floor(min));
  const sourceRuns = new Set(shingles(source, min));
  return shingles(output, min).find((run) => sourceRuns.has(run)) ?? null;
}

/** Emails, phone numbers (7+ digits, returned as digits) and @handles in a text. */
export function identifiers(text: string): string[] {
  const found = new Set<string>();
  const pattern = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+|@[a-z0-9_][a-z0-9_.-]{2,}|\+?\d[\d\s.()\-]*\d/gi;
  for (const match of text.matchAll(pattern)) {
    const value = match[0].toLowerCase();
    if (/^\+?\d/.test(value)) {
      const digits = value.replace(/\D/g, "");
      if (digits.length >= 7) found.add(digits);
    } else found.add(value.replace(/[.-]+$/, ""));
  }
  return [...found];
}

/**
 * Private text showing up in something about to be shown to the other person. Returns
 * what leaked, or null. `allow` is text both people have already seen (the conversation
 * so far): repeating that is not a leak.
 */
export function leaked(output: string, privateTexts: string[], opts: { min?: number; allow?: string[] } = {}): string | null {
  const min = Math.max(1, Math.floor(opts.min ?? 8));
  const allow = opts.allow ?? [];
  const contains = (text: string, id: string) => /^\d+$/.test(id)
    ? text.replace(/\D/g, "").includes(id)
    : text.toLowerCase().includes(id);
  const allowedRuns = new Set(allow.flatMap((text) => shingles(text, min)));
  const outputRuns = shingles(output, min);
  for (const privateText of privateTexts) {
    for (const id of identifiers(privateText)) {
      if (contains(output, id) && !allow.some((text) => contains(text, id))) return id;
    }
    const privateRuns = new Set(shingles(privateText, min));
    const run = outputRuns.find((part) => privateRuns.has(part) && !allowedRuns.has(part));
    if (run) return run;
  }
  return null;
}

/** True when a clone line repeats our own instructions or its private note instead of speaking. */
export function echoesInstructions(line: string, instructions: string[], opts: { min?: number } = {}): boolean {
  const markers = ["note for you only", "not part of the conversation", "how to play it", "<profile>", "</profile>", "stand-in built from"];
  return markers.some((marker) => line.toLowerCase().includes(marker)) ||
    instructions.some((instruction) => sharedRun(line, instruction, opts.min) !== null);
}
