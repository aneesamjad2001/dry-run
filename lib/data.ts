import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "./db";
import {
  actionAt,
  openingEvent,
  rankCandidates,
  runStep,
  TOTAL_STEPS,
  type CloneProfile,
  type DateEvent,
  type Person,
  type Report,
} from "./engine";
import type { StoredAnswer } from "./questions";
import { matchRoom, mutual, type Prefs, type Seeker } from "./matching";

// Everything that reads or writes the database goes through here, and every function
// that returns data to a person returns ONLY what that person may see: never another
// person's clone profile or answers, and their contact info only after both said yes.

export type ProfileRow = {
  user_id: string;
  name: string;
  year: string;
  bio: string;
  contact: string;
  answers: StoredAnswer[];
  clone: CloneProfile;
  is_demo: boolean;
  photo_key?: string | null;
};

type DateRow = {
  id: string;
  user_a: string;
  user_b: string | null;
  invite_token: string | null;
  invitee_label: string;
  status: "invited" | "declined" | "running" | "done";
  step: number;
  events: DateEvent[];
  report: Report | null;
  a_meet: boolean | null;
  b_meet: boolean | null;
  a_met?: Met | null; // "did you two meet?" (absent until the fidelity migration has run)
  b_met?: Met | null;
  created_at: string;
};

export type Met = "yes" | "not_yet" | "no";

export class UserError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAILY_DATE_LIMIT = 8; // dry runs a person can start per day; keeps model spend bounded
export const DAILY_BUILD_LIMIT = 12; // smart-model calls on the interview per day: each follow-up round and each clone build takes one
const DAILY_NIGHT_LIMIT = 12; // Match Night rooms a person can open per day, counted apart from their own dry runs

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

// ---------------------------------------------------------------------------
// Profiles

export async function getProfile(userId: string): Promise<ProfileRow | null> {
  return check(await db().from("profiles").select("*").eq("user_id", userId).maybeSingle()) as ProfileRow | null;
}

export async function saveProfile(userId: string, p: Omit<ProfileRow, "user_id" | "is_demo" | "photo_key">): Promise<void> {
  check(await db().from("profiles").upsert({ user_id: userId, ...p, is_demo: false }));
}

/** Changes only how a match reaches this person. The clone and their answers stay as they are. */
export async function updateContact(userId: string, contact: string): Promise<void> {
  check(await db().from("profiles").update({ contact }).eq("user_id", userId).eq("is_demo", false));
}

export async function deleteProfile(userId: string): Promise<void> {
  // Cascades to every dry run they were part of.
  check(await db().from("profiles").delete().eq("user_id", userId).eq("is_demo", false));
}

export type PublicPerson = { id: string; name: string; year: string; bio: string; isDemo: boolean; photo: string | null };

/** Where the browser loads this person's picture from, or null if they haven't added one. */
export function photoUrl(p: Pick<ProfileRow, "user_id" | "is_demo" | "photo_key">): string | null {
  // Demo people have illustrated portraits in public/demo. Real photos go through the
  // server route, addressed by a random key, never by user id.
  if (p.is_demo) return `/demo/${p.user_id.replace(/^demo_/, "").replace(/[^a-z]/g, "")}.svg`;
  return p.photo_key ? `/api/photos/${p.photo_key}` : null;
}

function publicPerson(p: Pick<ProfileRow, "user_id" | "name" | "year" | "bio" | "is_demo" | "photo_key">): PublicPerson {
  // Only demo ids go to the browser (needed to start a demo date); real users' ids stay server-side.
  return { id: p.is_demo ? p.user_id : "", name: p.name, year: p.year, bio: p.bio, isDemo: p.is_demo, photo: photoUrl(p) };
}

// Photos are opt-in. The browser shrinks the picture to a small square JPEG first; the
// server still checks what it was sent.
const MAX_PHOTO_BYTES = 200_000;

