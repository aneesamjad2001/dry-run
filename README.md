# Dry Run

**A first date before the first date.** You matched with someone, but the chat is going
nowhere. Send them a Dry Run link: your AI clones go on a first date, and you both get a
real reason to meet. You see where you click, where you'd clash, and three things to ask
each other. If you both say yes, you swap contacts.

Design, Build, Ship (MPCS 51238), Autumn 2026 · Anees Amjad · Focus: **AI**

**Live:** https://dry-run-eta.vercel.app (sign in with a @uchicago.edu email)

**Watch a sample date, no sign-in:** https://dry-run-eta.vercel.app/sample

## The core task (v1)

1. Sign in with a UChicago email.
2. Build your clone in about 5 minutes: quick facts you tap (smoking, food, pets…), questions in your own words (typed or spoken), and up to three follow-ups written for you. Then "Does this sound like you?"
3. Invite your match with a link, or try a demo person first.
4. Watch the two clones on a first date, live.
5. Read "Before you meet…": where you click, what's worth talking about, what's still to find out, questions to ask. No score.
6. "Want to meet?" If you both say yes, you see each other's contact.

Photos are optional. If you add one, only the people you invite or do a dry run with can
see it. The demo people have illustrated portraits.

**The sample date (`/sample`)** is one real dry run between two made-up students, saved in
`lib/sample.ts` and played back line by line with its report. It needs no sign-in and makes
no model calls, so anyone can see what a dry run is in a minute, even when the free models
are busy.

## How the AI works (`lib/engine.ts`)

A dry run is a fixed schedule of 14 steps. Each step is one model call, so the browser asks
for the next step, shows it, and asks again. That gives a live view with no long requests.

| Step | Who | Model | Sees |
|---|---|---|---|
| 0–5 | Scene 1: small talk, clones alternate | clone model | **its own** private profile + the conversation |
| 6 | Director writes a situation aimed at their biggest real difference | smart model | both profiles, writes only a neutral situation |
| 7–12 | Scene 2: the clones respond and hold their positions | clone model | its own profile + the conversation |
| 13 | Judge writes the report: aligned, clashes, 3 starters, no score | smart model | **only the transcript** |

All calls go through Vercel AI Gateway with the AI SDK, so the models are settings, not
code: `DRYRUN_CLONE_MODEL` (fast, many short turns) and `DRYRUN_SMART_MODEL` (building the
clone, director, judge). `npm run check` tests a model pair in a few calls.

**Clones are told not to guess.** A clone works only from what its person told it. Quick
facts make the common dealbreaker topics certain, each clone asks about its own
dealbreakers early, and every turn carries a private note listing what its profile is
silent on. When the other person's message asks about one of those topics, the note names
that topic for that turn (`askedUnknown`): a general "don't guess" was not enough for
small models, and naming the topic at the moment it is asked is what they follow. The
clone then says "ask me in person", and the judge lists it under "Still to find out"
instead of counting it as a match. (This came from TA feedback on v1: a clone said "I have
a dog" when its person had only said a partner must love dogs.) Clones still add small-talk
details now and then; the eval below measures how often.

Each clone is a separate call, so neither can read the other's profile. The judge only
sees what both people can watch anyway, so the report can't leak a private profile.

### Match Night (`lib/matching.ts`)

For a room of people who are together in person. Everyone joins by scanning the QR code
on the host's screen, or by typing its five-character code, and can say who they'd like to
meet (skippable; skipped means everyone). When the host closes the room:

1. A matchmaker call orders the others for each person from the clone profiles,
   dealbreakers first. It returns labels only, and the order is never shown to anyone.
2. The room is split in two so that as many mutually open pairs as possible cross the
   split, and **Gale-Shapley** pairs the two sides. Anyone left over goes round again.
3. Each pair gets an ordinary dry run. You see only your own pair.

The result is stable across the split: no two people on opposite sides would both
rather have each other. It is one model call per person, at most 24 people a room.

### Evals

```
npm run eval            # all 11 test pairs
npm run eval -- kids    # one pair
```

`scripts/pairs.ts` has 11 pairs, each with one planted dealbreaker (smoking, money, kids,
faith, location, …). The eval scores the proposal's targets, plus one added in v2:

- **Mismatch detection:** the report names the planted clash (target 80%)
- **Honest disagreement:** both clones held their positions in scene 2 (target 70%)
- **No made-up facts:** neither clone claimed something about its person that the profile doesn't say

Latest full run (Nov 30, the code that is live, all 11 pairs, free-tier models):

| | Result | Target |
|---|---|---|
| Mismatch detection | **11/11** | 80% |
| Honest disagreement | **11/11** | 70% |
| No made-up facts | **5/11** | none set |

The two proposal targets hold, politics included (it was the flaky pair in v1; see
[docs/v2-plan.md](docs/v2-plan.md)). They are not a fixed 100%: in a second run that day,
one of five reports missed its planted clash.

The third does not hold yet. In 6 of the 11 dates a clone added a detail its profile
doesn't have (8 of 132 lines), almost all small talk such as a favourite café or "chicago's
been home". Each pair ran once and that grader is itself a model, so read 5/11 as rough.

What did change on Nov 30 is the case that matters most, a question about a dealbreaker
topic the profile is silent on. Before, Theo's clone answered "are you a dog person?" with
a guess in four of the six saved dates where it was asked, and said "ask me in person" in
one. Rewording the "don't guess" rules
changed nothing (12 of 132 lines made up, before and after), so that wording was dropped.
Naming the topic in the turn note at the moment it is asked did: in seven dates since, the
clone answered the question with "ask me in person" every time (in one it still volunteered
a guess later on), and six of the seven reports listed dogs under "Still to find out".

`npm run rejudge -- scripts/out/<file>.json` re-runs only the judge on saved dates, so a
change to the report is tested on the same conversations in a few minutes. The shorter
"Ask each other" questions were checked this way: on 16 saved dates the planted clash was
named 16 times (15 before), at 16 words a question instead of 34.

**Load.** Five dry runs started at the same moment each finished in 120 to 174 seconds,
against about 70 alone. A Match Night room of ten is five dates at once.

`npm run e2e` runs the whole core task in a real browser as two new test students
(Clerk test users, real model calls, ~3.5 minutes).

## v1 → v2

- [docs/v2-plan.md](docs/v2-plan.md): what we saw when v1 was used, and what v2 changes.
- [docs/user-testing.md](docs/user-testing.md): the user-test script and notes.

## Stack

Next.js 16 on Vercel · Clerk (UChicago emails only) · Supabase Postgres · AI SDK + Vercel AI Gateway (free monthly credit).

**Data access:** the browser never talks to Supabase. Every read and write goes through
server routes that check the Clerk session and use the secret key. Row-level security is
on for every table with no policies, so the public key can read nothing. Private clone
profiles and contact info never reach another person's browser.

## Run it locally

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill it in.
3. In the Supabase SQL editor, run the files in `supabase/migrations/` in order.
4. `npm run dev`, then open http://localhost:3000

`npm test` runs the unit tests (no API calls), including Gale-Shapley stability on 200 random rooms.

## Safety and cost

- Keys live in env vars only; `.env*` is git-ignored, and agents are denied reading it (`.claude/settings.json`).
- Each person can start at most 8 dry runs and open at most 12 Match Night rooms per day.
- Models run on AI Gateway's free monthly credit (free-tier models only; buying credits would move the team to the paid tier).
