# Dry Run: security pass for v2 (Dec 1, 2026)

What was checked, what was found, and what was fixed. The four checks from the project
brief come first, then the reviews done by fresh sessions, then every finding and where it
stands, including the ones that are still open.

## 1. Every API route checks who is signed in

All twelve route files call `apiViewer` in `lib/viewer.ts` before touching data. It reads
the Clerk session on the server and returns 401 when signed out, and 403 when the email is
not verified or the person may not use that route. Routes are UChicago-only unless they
say a guest may pass (`guests: true`); a guest is someone who signed up with another email
to answer an invite.

| Route | Who gets in |
|---|---|
| `POST /api/dates` (invite someone, demo dry run) | UChicago student with a clone |
| `POST /api/nights`, `GET` and `POST /api/nights/[code]` | UChicago student with a clone |
| `GET /api/dates/[id]`, `/step`, `/meet`, `/feedback` | The two people in that dry run only |
| `POST /api/invites/[token]` | A student or guest with a clone; an invite can be accepted once |
| `POST /api/profile`, `/api/profile/followups` | UChicago student; a guest only with an open invite, or to update a clone they have |
| `PATCH` and `DELETE /api/profile`, `/api/profile/photo` | The signed-in person, on their own row |
| `GET /api/photos/[key]` | A signed-in student or guest who holds the photo's random key |

The session only says who is asking. What they may see is decided in `lib/data.ts`: every
function takes the caller's id and returns only what that person may see. Another
person's clone profile and interview answers are never selected for them, and a contact
is returned only when both people said yes.

How it was checked: by reading every route (two reviews on Dec 1 produced this table
independently); by `e2e/guest.spec.ts`, which signs in with a non-UChicago email and
expects 403 from each UChicago-only route; and by requests to the live site while signed
out, which returned 401.

## 2. Every table has row level security and a grant

All eight tables have row level security on, no policies, and
`revoke all … from anon, authenticated`, so the public key can read and write nothing.
The browser never talks to Supabase: only the server does, with the secret key.

| Table | Migration |
|---|---|
| `profiles`, `dates` | `20261117180000_init.sql` |
| `usage` | `20261117213000_quotas_and_step_claims.sql` |
| `photos` | `20261124090000_photos.sql` |
| `nights`, `night_members` | `20261124120000_match_night.sql` |
| `clone_ratings`, `line_flags` | `20261130190000_fidelity_and_meetings.sql` |

## 3. Keys stay out of the repository, and agents stay out of `.env`

- `.gitignore` ignores `.env*`; only `.env.example` (names, no values) is tracked.
- `.claude/settings.json` denies agents `Read(./.env)` and `Read(./.env.*)`.
- A search of every tracked file for key-shaped strings (Clerk, Supabase, Google and JWT
  formats) on Dec 1 found none.
- No key is sent to the browser except Clerk's publishable key, which is public by design.

## 4. Model calls have a rate limit and a cap

- **Rate limit, per person per day:** 8 dry runs started, 12 clone builds or follow-up
  rounds, 12 Match Night rooms. The counters are taken atomically in SQL (`take_quota`), so
  parallel requests cannot get past them, and they outlast a deleted clone.
- **Fixed work per dry run:** 14 steps, one model call each, one step per request, with a
  claim on the step so two browsers cannot run the same step twice.
- **Match Night:** at most 24 people waiting in a room, one matchmaker call per person.
- **Token cap:** every clone line is capped at 2,000 output tokens. Inputs are capped too:
  an answer is at most 800 characters, a name 40, a one-line bio 160.
- **Time cap:** every call has a timeout (30 seconds for a clone line, 45 for the rest)
  and no automatic retries inside the SDK.
- **Spending limit:** free plans only. Google's free key has no card behind it and stops
  at about 1,000 calls a day. The AI Gateway free credit has run out and cannot be
  overspent.

Still open: the calls that return structured output (clone builder, director, judge,
matchmaker) have the time cap and capped inputs but no explicit output-token cap. Adding
one needs testing, because thinking tokens count toward it on the models in use.

## 5. Reviews by a fresh session