export async function savePhoto(userId: string, dataUrl: string): Promise<string> {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(dataUrl);
  if (!m) throw new UserError("That picture didn't come through. Try another one.");
  const bytes = Buffer.from(m[1], "base64");
  const isJpeg = bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (!isJpeg || bytes.length > MAX_PHOTO_BYTES) throw new UserError("That picture didn't come through. Try another one.");
  const key = randomBytes(18).toString("base64url");
  check(await db().from("photos").upsert({ user_id: userId, data: bytes.toString("base64"), updated_at: new Date().toISOString() }));
  check(await db().from("profiles").update({ photo_key: key }).eq("user_id", userId).eq("is_demo", false));
  return `/api/photos/${key}`;
}

export async function deletePhoto(userId: string): Promise<void> {
  check(await db().from("profiles").update({ photo_key: null }).eq("user_id", userId).eq("is_demo", false));
  check(await db().from("photos").delete().eq("user_id", userId));
}

/** The JPEG behind a photo key, for the image route. */
export async function getPhoto(key: string): Promise<Buffer | null> {
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(key)) return null;
  const owner = check(await db().from("profiles").select("user_id").eq("photo_key", key).maybeSingle()) as { user_id: string } | null;
  if (!owner) return null;
  const row = check(await db().from("photos").select("data").eq("user_id", owner.user_id).maybeSingle()) as { data: string } | null;
  return row ? Buffer.from(row.data, "base64") : null;
}

export async function listDemoPeople(): Promise<PublicPerson[]> {
  const rows = check(await db().from("profiles").select("user_id, name, year, bio, is_demo, photo_key").eq("is_demo", true).order("name"));
  return (rows ?? []).map(publicPerson);
}

// ---------------------------------------------------------------------------
// Starting dry runs

/** Takes one unit of today's quota atomically (see the quotas migration). */
export async function takeQuota(userId: string, kind: "builds" | "dates" | "nights", max: number, message: string) {
  const { data, error } = await db().rpc("take_quota", { p_user: userId, p_kind: kind, p_max: max });
  if (error) throw new Error(error.message);
  if (data !== true) throw new UserError(message, 429);
}

const checkDailyLimit = (userId: string) =>
  takeQuota(userId, "dates", DAILY_DATE_LIMIT, "You've started a lot of dry runs today. Try again tomorrow.");

export async function startDemoDate(me: ProfileRow, demoId: string): Promise<string> {
  const demo = await getProfile(demoId);
  if (!demo || !demo.is_demo) throw new UserError("That demo person doesn't exist.", 404);
  await checkDailyLimit(me.user_id);
  const row = check(
    await db()
      .from("dates")
      .insert({ user_a: me.user_id, user_b: demo.user_id, status: "running", events: [openingEvent(me.name, demo.name)] })
      .select("id")
      .single(),
  ) as { id: string };
  return row.id;
}

export async function createInvite(me: ProfileRow, label: string): Promise<{ id: string; token: string }> {
  await checkDailyLimit(me.user_id);
  const token = randomBytes(18).toString("base64url");
  const row = check(
    await db().from("dates").insert({ user_a: me.user_id, invite_token: token, invitee_label: label.slice(0, 60) }).select("id").single(),
  ) as { id: string };
  return { id: row.id, token };
}

export type InviteView = { status: DateRow["status"]; from: PublicPerson; mine: boolean; dateId: string; acceptedByMe: boolean };

export async function getInvite(token: string, userId: string): Promise<InviteView | null> {
  if (!/^[A-Za-z0-9_-]{10,64}$/.test(token)) return null;
  const d = check(await db().from("dates").select("id, user_a, user_b, status").eq("invite_token", token).maybeSingle()) as Pick<
    DateRow,
    "id" | "user_a" | "user_b" | "status"
  > | null;
  if (!d) return null;
  const from = await getProfile(d.user_a);
  if (!from) return null;
  return { status: d.status, from: publicPerson(from), mine: d.user_a === userId, dateId: d.id, acceptedByMe: d.user_b === userId };
}

