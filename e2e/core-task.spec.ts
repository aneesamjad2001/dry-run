import { clerk } from "@clerk/testing/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { ALEX, SAM } from "./users";

// The core task, end to end, as brand-new people (global.setup deletes their clones first):
//   1. Alex signs up, builds a clone, tries a dry run with demo Maya, reads the report.
//   2. Alex invites Sam; Sam opens the link, builds a clone, accepts; the clones go on a
//      date; both say "want to meet?" and see each other's contact.
// Uses real model calls (free tier), so it takes a few minutes.

const SHOTS = "test-results/screens";
const DATE_TIMEOUT = 10 * 60_000;
// An 8x8 red PNG: enough for the photo picker to crop, shrink and upload.
const TINY_PNG = "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGM4EeWGFTEMLQkAS1VaATTh6jYAAAAASUVORK5CYII=";

async function signIn(browser: Browser, email: string): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/"); // the landing page loads Clerk without a session
  await clerk.signIn({ page, emailAddress: email });
  return page;
}

type Who = {
  name: string;
  level: string; // the chip they tap: Undergrad, Master's, PhD…
  year: string;
  field: string;
  line: string; // what people they invite see under their name
  knows: string; // what their clone is told about it
  bio: string;
  way: string; // how a match reaches them: the chip they tap
  reach: string; // what they type for it
  contact: string; // the line a match sees
  facts: Record<string, string>;
  answers: string[];
};

