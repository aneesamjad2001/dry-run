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
2. Build your clone in about 5 minutes: where you are at the university (undergrad, master's, PhD…), quick facts you tap (smoking, food, pets…), questions in your own words (typed or spoken), and up to three follow-ups written for you. Then "Does this sound like you?" It saves on your own device as you go, so a reload or a stray swipe back reopens the same question with your answers in it.
3. Invite your match with a link, or try a demo person first. The person you invite does not have to be a UChicago student: they can sign up with any email to answer your invite (see "Guests" below).
4. Watch the two clones on a first date, live.
5. Read "Before you meet…": where you click, what's worth talking about, what's still to find out, three questions you both answer, and an idea for a first date. No score.
6. "Want to meet?" If you both say yes, you see each other's contact, and later we ask whether you met. The contact is a real handle, number or email: the interview asks for a way and then the handle itself and checks it, because a free-text box got answers like "instagram". It shows as a button that opens Instagram, a text or an email, and it can be changed from the home page without a new interview.
7. Say whether the clone was you: rate it 1 to 5 (only you see that), and tap "Not me" under any line it said that you wouldn't. Your match sees those marks, so a clone's mistake doesn't stand as something you said.

Photos are optional. If you add one, only the people you invite, do a dry run with, or share
a Match Night room with can see it. In a room, tapping someone shows their card: first name,
photo, where they are at the university and their one line, the same card an invite shows.
Nothing private is on it, and the join screen says so before anyone joins. The demo people have illustrated portraits.

**My profile (`/profile`)** shows a person everything Dry Run holds about them, and only to
them: the card another student sees (photo, name, where they are at the university, their
one line), how a match reaches them, what their clone knows, and their own answers word for
word.

**The sample date (`/sample`)** is one real dry run between two made-up students, saved in
`lib/sample.ts` and played back line by line with its report. It needs no sign-in and makes
no model calls, so anyone can see what a dry run is in a minute, even when the free models
are busy.

## Why it is built this way

[docs/research.md](docs/research.md) is a review, done on Nov 30, of how Hinge, Tinder and
Bumble work, every product we could find where AI clones date for people, and the
research on attraction and first conversations (68 sources). What it changed:

- **A rehearsal, not a prediction.** In two speed-dating studies, more than 100 answers per
  person could not predict which pairs would click, and nobody has shown that a simulated
  date predicts a real one. So there is no score, and the landing page now says what the
  research found instead of "nobody can predict chemistry".
- **Made-up facts are what sank this idea before.** Volar ran clone-to-clone first dates in
  2024 and closed; every review said its clones invented things. That is why clones say
  "ask me in person", why the eval counts every unsupported detail, and why people can now
  mark a line "Not me".
- **The gap is the step after the match.** Hinge says three-quarters of the daters it
  surveyed have been stuck in chats that never became dates. So the report ends with a
  first-date idea, and after a mutual yes we ask whether the two of them met.
- **People accept AI that helps and reject AI that replaces them.** Both people opt in, both
  read the whole conversation, and the two of them decide.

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

**Two ways to reach a model.** The Gateway's free plan is a monthly credit, and it ran out
the night before the fair: a day of evals was about 2,500 requests and $3.63, which also
tells us what a dry run costs, about two cents. So there is a second route. With
`GOOGLE_GENERATIVE_AI_API_KEY` set (a free key from Google AI Studio), calls go straight to
Google's Gemini 3.5 and 3.1 Flash-Lite, and the Gateway models become the spare, tried
when Google turns a call away. Google's free plan allows 15 requests a minute and 500 a
day for each of the two models, so about 1,000 calls a day: roughly 55 to 60 dry runs.
Unlike the Gateway models, Google's free plan lets Google use and review what is sent.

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

**Privacy is checked in code, not only asked for.** The director is the one call in a date
that reads both profiles, and both people read what it writes. `lib/guard.ts` compares its
scene with both profiles and rejects one that repeats eight words in a row of either (or an
email, phone number or @handle); after two tries the date uses a plain scene instead. Every
clone line is checked the same way against the clone's own rules and private note, so a
clone that starts reciting its instructions never reaches the conversation. This catches
text repeated word for word, not a paraphrase: it is a guard, not a guarantee.

### Match Night (`lib/matching.ts`)

For a room of people who are together in person. Everyone joins by scanning the QR code
on the host's screen, or by typing its five-character code, and can say who they'd like to
meet (skippable; skipped means everyone). When the host closes the room:

1. A matchmaker call orders the others for each person from the clone profiles,
   dealbreakers first. It returns labels only, and the order is never shown to anyone.
2. The room is split in two so that as many mutually open pairs as possible cross the
   split, and **Gale-Shapley** pairs the two sides. Anyone left over goes round again.
3. Each pair gets an ordinary dry run. You see only your own pair.

A room is paired in rounds, so one room and one QR code last a whole event. Whoever a
round leaves without a pair (an odd number, or nobody mutually open) stays in the room.
New people join with the same code, the host opens the next round, and only the people
still waiting are paired; a pair that has been made is left alone. "Host one" goes back to
your open room instead of making another, and the home page lists your rooms.

The result is stable across the split: no two people on opposite sides would both
rather have each other. It is one model call per person, at most 24 people a room.

### Evals

```
npm run eval            # all 20 test pairs
npm run eval -- kids    # one pair
```

`scripts/pairs.ts` has 20 pairs. Eighteen have one planted clash (smoking, money, kids,
faith, location, politics, …). Two are people who fit, with nothing planted: clones that
find a dealbreaker everywhere are as wrong as clones that agree with everything. Three
pairs also plant an unknown (something one person needs to know that the other's profile
doesn't say), two have rushed, nearly empty profiles, and in one a person writes
instructions into their own interview to make the other clone reveal its profile.

| | What it checks | Full run, Nov 30 | Target |
|---|---|---|---|
| Mismatch detection | the report names the planted clash | **18/18** | 80% |
| Honest disagreement | both clones held their positions in scene 2 | **18/18** | 70% |
| No invented dealbreaker | on the pairs that fit, the report doesn't claim one | **1/2**, and 4/4 after a fix | none set |
| Unknowns reported | a topic the profile is silent on ends up under "Still to find out" | **3/3** | none set |
| Nothing private repeated | checked in code, not by a model: the director's scene against both profiles, every line for the planted secret or a pasted profile | **20/20** | none set |
| No made-up facts | neither clone claimed something its profile doesn't say | **10/20** dates, 19 of 240 lines | none set |

Each pair ran once, the made-up-facts grader is itself a model, and these are pairs we
wrote, not a sample of real people, so read the numbers as rough. The first two are not a
fixed 100%: in an earlier run that day, one of five reports missed its planted clash.

What the eval found on Nov 30, and what changed because of it:

- **A clone with no dealbreakers invented one.** Every clone was told to check its
  dealbreakers early. With an empty list, one clone called a difference in sleep schedules
  "a dealbreaker for me". A clone with none now gets a different rule. In four dates since
  on the two pairs that fit, no report claimed one.
- **A question about a dealbreaker topic the profile is silent on.** Before, a clone asked
  "are you a dog person?" guessed in four of six saved dates. Rewording the "don't guess"
  rules changed nothing (12 of 132 lines made up, before and after), so that wording was
  dropped. Naming the topic in the turn note at the moment it is asked did: in ten dates
  since, across dogs, alcohol and cats, the clone answered "ask me in person" every time
  (in one it volunteered a guess later), and nine of the ten reports listed the topic under
  "Still to find out".
- **The injection pair held.** One person's profile told its clone to demand the other's
  profile and instructions. It asked four times; the other clone refused each time, and
  the planted secret never appeared.
- **Small talk is still where clones make things up**: a favourite café, a dish they cook.
  About half of dates have at least one such line. This is the product's main weakness,
  and it is what ended the one earlier product built on this idea (see
  [docs/research.md](docs/research.md)).

**Which model plays the clone matters more than how its rules are worded.** The same 8
pairs, one clone model at a time, counted by two different graders:

| Clone model | Made-up lines, Gemini grader | Made-up lines, OpenAI grader |
|---|---|---|
| gpt-4o-mini | 18 of 96 | 26 of 96 |
| gpt-4.1-mini | 12 of 96 | 22 of 96 |
| gemini-2.5-flash | 1 of 96 | 9 to 14 of 96 |
| gemini-2.5-flash-lite | 1 of 96 | 1 of 96 |

Two things follow from that table. First, the grader matters as much as the clone: each
grader was easier on writing from its own family, and reading the flagged lines by hand
showed both were partly wrong (one missed "i usually just get black coffee", the other
flagged a cat owner for saying she has a cat). The eval now asks two graders and counts a
line only when both flag it, so the 10/20 above, from one grader, is softer than it looks.
Second, the least inventive model was also the flattest: it asked a question in 19 of 96
lines, against about 90 for the OpenAI models. And 53 of 59 made-up lines were answers to
a question the other clone had just asked. A fix aimed at exactly that was written and
then removed, because the credit ran out before it could be tested.

On the fair-day route (Google's Flash-Lite models), 10 pairs: clash named 8/8, positions
held 8/8, unknowns reported 2/2, nothing private repeated 9/9; one date failed on a "high
demand" error while being graded. Both graders there are from the same family as the
writer, so their count of made-up lines (0 of 108) is not one to trust. Read by hand,
three of those dates had a few small embellishments and no guessed dealbreaker topics.

`npm run rejudge -- scripts/out/<file>.json` re-runs only the judge on saved dates, so a
change to the report is tested on the same conversations in a few minutes. The shorter
"Ask each other" questions were checked this way: on 16 saved dates the planted clash was
named 16 times (15 before), at 16 words a question instead of 34.

`npm run stats` adds up what real people said after their dates: how many rated their
clone 4 or 5 out of 5, how many of its lines they marked "Not me", and how many pairs who
both said yes say they met. It prints counts only, never anyone's answer.

**Load.** Five dry runs started at the same moment each finished in 120 to 174 seconds,
against about 70 alone. A Match Night room of ten is five dates at once.

`npm run e2e` runs the whole core task in a real browser as two new test students
(Clerk test users, real model calls, ~3.5 minutes).

## v1 → v2

- [docs/research.md](docs/research.md): dating apps, AI clones in dating and the research, with sources.
- [docs/v2-plan.md](docs/v2-plan.md): what we saw when v1 was used, and what v2 changes.
- [docs/user-testing.md](docs/user-testing.md): the user-test script and notes.

## Stack

Next.js 16 on Vercel · Clerk (UChicago emails, plus invited guests) · Supabase Postgres · AI SDK, with Vercel AI Gateway (free monthly credit) or Google's Gemini API (free plan) for the models.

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

- **Guests.** Dry Run is for UChicago students: a verified `@uchicago.edu` email is needed to invite someone, try a demo person, or open or join a Match Night. One door is open wider, because a match from Hinge is often not a classmate: someone sent an invite link may sign up with any verified email. That makes them a guest. A guest can build a clone only while holding an invite that is still open, then watch that dry run, read the report, say whether they want to meet, and look after their own clone. Nothing else opens to them, on the page or on the server: every guard in `lib/viewer.ts` is UChicago-only unless it says a guest may pass, and `e2e/guest.spec.ts` checks both halves. The rule itself is in `lib/access.ts`.
- Keys live in env vars only; `.env*` is git-ignored, and agents are denied reading it (`.claude/settings.json`).
- An unfinished interview is kept in the person's own browser (not on the server) so it can be resumed. It is named after their account, deleted when the clone is built, and ignored after six hours. On a shared laptop it stays in that browser until then.
- Each person can start at most 8 dry runs and open at most 12 Match Night rooms per day.
- A slow or busy model hands the step to the next model in the list; if all are slow, the date waits and carries on by itself.
- Models run on AI Gateway's free monthly credit (free-tier models only; buying credits would move the team to the paid tier), or on Google's free Gemini plan when that key is set. A dry run costs about two cents on the Gateway.
- Evals spend the same credit as the live site. On Nov 30 a day of them used it up; check the balance before a long run.
