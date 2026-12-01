import { clerk } from "@clerk/testing/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { packAnswers, QUESTIONS } from "../lib/questions";
import { ALEX, GUEST } from "./users";

// Dry Run is for UChicago students, with one door open wider: someone sent an invite link
// may answer it with any email. This checks both halves: the invite works for a guest, and
// nothing else does. Clones are written straight into the database, so the only model
// calls are the first line or two of the dry run the guest accepts.

async function signIn(browser: Browser, email: string): Promise<{ page: Page; userId: string }> {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/");
  await clerk.signIn({ page, emailAddress: email });
  const userId = await page.evaluate(() => (window as unknown as { Clerk: { user: { id: string } } }).Clerk.user.id);
  return { page, userId };
}

/**
 * The status of a JSON request made by the page itself, as that person. Clerk's session
 * token lasts a minute; a request made between two refreshes came back 401 ("sign in
 * first") instead of the answer under test, so each request carries a fresh token.
 */
async function send(page: Page, method: "GET" | "POST", path: string, body?: unknown): Promise<number> {
  // A page that has only just loaded may not have its session ready yet.
  await page.waitForFunction(() => !!(window as unknown as { Clerk?: { session?: unknown } }).Clerk?.session);
  return page.evaluate(
    async ([m, p, b]) => {
      const token = await (window as unknown as { Clerk: { session: { getToken: () => Promise<string> } } }).Clerk.session.getToken();
      const res = await fetch(p as string, {
        method: m as string,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: m === "GET" ? undefined : JSON.stringify(b ?? {}),
      });
      return res.status;
    },
    [method, path, body] as const,
  );
}

function cloneRow(userId: string, name: string, contact: string) {
  return {
    user_id: userId,
    name,
    year: "",
    bio: `${name}, for the guest test.`,
    contact,
    answers: packAnswers(QUESTIONS.map((_, i) => `Answer ${i + 1} from ${name}.`), [], {}),
    clone: {
      summary: `You are ${name}. You like long walks by the lake and cooking for friends.`,
      looking_for: "Something serious, slowly.",
      values: ["honesty", "showing up on time"],
      dealbreakers: [],
      conflict_style: "Talks it through the same day.",
      money: "Careful, but spends on food.",
      interests: ["walking", "cooking"],
      facts: ["Doesn't smoke or vape.", "Drinks coffee and loves it."],
      opinions: ["Deep dish is a casserole."],
      voice: "Short, friendly, lowercase.",
      sample_lines: ["ha ok fair", "wait tell me more"],
    },
    is_demo: false,
  };
}

test("someone sent an invite link can answer it with any email, and nothing else opens to them", async ({ browser }) => {
  const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  const { page: alex, userId: alexId } = await signIn(browser, ALEX);
  const { page: guest, userId: guestId } = await signIn(browser, GUEST);

  try {
    // Alex, a UChicago student with a clone, makes an invite link.
    expect((await db.from("profiles").upsert(cloneRow(alexId, "Alex", "@alex.runs on Instagram"))).error).toBeNull();
    await alex.goto("/home");
    await expect(alex.getByText("They can sign up with any email")).toBeVisible();
    await alex.getByRole("button", { name: "Get invite link" }).click();
    const message = await alex.getByText(/\/i\/[A-Za-z0-9_-]{10,}/).first().textContent();
    const link = message!.match(/\/i\/[A-Za-z0-9_-]{10,}/)![0];
    const token = link.slice(3);

    // The guest, signed in with a non-UChicago email and no invite in hand: nothing opens.
    await guest.goto("/home");
    await guest.waitForURL(/\/uchicago-only/);
    await expect(guest.getByText("Were you sent an invite link?")).toBeVisible();
    await guest.goto("/interview");
    await guest.waitForURL(/\/uchicago-only/);
    await guest.goto("/interview?next=%2Fi%2Fnot-a-real-token-123");
    await guest.waitForURL(/\/uchicago-only/);
    expect(await send(guest, "POST", "/api/profile/followups", {})).toBe(403);
    expect(await send(guest, "POST", "/api/profile", { invite: "not-a-real-token-123" })).toBe(403);

    // With the link, the invite opens and so does the interview it leads to.
    await guest.goto(link);
    await expect(guest.getByRole("heading", { name: /Alex wants your clones to go on a/ })).toBeVisible();
    await guest.getByRole("link", { name: "Build my clone first" }).click();
    await expect(guest.getByRole("heading", { name: /build your clone/i })).toBeVisible();
    // The token is what lets a guest build: with it the request gets past the door and is
    // then turned away as an empty interview, before any model call.
    expect(await send(guest, "POST", "/api/profile/followups", { invite: token })).toBe(400);
    expect(await send(guest, "POST", "/api/profile", { invite: token })).toBe(400);

    // Their clone (written directly, to spare model calls), then they accept.
    expect((await db.from("profiles").upsert(cloneRow(guestId, "Riley", "riley@example.com"))).error).toBeNull();
    await guest.goto(link);
    await guest.getByRole("button", { name: "Send our clones on a date" }).click();
    await guest.waitForURL(/\/dates\//);
    await expect(guest.getByText("You & Alex", { exact: true })).toBeVisible();
    await expect(guest.getByText("Alex's clone", { exact: true }).first()).toBeVisible({ timeout: 120_000 });

    // The guest's own pages work: their dry runs, their profile.
    await guest.goto("/home");
    await expect(guest.getByText("You're here as a guest")).toBeVisible();
    await expect(guest.getByRole("link", { name: /Alex/ })).toBeVisible();
    await expect(guest.getByRole("heading", { name: "Invite someone you matched with" })).toHaveCount(0);
    await expect(guest.getByRole("heading", { name: "Match Night" })).toHaveCount(0);
    await guest.screenshot({ path: "test-results/screens/9-guest-home.png", fullPage: true });
    await guest.goto("/profile");
    await expect(guest.getByRole("heading", { name: "This is you on Dry Run" })).toBeVisible();

    // Everything else stays UChicago-only, on the server as well as on the page.
    expect(await send(guest, "POST", "/api/dates", { invite: true })).toBe(403);
    expect(await send(guest, "POST", "/api/dates", { demo: "demo_maya" })).toBe(403);
    expect(await send(guest, "POST", "/api/nights", {})).toBe(403);
    expect(await send(guest, "GET", "/api/nights/ABCDE")).toBe(403);
    expect(await send(guest, "POST", "/api/nights/ABCDE", { action: "join" })).toBe(403);
    await guest.goto("/night/ABCDE");
    await guest.waitForURL(/\/uchicago-only/);

    // And the invite is used up: a second guest account could not ride the same link.
    expect(await send(guest, "POST", `/api/invites/${token}`, { accept: true })).toBe(200); // the same person again: fine
    const used = await db.from("dates").select("status").eq("invite_token", token).single();
    expect(used.data?.status).not.toBe("invited");

    // The student who invited them still has everything.
    await alex.goto("/home");
    await expect(alex.getByRole("heading", { name: "Invite someone you matched with" })).toBeVisible();
    await expect(alex.getByRole("heading", { name: "Match Night" })).toBeVisible();
    await expect(alex.getByRole("link", { name: /Riley/ })).toBeVisible();
  } finally {
    // Deleting the clones takes their dry run with them.
    await db.from("profiles").delete().in("user_id", [alexId, guestId]);
  }
});