export async function answerInvite(token: string, me: ProfileRow, accept: boolean): Promise<string> {
  const inv = await getInvite(token, me.user_id);
  if (!inv) throw new UserError("This invite link doesn't work.", 404);
  if (inv.mine) throw new UserError("That's your own invite. Send the link to the person you matched with.");
  if (inv.acceptedByMe) return inv.dateId;
  if (inv.status !== "invited") throw new UserError("This invite has already been used.", 409);
  const patch = accept
    ? { user_b: me.user_id, status: "running", events: [openingEvent(inv.from.name, me.name)] }
    : { status: "declined" };
  // Only flips an invite that is still open, so two people can't both accept it.
  const rows = check(await db().from("dates").update(patch).eq("invite_token", token).eq("status", "invited").select("id")) as { id: string }[];
  if (!rows.length) throw new UserError("This invite has already been used.", 409);
  return inv.dateId;
}

// ---------------------------------------------------------------------------
// Reading a dry run

/** `notMe`: the person whose clone said this line has marked it as something they wouldn't say. */
export type ViewEvent = { who: "me" | "them" | "director"; text: string; scene: 1 | 2; notMe?: boolean };

export type DateView = {
  id: string;
  status: DateRow["status"];
  step: number;
  totalSteps: number;
  nextUp: "me" | "them" | "director" | "judge" | null;
  meName: string;
  mePhoto: string | null;
  them: PublicPerson | null;
  inviteeLabel: string | null;
  inviteToken: string | null;
  events: ViewEvent[];
  report: Report | null;
  myMeet: boolean | null;
  theirMeet: boolean | null; // only revealed once I've said yes
  contact: string | null; // only when both said yes
  myRating: number | null; // "did your clone sound like you?", 1 to 5; mine only
  myMet: Met | null; // "did you two meet?"; mine only
};

async function getDateRow(id: string): Promise<DateRow | null> {
  if (!UUID.test(id)) return null;
  return check(await db().from("dates").select("*").eq("id", id).maybeSingle()) as DateRow | null;
}

function sideOf(d: DateRow, userId: string): "a" | "b" | null {
  return d.user_a === userId ? "a" : d.user_b === userId ? "b" : null;
}

async function toView(d: DateRow, userId: string): Promise<DateView> {
  const side = sideOf(d, userId)!;
  const theirId = side === "a" ? d.user_b : d.user_a;
  const [mine, theirs] = await Promise.all([getProfile(userId), theirId ? getProfile(theirId) : null]);
  const myMeet = side === "a" ? d.a_meet : d.b_meet;
  const theirMeetRaw = side === "a" ? d.b_meet : d.a_meet;
  const feedback = d.status === "done" ? await dateFeedback(d, userId) : { flagged: new Set<number>(), rating: null };
  const action = actionAt(d.step);
  const nextUp =
    d.status !== "running"
      ? null
      : action.kind === "turn"
        ? action.speaker === side
          ? "me"
          : "them"
        : action.kind === "done"
          ? null
          : action.kind;
  return {
    id: d.id,
    status: d.status,
    step: d.step,
    totalSteps: TOTAL_STEPS,
    nextUp,
    meName: mine?.name ?? "You",
    mePhoto: mine ? photoUrl(mine) : null,
    them: theirs ? publicPerson(theirs) : null,
    inviteeLabel: side === "a" ? d.invitee_label || null : null,
    inviteToken: side === "a" && d.status === "invited" ? d.invite_token : null,
    events: d.events.map((e, i) => ({
      who: e.speaker === "director" ? "director" : e.speaker === side ? "me" : "them",
      text: e.text,
      scene: e.scene,
      ...(feedback.flagged.has(i) ? { notMe: true } : {}),
    })),
    report: d.status === "done" ? d.report : null,
    myMeet,
    // Only someone who said yes learns the other answer; a "no" learns nothing.
    theirMeet: myMeet === true ? theirMeetRaw : null,
    contact: myMeet === true && theirMeetRaw === true && theirs && !theirs.is_demo ? theirs.contact : null,
    myRating: feedback.rating,
    myMet: (side === "a" ? d.a_met : d.b_met) ?? null,
  };
}

/**
 * What the two people have said about a finished date. A flag is shared: it is a person
 * correcting what their own clone said, for the other to see. A rating is the caller's
 * own and nobody else's is ever read here.
 *
 * Read softly: if the fidelity migration hasn't been run yet, the date still opens,
 * just without feedback.
 */