| When | Scope | Who |
|---|---|---|
| Nov 17 | Whole repository (v1) | An independent agent session |
| Nov 30 | Feedback after a date, the privacy guard, the second model route | A fresh Claude session |
| Dec 1 | Contact entry and Match Night rounds | A fresh Claude session |
| Dec 1 | Removing a notice; the My profile page; small copy changes (four short reviews) | Fresh Claude sessions |
| Dec 1 | Guest access: every route and page, the email rule, the data layer | A fresh Claude session, then a second one for the follow-up edits |
| Dec 1 | Room cards: what a room is sent about each person | A fresh Claude session |
| Dec 1 | Whole app, read-only | Codex |

## 6. What was found, and where it stands

### Fixed

| Found | Fix |
|---|---|
| Names that crashed a date (`C++`) or could hang the server (v1) | Fixed in v1: a name is escaped before it is used in a pattern, and is capped in length |
| A "want to meet" answer reached someone who had said no (v1) | Each answer goes back only to the person who gave it; contact only on a mutual yes |
| Unlimited model spend through parallel requests, and a daily cap that could be reset (v1) | Quotas taken atomically in SQL, in a table that outlasts a deleted clone |
| An open redirect after sign-in (v1) | `next` accepts same-origin paths only |
| The director reads both private profiles and writes text both people see | `lib/guard.ts` rejects a scene that repeats eight words in a row of either profile, or an email, phone number or handle; after two tries a plain scene is used |
| A clone could recite its own rules or private note | Every clone line passes the same guard before it is saved |
| Prompt injection through interview answers (open after v1) | Profile text is stripped of `<` and `>` and wrapped in tags; the eval has a pair that tries it, and the planted secret did not appear |
| A "Not me" mark accepted values that were not true or false | It must be a boolean, and only the person whose clone said the line can set it |
| A model timeout looked like a broken page, and the timeout check matched too much | Timeouts move to the next model and are reported as "busy, carrying on" |
| A free-text contact let people save "instagram" with no handle | A way and a value, validated; the link is built only from the validated parts |
| An Instagram handle starting with "ig" or "insta" lost letters ("ignacio.r" became "@nacio.r") or was refused ("igor") (Codex, Dec 1) | The label is stripped only when a separator follows it; unit tests added |
| Opening the app to invited guests could have opened more than intended | Guards are UChicago-only by default; a guest builds a clone only with an invite that is still open; `e2e/guest.spec.ts` checks what opens and what does not |

### Checked and found fine

- No route returns another person's clone profile, interview answers, or Match Night
  choices. The matchmaker's order of people is never shown to anyone.
- A contact link can only be `https://instagram.com/<handle>`, `sms:<digits>` or
  `mailto:<email>`. A reviewer reported trying about 360,000 hostile inputs and getting no
  other shape.
- No `dangerouslySetInnerHTML` anywhere; what people and models write is shown as text.
- Database queries use the client's parameters; a room code must match five characters
  from a fixed alphabet before any query runs.
- The My profile page takes no parameter that chooses whose profile is shown.

### Open, and why

| Found | Where it stands |
|---|---|
| Sign-in runs on a Clerk development instance, where test mode accepts `+clerk_test` addresses with a fixed code | Open. It weakens "verified UChicago email". A production instance needs a domain we own; turning test mode off is the short-term step |
| One open invite link can be used by several guest accounts to build a clone until someone accepts it | Open. Each account is capped at 12 builds a day; a cap per invite would close it |
| Structured model calls have no explicit output-token cap | Open, see section 4 |
| Match Night races: leaving or joining in the instant the host closes the room, or pressing "Open the next round" twice at once (Codex) | Open. Each needs two requests to land within a fraction of a second; the result is a person ranked last or a pair with someone who just left, not a leak. The fix is to do each change as one statement in SQL |
| An email typed as `a@b.co?subject=…` makes the "Write an email" button open a pre-filled draft | Open. The person still has to press send |
| Google's free plan lets Google use and review what is sent, and the app shows no notice about it | Known and accepted for the fair; the Gateway route does not have this cost |
| In a room, the list of people still waiting lets someone who knows the pairing rule guess a little about those people's choices | By design: the room shows who is waiting |
| A person's card (first name, photo, year line, one line) is visible to any UChicago student who has the room code, before they join | By design; the join screen, the interview and the photo picker say so |
| Forwarded invite links (v1) | By design: an invite is a link, and it can be accepted once |
