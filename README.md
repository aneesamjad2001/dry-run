# Dry Run

**A first date before the first date.** You matched with someone, but the chat is going
nowhere. Send them a Dry Run link: your AI clones go on a first date, and you both get a
real reason to meet. You see where you click, where you'd clash, and three things to ask
each other. If you both say yes, you swap contacts.

Design, Build, Ship (MPCS 51238), Autumn 2026 · Anees Amjad · Focus: **AI**

**Live:** https://dry-run-eta.vercel.app (sign in with a @uchicago.edu email)

**Watch a sample date, no sign-in:** https://dry-run-eta.vercel.app/sample

**Repository:** https://github.com/aneesamjad2001/dry-run ·
**What changed since v1:** [below](#what-changed-since-v1-and-why) ·
**Security pass:** [docs/security-pass.md](docs/security-pass.md)

**Contents:** [Try it](#try-it-in-five-minutes) · [The core task](#the-core-task-v1) ·
[Pages](#what-is-in-the-app) · [Why it is built this way](#why-it-is-built-this-way) ·
[How the AI works](#how-the-ai-works-libenginets) · [Match Night](#match-night-libmatchingts) ·
[Evals](#evals) · [Tests](#tests) · [What changed since v1](#what-changed-since-v1-and-why) ·
[Who can do what](#who-can-do-what) ·
[Project map](#project-map) · [Run it locally](#run-it-locally) ·
[Safety and cost](#safety-and-cost) · [Known limits](#known-limits)

## Try it in five minutes

1. **No sign-in:** open the [sample date](https://dry-run-eta.vercel.app/sample). It plays one
   real dry run and its report in about a minute.
2. **Build a clone:** sign in at https://dry-run-eta.vercel.app with a `@uchicago.edu` email
   and answer the interview (about 5 minutes).
3. **A dry run:** on the home page, pick a demo person. Watch the two clones talk, then read
   "Before you meet…".
4. **An invite:** press "Get invite link" and open the link in a private window. The person
   you invite can sign up with any email.
5. **Match Night:** press "Host one", scan the QR code with a second account on a phone,
   then press "Close the room and pair everyone".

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

## What is in the app

| Page | What it is for |
|---|---|
| `/` | What Dry Run is, with the research behind "a rehearsal, not a prediction" |
| `/sample` | One saved dry run and its report. No sign-in, no model calls |
| `/interview` | Build or update your clone: basics, quick facts, eight questions, up to three follow-ups |
| `/home` | Invite a match, try a demo person, host or join a Match Night, your dry runs, your clone |
| `/i/<token>` | An invite: who sent it, what will happen, accept or decline |
| `/dates/<id>` | A dry run, live, then the report, "want to meet?", and "was that you?" |
| `/night/<code>` | A Match Night room: join, see who is there, get paired |
| `/profile` | Everything Dry Run holds about you, shown only to you |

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

Every call goes through the AI SDK, so the models are settings, not code: `DRYRUN_CLONE_MODEL` (fast, many short turns) and `DRYRUN_SMART_MODEL` (building the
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

In the room you see who is there, and tapping a name opens that person's card. If a round
leaves two or more people over, the host and the people waiting are told why: a pair needs
two people who each said they'd like to meet the other. People who are there to make
friends are told to choose "Everyone". That only changes who they can be paired with: the
clones' conversation and the report are still written as a first date.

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

## Tests

| Command | What it runs |
|---|---|
| `npm test` | 45 unit tests, no network: the engine's schedule and prompts (16), the privacy guard (7), Gale-Shapley, including stability on 200 random rooms (8), the interview's rules for contact and study level (10), and who gets in (4) |
| `npm run e2e` | Five browser tests in Chromium, signed in as Clerk test users |
| `npm run lint`, `npx tsc --noEmit` | ESLint and the type check |

The browser tests:

- `core-task`: two new students do the whole core task, then a Match Night with a second
  round. Real model calls, about 4 minutes.
- `guest`: someone with a non-UChicago email gets nothing without an invite, can answer one
  with it, and is refused inviting, demo dates and Match Night on the server.
- `profile`: the My profile page, on desktop and phone.
- `room`: tapping people in a room shows their card and nothing private.
- `sample`: the sample date on a phone, signed out.

The last four write their clones straight into the database, so together they make at most
a few model calls and run in under a minute.

## What changed since v1, and why

v1 (Nov 17) did the core task once: build a clone, invite a match or try a demo person,
watch the date, read the report, swap contacts on a mutual yes. Each change below started
from something that went wrong when v1 or an early v2 was used, or from feedback on it.
[docs/v2-plan.md](docs/v2-plan.md) has the plan this followed, and
[docs/user-testing.md](docs/user-testing.md) the test script and notes.

| What changed | Why |
|---|---|
| The report flags a mismatch in what two people want, and backs each point with a quote | In the first real test (Nov 17) the report listed "you both like taking things slowly" as a match when one person wanted friends and the other something serious, and "you both like reading" rested on a question, not an answer |
| Clone summaries speak to you ("You wake up at 6am…") and never guess pronouns | The first summary called its person "he" from the name alone |
| Clones don't guess: quick facts you tap, "ask me in person", and "Still to find out" in the report | TA feedback on v1: a clone said "I have a dog" when its person had only said a partner must love dogs |
| A richer interview: quick facts, follow-ups written for that person, speaking an answer | The same feedback: the clone needs more that is certain, and typing eight answers on a phone is slow |
| Where you are at the university is a level, a year and a field | "Year and major" only fit undergraduates; master's and PhD students use it too |
| The interview resumes where you left off | People lost their answers to a reload or a swipe back and had to start again |
| A clearer sign-in, and photos you can add | TA feedback: sign-in confused people, and the product needed a more human layer |
| Match Night: a room joins by QR code and is paired by Gale-Shapley | To show the product in a room at the fair, and to answer cold start without a pool to browse |
| Match Night runs in rounds in one room, and says why a round can leave people over | On Nov 30 a host opened five rooms by pressing "Host one" again, people ended up in different ones, and a room of three got "No pair for you this round" with no reason |
| Tapping someone in a room shows their card; a My profile page | Testers asked who the people in the room were, and to see their own profile the way a dating app shows it |
| A sample date with no sign-in and no model calls | So anyone can see what a dry run is in a minute, even when the free models are busy |
| After the date: "was that you?", "Not me" on a line, "did you meet?" | The product makes two claims (the clone is you; a dry run leads to meeting); these measure both with real people |
| A privacy guard in code (`lib/guard.ts`) | The v1 security review left prompt injection open, and the director reads both private profiles |
| Research on dating apps, AI clones and first conversations ([docs/research.md](docs/research.md)) | To decide what the report should and should not claim: a rehearsal, not a prediction, and no score |
| The eval grew from 10 pairs to 20, with two graders, pairs that fit, planted unknowns and an injection attempt | One grader was easier on its own model family, and an eval of only clashes cannot catch a clone that invents one |
| A second route to models (Google's free plan) | The Gateway's free credit ran out the night before the fair |
| Contact is a real handle, number or email, checked, with a button to reach the person | On Nov 30 testers typed "instagram" or "phone number" with no handle, so a mutual yes had nothing to share |
| Invited guests: answer an invite with any email | A match from Hinge is often not a UChicago student, and the invite box said "wherever" |
| Daily allowances for clone builds, dry runs and rooms | To keep model use inside the free plans |

## Who can do what

| | Signed out | Guest (invited, any verified email) | UChicago student |
|---|---|---|---|
| Watch the sample date | yes | yes | yes |
| Open an invite link | yes | yes | yes |
| Build a clone | no | only while holding an open invite | yes |
| Answer an invite, watch that dry run, read the report, "want to meet?" | no | yes | yes |
| My profile, contact, photo, delete my clone | no | yes | yes |
| Invite someone, or start a demo dry run | no | no | yes |
| Host, see or join a Match Night | no | no | yes |

The rule is in `lib/access.ts` and enforced on the server in `lib/viewer.ts`. Every guard
is UChicago-only unless it says a guest may pass.

What one person can see of another:

- **In a room, or on an invite:** first name, photo, where they are at the university, their
  one line.
- **In a dry run:** what both clones said, and the report written from that conversation.
- **After both say yes:** each other's contact.
- **Never:** their interview answers, their clone's private profile, their contact before
  a mutual yes, or their Match Night choices.

## Project map

```
app/                    pages and API routes (Next.js App Router)
  api/profile           build a clone, follow-up questions, contact, photo, delete
  api/dates             start a dry run, step it, "want to meet?", feedback
  api/invites           accept or decline an invite
  api/nights            open a room, join, leave, pair, next round
components/             Interview, DateRoom, NightRoom, StartPanel, ContactInput, …
lib/
  engine.ts             the date engine: schedule, prompts, model rotation and fallback
  guard.ts              checks the director's scene and every clone line before saving
  matching.ts           splitting a room and Gale-Shapley
  data.ts               the only code that talks to the database
  viewer.ts, access.ts  who is signed in and what they may do
  questions.ts          the interview: questions, quick facts, contact, study level
  sample.ts             the saved dry run behind /sample
scripts/                eval.ts, pairs.ts, rejudge.ts, stats.ts, check-models.ts
e2e/                    the browser tests
supabase/migrations/    the schema, eight files, run in order
docs/                   research.md, v2-plan.md, user-testing.md
```

**Tables:** `profiles` (the card, contact, answers and clone), `dates` (a dry run: the two
people, the conversation, the report, each person's answers after it), `photos`, `usage`
(daily counters), `nights` and `night_members` (Match Night), `clone_ratings` and
`line_flags` ("was that you?" and "Not me").

## Stack

Next.js 16 on Vercel · Clerk (UChicago emails, plus invited guests) · Supabase Postgres · AI SDK, with Vercel AI Gateway (free monthly credit) or Google's Gemini API (free plan) for the models.

**Data access:** the browser never talks to Supabase. Every read and write goes through
server routes that check the Clerk session and use the secret key. Row-level security is
on for every table with no policies, so the public key can read nothing. Private clone
profiles and contact info never reach another person's browser.

## Run it locally

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill it in: the Clerk keys, `SUPABASE_URL` and
   `SUPABASE_SECRET_KEY`, and a model route (`GOOGLE_GENERATIVE_AI_API_KEY` for Google's
   free plan, or the AI Gateway key). Optional: `DRYRUN_CLONE_MODEL`, `DRYRUN_SMART_MODEL`
   and `DRYRUN_GOOGLE_MODEL` to choose models, `ALLOWED_EMAIL_DOMAIN` (default
   `uchicago.edu`).
3. In the Supabase SQL editor, run the files in `supabase/migrations/` in order.
4. `npm run dev`, then open http://localhost:3000

`npm test` runs the unit tests (no API calls), including Gale-Shapley stability on 200 random rooms.

## Safety and cost

The full security pass (what was checked, what was found, what was fixed, and what is
still open) is in [docs/security-pass.md](docs/security-pass.md).

- **Guests.** Dry Run is for UChicago students: a verified `@uchicago.edu` email is needed to invite someone, try a demo person, or open or join a Match Night. One door is open wider, because a match from Hinge is often not a classmate: someone sent an invite link may sign up with any verified email. That makes them a guest. A guest can build a clone only while holding an invite that is still open, then watch that dry run, read the report, say whether they want to meet, and look after their own clone. Nothing else opens to them, on the page or on the server: every guard in `lib/viewer.ts` is UChicago-only unless it says a guest may pass, and `e2e/guest.spec.ts` checks both halves. The rule itself is in `lib/access.ts`.
- Keys live in env vars only; `.env*` is git-ignored, and agents are denied reading it (`.claude/settings.json`).
- An unfinished interview is kept in the person's own browser (not on the server) so it can be resumed. It is named after their account, deleted when the clone is built, and ignored after six hours. On a shared laptop it stays in that browser until then.
- Each person can start at most 8 dry runs and open at most 12 Match Night rooms per day.
- A slow or busy model hands the step to the next model in the list; if all are slow, the date waits and carries on by itself.
- Models run on AI Gateway's free monthly credit (free-tier models only; buying credits would move the team to the paid tier), or on Google's free Gemini plan when that key is set. A dry run costs about two cents on the Gateway.
- Evals spend the same credit as the live site. On Nov 30 a day of them used it up; check the balance before a long run.

- Each person can build or rebuild a clone 12 times a day (each follow-up round counts as one).

## Known limits

- **Clones still make up small-talk details** (a favourite café, a dish they cook). About
  half of dates have at least one such line. "Not me" lets the person correct it, and the
  eval counts it, but it is not solved.
- **Free model capacity.** About 1,000 model calls a day on Google's free plan, roughly 55
  to 60 dry runs, and 15 requests a minute per model, so a large room finishes more slowly.
- **Google's free plan lets Google use and review what is sent**, and the app does not show
  people a notice about that. The Gateway route does not have this cost.
- **Sign-in runs on a Clerk development instance.** That is enough for a class project, but
  it has development limits, and Clerk's test mode accepts `+clerk_test` addresses with a
  fixed code, so the "verified UChicago email" check is only as strong as that setting. A
  production instance needs a domain we own.
- **Match Night pairs a person once per room.** Someone already paired is not paired again
  in that room; a second go needs another room.
- **Finding friends is a pairing option, not a mode.** The conversation and the report are
  written for a first date.
- **Guests answer an interview written for Chicago students** ("a perfect Saturday in
  Chicago", "after graduation"). And one open invite link can be used by more than one guest
  account to build a clone until someone accepts it; each account is capped at 12 builds a day.
- **Photos are saved as 320-pixel squares** cut from the middle of the picture.
- **User testing notes are thin.** `docs/user-testing.md` has the script and one full
  session; the other sessions are not written up.