async function dateFeedback(d: DateRow, userId: string): Promise<{ flagged: Set<number>; rating: number | null }> {
  const [flags, rating] = await Promise.all([
    db().from("line_flags").select("user_id, line").eq("date_id", d.id),
    db().from("clone_ratings").select("rating").eq("date_id", d.id).eq("user_id", userId).maybeSingle(),
  ]);
  const owner = (line: number) => {
    const s = d.events[line]?.speaker;
    return s === "a" ? d.user_a : s === "b" ? d.user_b : null;
  };
  const flagged = new Set<number>();
  // Only a flag from the person whose clone said the line counts.
  for (const f of (flags.error ? [] : (flags.data ?? [])) as { user_id: string; line: number }[]) if (owner(f.line) === f.user_id) flagged.add(f.line);
  return { flagged, rating: rating.error ? null : ((rating.data as { rating: number } | null)?.rating ?? null) };
}

export async function getDateView(id: string, userId: string): Promise<DateView | null> {
  const d = await getDateRow(id);
  if (!d || !sideOf(d, userId)) return null;
  return toView(d, userId);
}

export type DateSummary = { id: string; status: DateRow["status"]; with: string; isDemo: boolean; photo: string | null; createdAt: string };

export async function listMyDates(userId: string): Promise<DateSummary[]> {
  const rows = check(
    await db()
      .from("dates")
      .select("id, user_a, user_b, status, invitee_label, created_at")
      .or(`user_a.eq.${userId},user_b.eq.${userId}`)
      .order("created_at", { ascending: false })
      .limit(30),
  ) as Pick<DateRow, "id" | "user_a" | "user_b" | "status" | "invitee_label" | "created_at">[];
  const ids = [...new Set(rows.flatMap((r) => [r.user_a, r.user_b]).filter((x): x is string => !!x && x !== userId))];
  const people = ids.length
    ? (check(await db().from("profiles").select("user_id, name, is_demo, photo_key").in("user_id", ids)) as { user_id: string; name: string; is_demo: boolean; photo_key: string | null }[])
    : [];
  const byId = new Map(people.map((p) => [p.user_id, p]));
  return rows.map((r) => {
    const other = byId.get((r.user_a === userId ? r.user_b : r.user_a) ?? "");
    return {
      id: r.id,
      status: r.status,
      with: other?.name ?? (r.invitee_label || "Someone you invited"),
      isDemo: other?.is_demo ?? false,
      photo: other ? photoUrl(other) : null,
      createdAt: r.created_at,
    };
  });
}

// ---------------------------------------------------------------------------
// Running a dry run, one step per call

export async function stepDate(id: string, userId: string): Promise<DateView> {
  const d = await getDateRow(id);
  if (!d || !sideOf(d, userId)) throw new UserError("Dry run not found.", 404);
  if (d.status !== "running" || !d.user_b) return toView(d, userId);

  const action = actionAt(d.step);
  if (action.kind === "done") {
    check(await db().from("dates").update({ status: "done" }).eq("id", d.id).eq("step", d.step));
    return toView({ ...d, status: "done" }, userId);
  }

  const [a, b] = await Promise.all([getProfile(d.user_a), getProfile(d.user_b)]);
  if (!a || !b) throw new UserError("One of you deleted their clone.", 410);
  const A: Person = { name: a.name, profile: a.clone };
  const B: Person = { name: b.name, profile: b.clone };

  // Claim this step BEFORE the model call, so parallel requests (two tabs, or someone
  // spamming the endpoint) make one model call. A claim older than 90s is stale.
  const stale = new Date(Date.now() - 90_000).toISOString();
  const claimed = check(
    await db()
      .from("dates")
      .update({ step_claimed_at: new Date().toISOString() })
      .eq("id", d.id)
      .eq("step", d.step)
      .or(`step_claimed_at.is.null,step_claimed_at.lt."${stale}"`)
      .select("id"),
  ) as { id: string }[];
  if (!claimed.length) return toView(d, userId); // someone else is running it; the client asks again

  let result;
  try {
    result = await runStep(d.step, d.events, A, B);
  } catch (err) {
    // Release the claim so a retry can run straight away.
    await db().from("dates").update({ step_claimed_at: null }).eq("id", d.id).eq("step", d.step);
    throw err;
  }
  const patch: Partial<DateRow> & { director_target?: string; step_claimed_at: null } = { step: d.step + 1, step_claimed_at: null };
  if (result.event) patch.events = [...d.events, result.event];
  if (result.directorTarget) patch.director_target = result.directorTarget;
  if (result.report) {
    patch.report = result.report;
    patch.status = "done";
  }
  // Optimistic lock: only advance if nobody else (another tab, the other person) already
  // ran this step. If they did, drop ours and return what's saved.
  const rows = check(await db().from("dates").update(patch).eq("id", d.id).eq("step", d.step).select("*")) as DateRow[];
  const saved = rows[0] ?? (await getDateRow(d.id))!;
  return toView(saved, userId);
}

