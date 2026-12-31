import { press } from "../../generators/exercises/press-keys.ts";
import { expect, shownKeys, test } from "./app.ts";

test("a timed run has one set for each course and part of Vim", async ({ page }) => {
  await page.goto("/run/");
  const sets = page.getByRole("group", { name: "Exercises" }).getByRole("button");
  await expect(sets).toHaveText([
    "basics",
    "motions",
    "operators",
    "search",
    "objects",
    "visual",
    "power",
    "lazyvim",
    "tmux",
  ]);
  await sets.filter({ hasText: "lazyvim" }).click();
  await expect(sets.filter({ hasText: "lazyvim" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".exercise .prompt")).not.toBeEmpty();
});

test("the reset icon in a timed run resets the exercise, not the run", async ({ page }) => {
  await page.clock.install();
  await page.goto("/run/");
  const clock = page.locator(".status strong");
  await expect(clock).toHaveText("30");
  const prompt = await page.locator(".prompt").textContent();
  await page.keyboard.press("l");
  await page.clock.runFor(5000);
  await page.getByRole("button", { name: "reset this exercise" }).click();
  await expect(page.locator(".count")).toContainText(/^0 \//);
  await expect(page.locator(".prompt")).toHaveText(prompt!);
  await page.clock.runFor(1000);
  await expect(clock).toHaveText(/^2[2-5]$/);
});

test("a timed run counts down from the first key, reports results and restarts", async ({ page }) => {
  await page.clock.install();
  await page.goto("/run/");
  await page.getByRole("button", { name: "operators" }).click();
  const clock = page.locator(".status strong");
  await expect(page.getByRole("button", { name: "operators", pressed: true })).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.clock.runFor(5000);
  await expect(clock).toHaveText("30");
  for (let i = 0; i < 3; i++) {
    await press(page, (await shownKeys(page)).join(""));
    await expect(page.locator(".message")).toHaveText("Solved with the keys shown");
    await page.clock.runFor(200);
    await expect(page.locator(".message")).toHaveText("");
  }
  await page.clock.runFor(10_000);
  await expect(clock).toHaveText(/^(19|20)$/);
  await page.clock.runFor(25_000);
  await expect(page.locator("h1")).toHaveText("Run finished");
  await expect(page.locator(".figures")).toContainText("exercises per minute6clean0%");
  await page.keyboard.press("Control+Enter");
  await expect(clock).toHaveText("30");
  await page.goto("/stats/");
  await expect(page.getByRole("table", { name: "Latest runs" })).toContainText("operators");
});

test("a run with nothing solved is not saved", async ({ page }) => {
  await page.clock.install();
  await page.goto("/run/");
  await expect(page.locator(".prompt")).not.toBeEmpty();
  await page.keyboard.press("z");
  await page.clock.runFor(31_000);
  await expect(page.locator("h1")).toHaveText("No exercises solved this time");
  expect(await page.evaluate(() => localStorage.getItem("vimmonkey.v1"))).toBeNull();
});

test("leaving during a run stops its clock", async ({ page }) => {
  await page.clock.install();
  await page.goto("/run/");
  await expect(page.locator(".prompt")).not.toBeEmpty();
  await page.keyboard.press("z");
  await page.goto("/stats/");
  await page.clock.runFor(40_000);
  await expect(page.locator("h1")).toHaveText("No stats yet");
});

test("the clock note goes away once the clock runs", async ({ page }) => {
  await page.goto("/run/");
  await expect(page.getByText("The clock starts with your first key")).toBeVisible();
  await press(page, "x");
  await expect(page.getByText("The clock starts with your first key")).toHaveCount(0);
});

test("the results of a run fit a phone without sideways scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.clock.install();
  await page.goto("/run/");
  await page.getByRole("button", { name: "operators" }).click();
  for (let i = 0; i < 12; i++) {
    await press(page, (await shownKeys(page)).join(""));
    await page.clock.runFor(200);
  }
  await page.clock.runFor(31_000);
  const table = page.locator(".scroll");
  await expect(table).toBeVisible();
  expect(await table.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
});

test("a run ends with your keys next to the shortest ones, most wasted first", async ({ page }) => {
  await page.clock.install();
  await page.goto("/run/");
  await page.getByRole("button", { name: "lazyvim", exact: true }).click();
  const prompts: string[] = [];
  // More extra keys than any lesson's own answer wastes.
  for (const extra of ["", "<Esc>".repeat(6)]) {
    await expect(page.locator(".prompt")).not.toBeEmpty();
    prompts.push((await page.locator(".prompt").textContent())!);
    const keys = await shownKeys(page);
    await press(page, extra + keys.join(""));
    // It is there for a moment only, too short for `expect` to see it for sure.
    await page.waitForFunction(() => document.querySelector(".message")!.textContent.includes("Solved"));
    await page.clock.runFor(200);
    await expect(page.locator(".message")).toHaveText("");
  }
  await page.clock.runFor(31_000);
  const rows = page.locator(".solutions li");
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText(prompts[1]!);
  await expect(rows.first()).toContainText("shortest");
  await expect(rows.nth(1)).toContainText(prompts[0]!);
});
