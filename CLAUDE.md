# Dry Run: project context

Read README.md first. It covers the core task, the engine and the data access model.

## Hard rules
- Keys only in `.env.local` / Vercel env vars. Never read `.env*` (denied in `.claude/settings.json`). The author writes that file.
- The browser never talks to Supabase. All data goes through `lib/data.ts` on the server. Every function there returns only what the caller may see: never another person's `clone` or `answers`, and `contact` only when both said yes.
- RLS stays ON with no policies on every table. Schema changes are new files in `supabase/migrations/`.
- Each clone call sees only its own profile; the judge sees only the transcript. Keep it that way: it is the privacy model.
- Two calls read more than one profile, and both may write only something that gives no profile away: the director (a neutral situation) and the Match Night matchmaker (an order of labels, never shown to anyone). Don't add a third without the same guarantee.
- `lib/engine.ts` must stay free of Next-only imports (it runs from `scripts/eval.ts` under plain Node).
- Free tiers only. Run `/security-review` before shipping.

## Product direction (from TA feedback, Nov 2026)
- Dry Run is the step **between matching and meeting**: you invite a match you already have. No pool to browse (this solves cold start). Match Night (people in one room join with a code and are paired by Gale-Shapley) keeps that rule: you see who is in the room you walked into, then only your own pair.
- Warm and human, not techie: copy about people, clashes framed as "worth talking about", never a score.
- A few features done very well beat many half-built ones.