export async function answerMeet(id: string, userId: string, yes: boolean): Promise<DateView> {
  const d = await getDateRow(id);
  const side = d && sideOf(d, userId);
  if (!d || !side) throw new UserError("Dry run not found.", 404);
  if (d.status !== "done") throw new UserError("Wait for the report first.");
  const col = side === "a" ? "a_meet" : "b_meet";
  // Write-once: an answer can't be flipped to probe the other person's answer.
  const rows = check(await db().from("dates").update({ [col]: yes }).eq("id", d.id).is(col, null).select("*")) as DateRow[];
  if (!rows.length) throw new UserError("You've already answered.", 409);
  return toView(rows[0], userId);
}

// ---------------------------------------------------------------------------
// After the date: was the clone you, and did you meet? These are how the product's two
// claims get measured with real people (scripts/stats.ts adds them up).

async function finishedDate(id: string, userId: string): Promise<{ d: DateRow; side: "a" | "b" }> {
  const d = await getDateRow(id);
  const side = d && sideOf(d, userId);
  if (!d || !side) throw new UserError("Dry run not found.", 404);
  if (d.status !== "done") throw new UserError("Wait for the report first.");
  return { d, side };
}

function saved<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) {
    console.error("Feedback didn't save:", res.error.message);
    throw new UserError("That didn't save. Try again in a moment.", 503);
  }
  return res.data;
}

/** "Did your clone sound like you?" 1 to 5. Private to the person, who can change it. */
export async function rateClone(id: string, userId: string, rating: unknown): Promise<DateView> {
  const { d } = await finishedDate(id, userId);
  if (typeof rating !== "number" || !Number.isInteger(rating) || rating < 1 || rating > 5) throw new UserError("Pick a number from 1 to 5.");
  saved(await db().from("clone_ratings").upsert({ date_id: d.id, user_id: userId, rating }));
  return toView(d, userId);
}

/** "That's not me": a person marks, or unmarks, a line their OWN clone said. Both people see the mark. */
export async function flagLine(id: string, userId: string, line: unknown, notMe: unknown): Promise<DateView> {
  const { d, side } = await finishedDate(id, userId);
  if (typeof line !== "number" || !Number.isInteger(line) || d.events[line]?.speaker !== side) {
    throw new UserError("You can only mark lines your own clone said.");
  }
  if (typeof notMe !== "boolean") throw new UserError("Say whether the line is you or not.");
  saved(
    !notMe
      ? await db().from("line_flags").delete().eq("date_id", d.id).eq("user_id", userId).eq("line", line)
      : await db().from("line_flags").upsert({ date_id: d.id, user_id: userId, line }),
  );
  return toView(d, userId);
}

/** "Did you two meet?" Asked once both have said yes. Private to the person, who can update it. */
export async function answerMet(id: string, userId: string, met: unknown): Promise<DateView> {
  const { d, side } = await finishedDate(id, userId);
  if (met !== "yes" && met !== "not_yet" && met !== "no") throw new UserError("Pick one of the answers.");
  if (d.a_meet !== true || d.b_meet !== true) throw new UserError("This is for after you've both said yes.");
  const rows = saved(await db().from("dates").update({ [side === "a" ? "a_met" : "b_met"]: met }).eq("id", d.id).select("*")) as DateRow[];
  return toView(rows[0] ?? d, userId);
}