/** `reloadMidway`: reload the page in the middle of the questions, as a glitch or a stray swipe back would. */
async function interview(page: Page, who: Who, shot: string, reloadMidway = false) {
  await expect(page.getByRole("heading", { name: /build your clone/i })).toBeVisible();
  await page.getByLabel("First name").fill(who.name);
  // Where they are at the university: two taps and a few words, not only "year and major".
  await page.getByRole("group", { name: "Where are you at UChicago?" }).getByRole("button", { name: who.level, exact: true }).click();
  await page.getByRole("group", { name: "Which year?" }).getByRole("button", { name: who.year, exact: true }).click();
  await page.getByLabel("What do you study?").fill(who.field);
  await expect(page.getByText(`People you invite will see: ${who.line}`)).toBeVisible();
  await page.getByLabel("One line about you").fill(who.bio);
  // How a match reaches them. The name of an app alone is not a way to reach anyone.
  const reach = page.getByRole("group", { name: "How should a match reach you?" });
  await reach.getByRole("button", { name: "Something else" }).click();
  await page.getByLabel("Where, and your name there").fill("instagram");
  await expect(page.getByText("Say where and who, for example Snapchat: alex.runs.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Next" })).toBeDisabled();
  await reach.getByRole("button", { name: who.way, exact: true }).click();
  await page.getByLabel(who.way === "Instagram" ? "Your Instagram handle" : "Your email").fill(who.reach);
  await expect(page.getByText(`A match who says yes too will see: ${who.contact}`)).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/${shot}-1-about.png`, fullPage: true });
  await page.getByRole("button", { name: "Next" }).click();

  // Quick facts: one tap each.
  await expect(page.getByRole("heading", { name: "A few things a date would ask." })).toBeVisible();
  for (const [question, option] of Object.entries(who.facts)) {
    await page.getByRole("group", { name: question }).getByRole("button", { name: option, exact: true }).click();
  }
  await page.screenshot({ path: `${SHOTS}/${shot}-2-facts.png`, fullPage: true });
  await page.getByRole("button", { name: "Next" }).click();

  for (const [i, a] of who.answers.entries()) {
    await page.locator("#answer").fill(a);
    if (i === 2) await page.screenshot({ path: `${SHOTS}/${shot}-2-question.png`, fullPage: true });
    if (i === 2 && reloadMidway) {
      // Nothing is lost: the same question comes back with the answer still in it.
      await page.reload();
      await expect(page.getByText("Welcome back.")).toBeVisible();
      await expect(page.locator("#answer")).toHaveValue(a);
      await page.screenshot({ path: `${SHOTS}/${shot}-2-resumed.png`, fullPage: true });
      // ...and so is everything before it.
      await page.getByRole("button", { name: "Back" }).click();
      await expect(page.locator("#answer")).toHaveValue(who.answers[1]);
      await page.getByRole("button", { name: "Next" }).click();
      await expect(page.locator("#answer")).toHaveValue(a);
    }
    await page.getByRole("button", { name: "Next" }).click();
  }

  // Follow-ups are written for this person, so there may be 0 to 3 of them.
  const review = page.getByRole("heading", { name: "Does this sound like you?" });
  const followUp = page.getByText("One more thing");
  for (let n = 0; n < 4; n++) {
    await expect(review.or(followUp)).toBeVisible({ timeout: 120_000 });
    if (await review.isVisible()) break;
    const asked = await page.locator("label[for=answer]").innerText();
    if (n === 0) await page.screenshot({ path: `${SHOTS}/${shot}-2-follow-up.png`, fullPage: true });
    await page.locator("#answer").fill(who.answers[3]); // any honest answer: the money one
    await page.getByRole("button", { name: /^(Next|Build my clone)$/ }).click();
    await expect(page.locator("label[for=answer]").filter({ hasText: asked })).toBeHidden({ timeout: 120_000 });
  }
  await expect(review).toBeVisible({ timeout: 120_000 });
  await expect(page.getByText(who.knows)).toBeVisible(); // the clone knows their year and subject, so it won't guess
  await page.screenshot({ path: `${SHOTS}/${shot}-3-review.png`, fullPage: true });
  await page.getByRole("button", { name: "That's me" }).click();
}

const ALEX_PROFILE = {
  name: "Alex",
  level: "Undergrad",
  year: "Third-year",
  field: "Economics",
  line: "Third-year · Economics",
  knows: "Is a third-year undergraduate studying Economics.",
  bio: "Lake runs, cheap ramen, and arguing about the best study spot.",
  way: "Instagram",
  reach: "@alex.runs", // typed with the @, as people do
  contact: "@alex.runs on Instagram",
  facts: { "Do you smoke or vape?": "Never", "How do you eat?": "Everything", "Pets?": "Love them, none yet", "Kids someday?": "Yes" },
  answers: [
    "up at 7, run along the lake to the point, then ramen in chinatown with my roommate and a movie at the music box",
    "something serious honestly. im tired of talking to people for weeks and never meeting",
    "smoking is a hard no. also people who are rude to waiters",
    "saver. i budget everything and a $300 weekend trip would be my whole month, so probably no",
    "i say it straight away and want to talk it out the same day, i hate the silent treatment",
    "the reg is a better study spot than harper and i will die on that hill",
    "staying in chicago, consulting job lined up. kids someday yes",
    "lol ok wait that's actually so good. are we still on for 7?? bringing snacks",
  ],
};

const SAM_PROFILE = {
  name: "Sam",
  level: "Master's",
  year: "Second year",
  field: "Anthropology",
  line: "Master's, second year · Anthropology",
  knows: "Is a second-year master's student in Anthropology.",
  bio: "Fourteen countries, film cameras, live music at the Empty Bottle.",
  way: "Email",
  reach: "sam.e2e@example.com",
  contact: "sam.e2e@example.com",
  facts: { "Do you smoke or vape?": "Sometimes", "How do you eat?": "Vegetarian", "Coffee?": "Tea person", "Friday night?": "Out" },
  answers: [
    "sleep in, film photography walk through pilsen, tacos, then a show at the empty bottle",
    "open to something serious if they like adventures",
    "someone who won't travel. and people who plan every single minute",
    "spender honestly. id do the $300 trip and eat ramen after, experiences > stuff",
    "i joke first, cool off, then talk it through properly",
    "chicago winters are fine if you have the right coat",
    "probably moving abroad for a year, then who knows",
    "haha no way. ok but have you been to mexico city, we should just book it",
  ],
};

test("a new person does the whole core task, then invites a match", async ({ browser }) => {
  // ---- 1. Alex: sign up, build a clone, dry run with a demo person --------------------
  const alex = await signIn(browser, ALEX);
  await alex.goto("/home");
  await alex.waitForURL(/\/interview/); // signed in, no clone yet: straight to the interview
  await interview(alex, ALEX_PROFILE, "1-alex", true);

  await expect(alex.getByRole("heading", { name: "Hi Alex." })).toBeVisible();

  // The saved draft is gone once the clone is built, and the level reads back from what was stored.
  await alex.goto("/interview");
  await expect(alex.getByRole("heading", { name: "Update your clone" })).toBeVisible();
  await expect(alex.getByText("Welcome back.")).toHaveCount(0);
  await expect(alex.getByRole("button", { name: "Undergrad", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(alex.getByRole("button", { name: "Third-year", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(alex.getByLabel("What do you study?")).toHaveValue("Economics");
  await alex.goto("/home");
  await expect(alex.getByRole("heading", { name: "Hi Alex." })).toBeVisible();

  // How a match reaches Alex is on the home page, and can be changed without a new interview.
  await expect(alex.getByText("@alex.runs on Instagram")).toBeVisible();
  await alex.getByRole("button", { name: "Change it" }).click();
  await alex.getByRole("group", { name: "How should a match reach you?" }).getByRole("button", { name: "Phone" }).click();
  await expect(alex.getByRole("button", { name: "Save" })).toBeDisabled(); // nothing typed yet
  await alex.getByLabel("Your number").fill("773 555 0123");
  await alex.getByRole("button", { name: "Save" }).click();
  // Saved, not just previewed: the box closes and shows the new line.
  await expect(alex.getByRole("button", { name: "Change it" })).toBeVisible();
  await expect(alex.getByText("773 555 0123 (call or text)")).toBeVisible();
  await alex.reload();
  await expect(alex.getByText("773 555 0123 (call or text)")).toBeVisible();
  await alex.getByRole("button", { name: "Change it" }).click();
  await alex.getByRole("group", { name: "How should a match reach you?" }).getByRole("button", { name: "Instagram" }).click();
  await alex.getByLabel("Your Instagram handle").fill("https://www.instagram.com/alex.runs/"); // a pasted profile link works too
  await alex.getByRole("button", { name: "Save" }).click();
  await expect(alex.getByRole("button", { name: "Change it" })).toBeVisible();
  await expect(alex.getByText("@alex.runs on Instagram")).toBeVisible();
  await alex.screenshot({ path: `${SHOTS}/1-alex-4-home.png`, fullPage: true });

  await alex.getByRole("button", { name: "Start a dry run with Maya" }).click();
  await alex.waitForURL(/\/dates\//);
  await expect(alex.getByText("Your clone").first()).toBeVisible({ timeout: 120_000 });
  await alex.screenshot({ path: `${SHOTS}/1-alex-5-date-live.png`, fullPage: true });

  const started = Date.now();
  await expect(alex.getByRole("heading", { name: "Before you meet Maya" })).toBeVisible({ timeout: DATE_TIMEOUT });
  console.log(`demo dry run took ${Math.round((Date.now() - started) / 1000)}s after the first line`);
  await alex.screenshot({ path: `${SHOTS}/1-alex-6-report.png`, fullPage: true });

  await alex.getByRole("button", { name: "Yes, I'd meet" }).click();
  await expect(alex.getByText(/Maya is a demo person/)).toBeVisible();

  // After the date: was the clone Alex? A rating (private), and one line marked "not me".
  await expect(alex.getByRole("heading", { name: "Ask each other" })).toBeVisible();
  await alex.getByRole("button", { name: "4 out of 5" }).click();
  await expect(alex.getByText("Thanks. You can change it.")).toBeVisible();
  await alex.getByRole("button", { name: "Not me", exact: true }).first().click();
  await expect(alex.getByRole("button", { name: "Marked as not you. Undo" })).toBeVisible();
  await alex.reload(); // both are saved, not just shown
  await expect(alex.getByRole("button", { name: "4 out of 5" })).toHaveAttribute("aria-pressed", "true");
  await expect(alex.getByRole("button", { name: "Marked as not you. Undo" })).toBeVisible();
  await alex.screenshot({ path: `${SHOTS}/1-alex-7-meet.png`, fullPage: true });

  // ---- 2. Alex invites Sam --------------------------------------------------------------
  await alex.goto("/home");
  await alex.getByLabel("Who is it for?").fill("Sam from Hinge");
  await alex.getByRole("button", { name: "Get invite link" }).click();
  const message = await alex.locator("p", { hasText: "/i/" }).innerText();
  const link = message.match(/https?:\/\/\S+\/i\/[A-Za-z0-9_-]+/)?.[0];
  expect(link).toBeTruthy();
  await alex.screenshot({ path: `${SHOTS}/2-alex-1-invite.png`, fullPage: true });

  // ---- 3. Sam opens the link, builds a clone, accepts -------------------------------------
  const sam = await signIn(browser, SAM);
  await sam.goto(link!);
  await expect(sam.getByRole("heading", { name: /Alex wants your clones to go on a/ })).toBeVisible();
  await expect(sam.getByText(ALEX_PROFILE.line)).toBeVisible(); // who is inviting you: their year and subject
  await sam.screenshot({ path: `${SHOTS}/3-sam-1-invite.png`, fullPage: true });
  await sam.getByRole("link", { name: "Build my clone first" }).click();
  await interview(sam, SAM_PROFILE, "3-sam");
  await sam.waitForURL(/\/i\//); // back to the invite after the interview
  await sam.getByRole("button", { name: "Send our clones on a date" }).click();
  await sam.waitForURL(/\/dates\//);
  await expect(sam.getByRole("heading", { name: "Before you meet Alex" })).toBeVisible({ timeout: DATE_TIMEOUT });
  await sam.screenshot({ path: `${SHOTS}/3-sam-2-report.png`, fullPage: true });

  // ---- 4. Both want to meet: contacts appear -----------------------------------------------
  await sam.getByRole("button", { name: "Yes, I'd meet" }).click();
  await expect(sam.getByText(/as soon as they say yes too/)).toBeVisible();

  await alex.goto("/home");
  await alex.getByRole("link", { name: /Sam/ }).first().click();
  await expect(alex.getByRole("heading", { name: "Before you meet Sam" })).toBeVisible();
  await alex.getByRole("button", { name: "Yes, I'd meet" }).click();
  await expect(alex.getByText("sam.e2e@example.com")).toBeVisible();
  await expect(alex.getByRole("link", { name: "Write an email" })).toHaveAttribute("href", "mailto:sam.e2e@example.com");
  await alex.screenshot({ path: `${SHOTS}/4-alex-contact.png`, fullPage: true });

  // Sam's page polls, so it shows Alex's contact without a reload.
  await expect(sam.getByText("@alex.runs on Instagram")).toBeVisible({ timeout: 30_000 });
  await expect(sam.getByRole("link", { name: "Open Instagram" })).toHaveAttribute("href", "https://instagram.com/alex.runs");

  // Sam disowns a line his clone said. Alex sees that; Sam's rating stays Sam's.
  await sam.getByRole("button", { name: "Not me", exact: true }).first().click();
  await expect(sam.getByRole("button", { name: "Marked as not you. Undo" })).toBeVisible();
  await sam.getByRole("button", { name: "2 out of 5" }).click();
  await expect(sam.getByText("Thanks. You can change it.")).toBeVisible();
  await alex.reload();
  await expect(alex.getByText("Sam says their clone got this wrong")).toBeVisible();
  for (const n of [1, 2, 3, 4, 5]) await expect(alex.getByRole("button", { name: `${n} out of 5` })).toHaveAttribute("aria-pressed", "false");
  // Alex can't mark Sam's lines: only Alex's own carry the link.
  await expect(alex.getByRole("button", { name: "Not me", exact: true })).toHaveCount(6);

  // "Did you two meet?" comes once both said yes.
  await sam.getByRole("button", { name: "Not yet" }).click();
  await expect(sam.getByText("Come back and tell us when you do.")).toBeVisible();
  await sam.screenshot({ path: `${SHOTS}/4-sam-contact.png`, fullPage: true });

  // ---- 5. Alex adds a photo -----------------------------------------------------------------
  await alex.goto("/home");
  await alex.getByLabel("Choose a photo").setInputFiles({ name: "me.png", mimeType: "image/png", buffer: Buffer.from(TINY_PNG, "base64") });
  await expect(alex.getByText("Your photo")).toBeVisible();
  await alex.screenshot({ path: `${SHOTS}/5-alex-photo.png`, fullPage: true });

  // ---- 6. Match Night: Alex hosts a room, Sam joins with the code, the room is paired ------
  await alex.getByRole("button", { name: "Host one" }).click();
  await alex.waitForURL(/\/night\/[A-Z2-9]{5}$/);
  const code = alex.url().slice(-5);
  await alex.getByRole("button", { name: "I'm in" }).click();
  await expect(alex.getByText("Alex (you)")).toBeVisible();
  // Alex's screen is now what the room scans to join.
  await expect(alex.getByRole("img", { name: "QR code to join this room" })).toBeVisible();

  // Sam joins on a phone, like most people in a room will.
  await sam.setViewportSize({ width: 390, height: 844 });
  await sam.goto("/home");
  await sam.getByLabel("Match Night code").fill(code.toLowerCase()); // typed in lower case on purpose
  await sam.getByRole("button", { name: "Join", exact: true }).click();
  await sam.waitForURL(/\/night\//);
  // Click until it sticks: the first click can land before the page is interactive.
  const nonbinary = sam.getByRole("button", { name: "Nonbinary" });
  await expect(async () => {
    await nonbinary.click();
    await expect(nonbinary).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
  }).toPass();
  await sam.screenshot({ path: `${SHOTS}/6-sam-1-join.png`, fullPage: true });
  await sam.getByRole("button", { name: "I'm in" }).click();
  await expect(sam.getByText("Sam (you)")).toBeVisible();
  await sam.screenshot({ path: `${SHOTS}/6-sam-2-room.png`, fullPage: true });
  // Nothing in the room is wider than the phone.
  expect(await sam.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  // Alex's room polls, so Sam shows up without a reload.
  await expect(alex.getByRole("listitem").filter({ hasText: "Sam" })).toBeVisible({ timeout: 15_000 });
  await alex.screenshot({ path: `${SHOTS}/6-alex-2-room.png`, fullPage: true });

  // Leave the room and come back without the code: it is on the home page, for both of them.
  await alex.goto("/home");
  await expect(alex.getByText("Open · 2 people in the room · you're hosting")).toBeVisible();
  await alex.screenshot({ path: `${SHOTS}/6-alex-2b-your-rooms.png`, fullPage: true });
  await alex.getByRole("link", { name: /Alex's Match Night/ }).click();
  await alex.waitForURL(/\/night\/[A-Z2-9]{5}$/);
  await expect(alex.getByText("Alex (you)")).toBeVisible();
  await sam.goto("/home");
  await sam.getByRole("link", { name: /Alex's Match Night/ }).click();
  await expect(sam.getByText("Sam (you)")).toBeVisible();

  await alex.getByRole("button", { name: "Close the room and pair everyone" }).click();

  await expect(alex.getByText("your clone is going on a first date with")).toBeVisible({ timeout: 180_000 });
  await expect(alex.getByText("Sam", { exact: true })).toBeVisible();
  await alex.screenshot({ path: `${SHOTS}/6-alex-3-pair.png`, fullPage: true });
  await expect(sam.getByText("your clone is going on a first date with")).toBeVisible({ timeout: 30_000 }); // Sam's room polls too
  await expect(sam.getByRole("link", { name: "Watch the date" })).toBeVisible();
  await sam.screenshot({ path: `${SHOTS}/6-sam-3-pair.png`, fullPage: true });

  // ---- 7. The same room, a second round ---------------------------------------------------
  // "Host one" again is the same room, not a new code.
  await alex.goto("/home");
  await alex.getByRole("link", { name: /Alex's Match Night/ }).click();
  await alex.waitForURL(new RegExp(`/night/${code}$`));
  await alex.getByRole("button", { name: "Open the next round" }).click();
  // Alex keeps Sam; the room is open again under the same code, with nobody waiting yet.
  await expect(alex.getByText("your clone is going on a first date with")).toBeVisible();
  await expect(alex.getByText("2 people already paired tonight.")).toBeVisible();
  await expect(alex.getByRole("button", { name: "Close the room and pair everyone" })).toBeDisabled();
  await alex.goto("/home");
  await alex.getByRole("button", { name: "Host one" }).click();
  await alex.waitForURL(new RegExp(`/night/${code}$`)); // the open room, not another one

  // Two more people arrive (two of the made-up demo students stand in for them).
  const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  const room = await db.from("nights").select("id").eq("code", code).single();
  expect(room.error).toBeNull();
  const joinAs = async (id: string) => expect((await db.from("night_members").insert({ night_id: room.data!.id, user_id: id })).error).toBeNull();
  await joinAs("demo_maya");
  await expect(alex.getByRole("heading", { name: "Waiting to be paired · 1" })).toBeVisible({ timeout: 15_000 });
  await expect(alex.getByRole("button", { name: "Close the room and pair everyone" })).toBeDisabled(); // one person can't be paired
  await joinAs("demo_leo");
  await expect(alex.getByRole("heading", { name: "Waiting to be paired · 2" })).toBeVisible({ timeout: 15_000 });
  await alex.screenshot({ path: `${SHOTS}/7-alex-1-round-two.png`, fullPage: true });
  await alex.getByRole("button", { name: "Close the room and pair everyone" }).click();
  await expect(alex.getByRole("heading", { name: "2 pairs made so far" })).toBeVisible({ timeout: 180_000 });
  // The second round paired only the two who were waiting: Alex and Sam still have each other.
  await expect(alex.getByText("Sam", { exact: true })).toBeVisible();
  const pairs = await db.from("night_members").select("user_id, partner").eq("night_id", room.data!.id);
  const partnerOf = Object.fromEntries((pairs.data ?? []).map((m) => [m.user_id, m.partner]));
  expect(partnerOf["demo_maya"]).toBe("demo_leo");
  expect(partnerOf["demo_leo"]).toBe("demo_maya");
  await alex.screenshot({ path: `${SHOTS}/7-alex-2-two-rounds.png`, fullPage: true });

  // The pair is an ordinary dry run.
  await sam.getByRole("link", { name: "Watch the date" }).click();
  await sam.waitForURL(/\/dates\//);
  await expect(sam.getByText("Your clone").first()).toBeVisible({ timeout: 120_000 });
  await sam.screenshot({ path: `${SHOTS}/6-sam-4-date.png`, fullPage: true });
});
