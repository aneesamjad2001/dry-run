import { expect, test } from "@playwright/test";
import { SAMPLE } from "../lib/sample";

// The sample date is open to everyone: no sign-in and no model calls, so this is fast.

const SHOTS = "test-results/screens";

test("anyone can watch the sample date and read its report, on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.screenshot({ path: `${SHOTS}/7-landing-phone.png`, fullPage: true });
  await page.getByRole("link", { name: "Watch a sample date" }).click();
  await expect(page.getByRole("heading", { name: `${SAMPLE.a.name}'s clone meets ${SAMPLE.b.name}'s clone` })).toBeVisible();

  // It plays by itself: lines arrive without a click.
  await expect(page.getByText(`${SAMPLE.b.name}'s clone`, { exact: true }).first()).toBeVisible({ timeout: 15_000 });
  await page.screenshot({ path: `${SHOTS}/7-sample-1-playing.png` });

  await page.getByRole("button", { name: "Skip to the report" }).click();
  await expect(page.getByRole("heading", { name: `Before ${SAMPLE.a.name} and ${SAMPLE.b.name} meet` })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ask each other" })).toBeVisible();
  await expect(page.getByText(SAMPLE.report.starters[0])).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/7-sample-2-report.png`, fullPage: true });

  // Nothing on the page is wider than the phone.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.getByRole("link", { name: "Build your clone" }).click();
  await page.waitForURL(/\/sign-in/);
});