// ---------------------------------------------------------------------------
// Match Night: a room people join in person with a code. The host closes it, everyone's
// clone profile is used to order the others (privately), Gale-Shapley pairs the room,
// and each pair gets an ordinary dry run. See lib/matching.ts.

const MAX_NIGHT_PEOPLE = 24; // people waiting to be paired at once; also bounds a round's model calls: one per person
const CODE_LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O or 1/I/L to misread
const NIGHT_CODE = /^[A-Z2-9]{5}$/;

type NightRow = { id: string; code: string; host: string; name: string; status: "open" | "matching" | "matched" };
type MemberRow = {
  user_id: string;
  i_am: Seeker["iAm"];
  open_to: Seeker["openTo"];
  ranking: string[] | null;
  partner: string | null;
  date_id: string | null;
};
type Face = { name: string; photo: string | null };
// What people in a room see of each other when they tap a name: the card an invite already
// shows (first name, photo, where they are at the university, their one line). Nothing private.
type Card = Face & { year: string; bio: string };

export type NightView = {
  code: string;
  name: string;
  status: NightRow["status"];
  hostName: string;
  isHost: boolean;
  joined: boolean;
  // A room is paired in rounds. Whoever a round leaves without a pair stays in the room,
  // new people join with the same code, and the host pairs again. So:
  people: (Card & { me: boolean })[]; // who is waiting to be paired now: their card, nothing private
  alreadyPaired: number; // how many people earlier rounds paired (a count only)
  ranked: number; // while matching: how many of the waiting people have been read so far
  pair: (Card & { dateId: string }) | null; // mine, once I have one; it stays through later rounds
  pairsMade: number | null; // a count only: nobody sees who else was paired with whom
};

export const cleanNightCode = (raw: string) => raw.trim().toUpperCase();

async function getNight(code: string): Promise<NightRow | null> {
  if (!NIGHT_CODE.test(code)) return null;
  return check(await db().from("nights").select("id, code, host, name, status").eq("code", code).maybeSingle()) as NightRow | null;
}

async function nightMembers(nightId: string): Promise<MemberRow[]> {
  return check(
    await db().from("night_members").select("user_id, i_am, open_to, ranking, partner, date_id").eq("night_id", nightId).order("joined_at"),
  ) as MemberRow[];
}

export async function createNight(me: ProfileRow, name: string): Promise<string> {
  // One room for one event. Pressing "Host one" again used to make another room with
  // another code each time, and people ended up in different ones. If this person already
  // has a room open from today, that is the room.
  const since = new Date(Date.now() - 24 * 3_600_000).toISOString();
  const open = check(
    await db().from("nights").select("code").eq("host", me.user_id).eq("status", "open").gte("created_at", since).order("created_at", { ascending: false }).limit(1),
  ) as { code: string }[];
  if (open.length) return open[0].code;

  await takeQuota(me.user_id, "nights", DAILY_NIGHT_LIMIT, "You've opened a lot of rooms today. Try again tomorrow.");
  for (let attempt = 0; attempt < 4; attempt++) {
    const code = Array.from(randomBytes(5), (b) => CODE_LETTERS[b % CODE_LETTERS.length]).join("");
    const res = await db().from("nights").insert({ code, host: me.user_id, name: name.slice(0, 60) }).select("code").maybeSingle();
    if (!res.error && res.data) return code;
    if (res.error && res.error.code !== "23505") throw new Error(res.error.message); // 23505: that code is taken, try another
  }
  throw new UserError("Couldn't open a room. Try again.", 503);
}

export type NightSummary = { code: string; title: string; status: NightRow["status"]; isHost: boolean; joined: boolean; people: number };

