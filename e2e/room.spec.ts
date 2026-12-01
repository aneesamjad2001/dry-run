import { clerk } from "@clerk/testing/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { packAnswers, QUESTIONS } from "../lib/questions";
import { ALEX, SAM } from "./users";

// In a Match Night room, tapping someone shows their card: first name, photo, where they
// are at the university and their one line. The room is never closed here, so nothing is
// paired and no model is called.

async function signIn(browser: Browser, email: string): Promise<{ page: Page; userId: string }> {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/");
  await clerk.signIn({ page, emailAddress: email });
  const userId = await page.evaluate(() => (window as unknown as { Clerk: { user: { id: string } } }).Clerk.user.id);
  return { page, userId };
}

function cloneRow(userId: string, name: string, year: string, bio: string) {
  return {
    user_id: userId,
    name,
    year,
    bio,
    contact: `${name.toLowerCase()}@uchicago.edu`,
    answers: packAnswers(QUESTIONS.map((_, i) => `Answer ${i + 1} from ${name}.`), [], {}),
    clone: {
      summary: `You are ${name}.`,
      looking_for: "Something serious, slowly.",
      values: ["honesty"],
      dealbreakers: ["a secret only the clone knows"],
      conflict_style: "Talks it through.",
      money: "Careful.",
      interests: ["walking"],
      facts: [],
      opinions: [],
      voice: "Short.",
      sample_lines: ["ha ok fair"],
    },
    is_demo: false,
  };
}

test("in a room, tapping someone shows their card and nothing private", async ({ browser }) => {
  const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  const { page: alex, userId: alexId } = await signIn(browser, ALEX);
  const { page: sam, userId: samId } = await signIn(browser, SAM);

  try {
    expect((await db.from("profiles").upsert(cloneRow(alexId, "Alex", "Third-year · Economics", "Runs the lake path at 7am."))).error).toBeNull();
    expect((await db.from("profiles").upsert(cloneRow(samId, "Sam", "Master's, first year · Computer Science", "Will trade study snacks for dog photos."))).error).toBeNull();

    // Alex hosts and joins.
    await alex.goto("/home");
    await alex.getByRole("button", { name: "Host one" }).click();
    await alex.waitForURL(/\/night\/[A-Z2-9]{5}$/);
    const code = alex.url().slice(-5);
    await alex.getByRole("button", { name: "I'm in" }).click();
    await expect(alex.getByText("Alex (you)")).toBeVisible();

    // Sam, on a phone, is told what the room will see before joining.
    await sam.setViewportSize({ width: 390, height: 844 });
    await sam.goto(`/night/${code}`);
    await expect(sam.getByText("People in the room do see your first name, your photo, where you are at UChicago and your one line.")).toBeVisible();
    await sam.getByRole("button", { name: "I'm in" }).click();
    await expect(sam.getByText("Sam (you)")).toBeVisible();

    // A third person with a picture: one of the made-up demo students.
    const room = await db.from("nights").select("id").eq("code", code).single();
    expect((await db.from("night_members").insert({ night_id: room.data!.id, user_id: "demo_maya" })).error).toBeNull();
    const maya = (await db.from("profiles").select("name, year, bio").eq("user_id", "demo_maya").single()).data!;
    await expect(alex.getByRole("heading", { name: "In the room · 3" })).toBeVisible({ timeout: 15_000 });

    // Alex taps Sam: the card, with what Sam chose to show and nothing else.
    await alex.getByRole("button", { name: "Sam", exact: true }).click();
    await expect(alex.getByText("Master's, first year · Computer Science")).toBeVisible();
    await expect(alex.getByText("Will trade study snacks for dog photos.")).toBeVisible();
    await expect(alex.getByText("a secret only the clone knows")).toHaveCount(0);
    await expect(alex.getByText("sam@uchicago.edu")).toHaveCount(0);
    // Then Maya, who has a picture: the card changes to hers.
    await alex.getByRole("button", { name: maya.name, exact: true }).click();
    await expect(alex.getByRole("img", { name: `${maya.name}'s photo` })).toBeVisible();
    await expect(alex.getByText(maya.bio)).toBeVisible();
    await expect(alex.getByText("Will trade study snacks for dog photos.")).toBeHidden();
    await alex.screenshot({ path: "test-results/screens/10-room-card.png", fullPage: true });
    // Tapping again puts it away.
    await alex.getByRole("button", { name: maya.name, exact: true }).click();
    await expect(alex.getByText(maya.bio)).toBeHidden();

    // The same on Sam's phone, and nothing is wider than the screen.
    await sam.getByRole("button", { name: "Alex", exact: true }).click();
    await expect(sam.getByText("Third-year · Economics")).toBeVisible();
    await expect(sam.getByText("Runs the lake path at 7am.")).toBeVisible();
    expect(await sam.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await sam.screenshot({ path: "test-results/screens/10-room-card-phone.png", fullPage: true });

    // The host can still close the room: the list is the same people, counted the same way.
    await expect(alex.getByRole("button", { name: "Close the room and pair everyone" })).toBeEnabled();
  } finally {
    await db.from("profiles").delete().in("user_id", [alexId, samId]);
  }
});
