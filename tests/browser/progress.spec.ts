import { press } from "../../generators/exercises/press-keys.ts";
import { answer, expect, passed, seed, test } from "./app.ts";

test("review serves due lessons, then schedules them later", async ({ page }) => {
  await seed(page, { "change-words": passed("2020-01-01"), "whole-lines": passed("2099-01-01") });
  await page.goto("/");
  await page.getByRole("link", { name: "review", exact: true }).click();
  for (let i = 1; i <= 4; i++) {
    await expect(page.locator(".status")).toContainText(`${i}/4`);
    await press(page, await answer(page));
  }
  await expect(page.locator("h1")).toHaveText("4 of 4 clean");
  await page.goto("/review/");
  await expect(page.locator("h1")).toHaveText("Nothing to review today");
});

test("unreadable saved data does not break the app", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("vimmonkey.v1", "{broken"));
  await page.goto("/");
  await expect(page.locator("h1")).toHaveText("Learn Vim by pressing the keys");
  expect(await page.evaluate(() => localStorage.getItem("vimmonkey.v1.backup"))).toBe("{broken");
});

test("stats fit a phone without sideways scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page, { modes: { attempts: 20, clean: 19, fastestMs: 45_000, passed: true, box: 1, due: "2027-01-05" } }, [
    { at: "2026-12-26T09:00:00Z", seconds: 60, group: "operators", solved: 14, clean: 9 },
  ]);
  await page.goto("/stats/");
  for (const box of await page.locator(".scroll").all())
    expect(await box.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
  await expect(page.getByText("Jan 5")).toBeInViewport();
});