/**
 * The rooms this person opened or joined in the last day, newest first: the way back to
 * a room after leaving its page. Only their own rooms, and only what the room page
 * already shows them (its code, its name, how many are in it).
 */
export async function listMyNights(userId: string): Promise<NightSummary[]> {
  const since = new Date(Date.now() - 24 * 3_600_000).toISOString();
  const mine = check(await db().from("night_members").select("night_id").eq("user_id", userId)) as { night_id: string }[];
  const joined = new Set(mine.map((m) => m.night_id));
  const filter = joined.size ? `host.eq.${userId},id.in.(${[...joined].join(",")})` : `host.eq.${userId}`;
  const nights = check(
    await db().from("nights").select("id, code, host, name, status, created_at").or(filter).gte("created_at", since).order("created_at", { ascending: false }).limit(5),
  ) as (NightRow & { created_at: string })[];
  if (!nights.length) return [];
  const [members, hosts] = await Promise.all([
    db().from("night_members").select("night_id").in("night_id", nights.map((n) => n.id)),
    db().from("profiles").select("user_id, name").in("user_id", [...new Set(nights.map((n) => n.host))]),
  ]);
  const count = (id: string) => ((check(members) as { night_id: string }[]) ?? []).filter((m) => m.night_id === id).length;
  const hostName = (id: string) => ((check(hosts) as { user_id: string; name: string }[]) ?? []).find((h) => h.user_id === id)?.name ?? "Someone";
  const all = nights.map((n) => ({
    code: n.code,
    title: n.name || `${hostName(n.host)}'s Match Night`,
    status: n.status,
    isHost: n.host === userId,
    joined: joined.has(n.id),
    people: count(n.id),
  }));
  // Rooms I opened that nobody ever joined are clutter, except the newest: that one is
  // where "Host one" takes me.
  const empty = (n: NightSummary) => n.isHost && n.status === "open" && n.people === 0;
  const newestEmpty = all.find(empty);
  return all.filter((n) => !empty(n) || n === newestEmpty);
}

export async function getNightView(code: string, userId: string): Promise<NightView | null> {
  const night = await getNight(code);
  if (!night) return null;
  const members = await nightMembers(night.id);
  const ids = [...new Set([night.host, ...members.map((m) => m.user_id)])];
  const rows = check(await db().from("profiles").select("user_id, name, year, bio, is_demo, photo_key").in("user_id", ids)) as Pick<
    ProfileRow,
    "user_id" | "name" | "year" | "bio" | "is_demo" | "photo_key"
  >[];
  const face = (id: string): Card => {
    const p = rows.find((r) => r.user_id === id);
    return { name: p?.name ?? "Someone", photo: p ? photoUrl(p) : null, year: p?.year ?? "", bio: p?.bio ?? "" };
  };
  const me = members.find((m) => m.user_id === userId);
  const waiting = members.filter((m) => !m.partner);
  const paired = members.length - waiting.length;
  return {
    code: night.code,
    name: night.name,
    status: night.status,
    hostName: face(night.host).name,
    isHost: night.host === userId,
    joined: !!me,
    people: waiting.map((m) => ({ ...face(m.user_id), me: m.user_id === userId })),
    alreadyPaired: paired,
    ranked: waiting.filter((m) => m.ranking).length,
    pair: me?.partner && me.date_id ? { ...face(me.partner), dateId: me.date_id } : null,
    pairsMade: paired ? Math.floor(paired / 2) : null,
  };
}

export async function joinNight(code: string, me: ProfileRow, iAm: unknown, openTo: unknown): Promise<void> {
  const night = await getNight(code);
  if (!night) throw new UserError("That code doesn't match a Match Night.", 404);
  if (night.status !== "open") throw new UserError("The pairs are being made right now. Ask the host to open the next round, then join.", 409);
  const members = await nightMembers(night.id);
  const waiting = members.filter((m) => !m.partner);
  if (waiting.length >= MAX_NIGHT_PEOPLE && !members.some((m) => m.user_id === me.user_id)) {
    throw new UserError("This round is full. Ask the host to pair it, then join the next one.", 409);
  }
  check(
    await db().from("night_members").upsert({
      night_id: night.id,
      user_id: me.user_id,
      i_am: iAm === "woman" || iAm === "man" || iAm === "nonbinary" ? iAm : null,
      open_to: openTo === "women" || openTo === "men" ? openTo : "everyone",
    }),
  );
}

