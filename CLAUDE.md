# Dry Run: project context

Read README.md first. It covers the core task, the engine and the data access model.

## Hard rules
- Keys only in `.env.local` / Vercel env vars. Never read `.env*` (denied in `.claude/settings.json`). The author writes that file.
- The browser never talks to Supabase. All data goes through `lib/data.ts` on the server. Every function there returns only what the caller may see: never another person's `clone` or `answers`, and `contact` only when both said yes.
- What people say after a date follows the same rule: a clone rating and a "did you meet" answer go back only to the person who gave them. A "Not me" mark is the exception by design: it is shown to both people, and only the person whose clone said the line can set it.
- RLS stays ON with no policies on every table. Schema changes are new files in `supabase/migrations/`.
- The director's scene and every clone line pass `lib/guard.ts` before they are saved. Don't add a path that shows model output to the other person without it.
- Each clone call sees only its own profile; the judge sees only the transcript. Keep it that way: it is the privacy model.
- Access is UChicago-only by default. A guest (a verified email on another domain) gets only what answering an invite needs: `apiViewer({ guests: true })` and `requirePerson` mark those places in `lib/viewer.ts`. A new page or route stays members-only unless a guest truly needs it; Match Night, demo dates and creating invites never open to guests.
- Two calls read more than one profile, and both may write only something that gives no profile away: the director (a neutral situation) and the Match Night matchmaker (an order of labels, never shown to anyone). Don't add a third without the same guarantee.
- `lib/engine.ts` must stay free of Next-only imports (it runs from `scripts/eval.ts` under plain Node).
- Free tiers only. Run `/security-review` before shipping.

## Product direction (from TA feedback, Nov 2026)
- Dry Run is the step **between matching and meeting**: you invite a match you already have. No pool to browse (this solves cold start). Match Night (people in one room join with a code and are paired by Gale-Shapley) keeps that rule: you see who is in the room you walked into, then only your own pair.
- Warm and human, not techie: copy about people, clashes framed as "worth talking about", never a score.
- A few features done very well beat many half-built ones.
