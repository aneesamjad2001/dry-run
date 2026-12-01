import { clerk } from "@clerk/testing/playwright";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { FACTS, packAnswers, QUESTIONS } from "../lib/questions";
import { SAM } from "./users";

// "My profile": everything Dry Run holds about me, shown only to me. The clone is written
// straight into the database here, so this makes no model calls and takes seconds.

const SHOTS = "test-results/screens";

test("I can see my whole profile: the card others see, what my clone knows, and my answers", async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/");
  await clerk.signIn({ page, emailAddress: SAM });
  const userId = await page.evaluate(() => (window as unknown as { Clerk: { user: { id: string } } }).Clerk.user.id);

  const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
  const core = QUESTIONS.map((_, i) => (i === 0 ? "Farmers market, then the Point with a book." : `Answer number ${i + 1}.`));
  const saved = await db.from("profiles").upsert({
    user_id: userId,
    name: "Sam",
    year: "Master's, first year · Computer Science",
    bio: "Will trade study snacks for dog photos.",
    contact: "@sam.codes on Instagram",
    answers: packAnswers(core, [{ question: "What does a good week look like?", answer: "Two long runs and one new recipe." }], { [FACTS[0].id]: FACTS[0].options[0].label }),
    clone: {
      summary: "You plan your week around long runs and cook to wind down.",
      looking_for: "Something serious, slowly.",
      values: ["people who show up", "time outdoors"],
      dealbreakers: ["won't date a smoker"],
      conflict_style: "Goes quiet, then talks it out the next day.",
      money: "Saver. Splits trips evenly.",
      interests: ["running", "cooking"],
      opinions: ["The Reg is better than Mansueto."],
      voice: "Short, lowercase, no emoji.",
      sample_lines: ["ok but have you tried the lake path at 7am"],
      // no `facts`: a clone built before that field existed must still show
    },
    is_demo: false,
  });
  expect(saved.error).toBeNull();

  try {
    // Reached from the home page and from the header.
    await page.goto("/home");
    await page.getByRole("link", { name: "See my whole profile" }).click();
    await expect(page.getByRole("heading", { name: "This is you on Dry Run" })).toBeVisible();

    // The card another student sees.
    await expect(page.getByRole("heading", { name: "Sam", exact: true })).toBeVisible();
    await expect(page.getByText("Master's, first year · Computer Science")).toBeVisible();
    await expect(page.getByText("Will trade study snacks for dog photos.")).toBeVisible();
    // How a match reaches me, and when it is shared.
    await expect(page.getByText("@sam.codes on Instagram")).toBeVisible();
    await expect(page.getByText("Only shown when you both say you want to meet.")).toBeVisible();
    // What only my clone knows.
    await expect(page.getByText("You plan your week around long runs and cook to wind down.")).toBeVisible();
    await expect(page.getByText("won't date a smoker")).toBeVisible();
    await expect(page.getByText("Saver. Splits trips evenly.")).toBeVisible();
    // My own answers: taps as they were tapped, written ones behind one click.
    await expect(page.getByRole("listitem").filter({ hasText: `${FACTS[0].q} ${FACTS[0].options[0].label}` })).toBeVisible();
    await expect(page.getByText("Farmers market, then the Point with a book.")).toBeHidden();
    await page.getByText("The 9 questions you answered in your own words").click();
    await expect(page.getByText("Farmers market, then the Point with a book.")).toBeVisible();
    await expect(page.getByText("Two long runs and one new recipe.")).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/8-profile-desktop.png`, fullPage: true });

    // On a phone nothing is wider than the screen, and the header still fits.
    await page.setViewportSize({ width: 375, height: 800 });
    await page.getByRole("link", { name: "My profile" }).click();
    await expect(page.getByRole("heading", { name: "This is you on Dry Run" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: `${SHOTS}/8-profile-phone.png`, fullPage: true });
  } finally {
    await db.from("profiles").delete().eq("user_id", userId);
  }
});