export async function leaveNight(code: string, userId: string): Promise<void> {
  const night = await getNight(code);
  if (!night || night.status !== "open") throw new UserError("The pairs are already being made.", 409);
  // Only someone still waiting can leave: a pair that has been made stays made.
  check(await db().from("night_members").delete().eq("night_id", night.id).eq("user_id", userId).is("partner", null));
}

/**
 * The next round. The room opens again under the same code: whoever the last round left
 * without a pair is still in it, new people can join, and the host pairs again. People
 * who already have a pair keep it and sit this one out.
 */
export async function reopenNight(code: string, userId: string): Promise<void> {
  const night = await getNight(code);
  if (!night) throw new UserError("That code doesn't match a Match Night.", 404);
  if (night.host !== userId) throw new UserError("Only the host can open the next round.", 403);
  if (night.status !== "matched") return;
  // Last round's orders were made among last round's people: the ones still waiting are read again.
  check(await db().from("night_members").update({ ranking: null }).eq("night_id", night.id).is("partner", null));
  check(await db().from("nights").update({ status: "open" }).eq("id", night.id).eq("status", "matched"));
}

/**
 * The host's browser calls this until the round is matched. Each call does one thing:
 * close the room, read one more person (one model call), or publish the pairs. Only the
 * people still waiting take part: a pair made in an earlier round is left alone.
 */
export async function stepNight(code: string, userId: string): Promise<void> {
  const night = await getNight(code);
  if (!night) throw new UserError("That code doesn't match a Match Night.", 404);
  if (night.host !== userId) throw new UserError("Only the host can start the matching.", 403);
  if (night.status === "matched") return;

  const members = (await nightMembers(night.id)).filter((m) => !m.partner);
  if (night.status === "open") {
    if (members.length < 2) throw new UserError("You need at least two people waiting to be paired.");
    check(await db().from("nights").update({ status: "matching" }).eq("id", night.id).eq("status", "open"));
    return;
  }

  const seekers: Seeker[] = members.map((m) => ({ id: m.user_id, iAm: m.i_am, openTo: m.open_to }));
  const next = members.find((m) => !m.ranking);
  if (next) {
    const self = seekers.find((x) => x.id === next.user_id)!;
    const others = seekers.filter((x) => mutual(self, x));
    const rows = check(await db().from("profiles").select("user_id, name, clone").in("user_id", [self.id, ...others.map((o) => o.id)])) as Pick<
      ProfileRow,
      "user_id" | "name" | "clone"
    >[];
    const person = (id: string): Person | null => {
      const p = rows.find((r) => r.user_id === id);
      return p ? { name: p.name, profile: p.clone } : null;
    };
    const me = person(self.id);
    const candidates = others.flatMap((o) => {
      const p = person(o.id);
      return p ? [{ key: o.id, person: p }] : [];
    });
    const ranking = me ? await rankCandidates(me, candidates) : [];
    check(await db().from("night_members").update({ ranking }).eq("night_id", night.id).eq("user_id", self.id).is("ranking", null));
    return;
  }

  // Everyone has been read: pair the room and start a dry run for each pair.
  const prefs: Prefs = Object.fromEntries(members.map((m) => [m.user_id, m.ranking ?? []]));
  const { pairs } = matchRoom(seekers, prefs);
  const names = check(await db().from("profiles").select("user_id, name").in("user_id", pairs.flat().length ? pairs.flat() : [""])) as {
    user_id: string;
    name: string;
  }[];
  const nameOf = (id: string) => names.find((n) => n.user_id === id)?.name ?? "Someone";
  const payload = pairs.map(([a, b]) => ({ a, b, events: [openingEvent(nameOf(a), nameOf(b))] }));
  const { error } = await db().rpc("finish_night", { p_night: night.id, p_pairs: payload });
  if (error) throw new Error(error.message);
}
