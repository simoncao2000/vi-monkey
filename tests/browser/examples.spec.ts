import { press } from "../../generators/exercises/press-keys.ts";
import { answer, expect, openLesson, test } from "./app.ts";

test("an example plays its keys by itself, one at a time, until the exercises start", async ({ page }) => {
  await page.goto("/lesson/till-char/");
  await page.getByRole("button", { name: "show example: t", exact: true }).click();
  const slots = page.locator(".example:visible .slots li");
  await expect(slots).toHaveCount(2);
  const before = await page.locator(".example:visible .cm-fat-cursor").boundingBox();
  await expect(slots.first()).toHaveText("t");
  await expect(slots.nth(1)).toHaveClass("hit");
  await expect.poll(() => page.locator(".example:visible .cm-fat-cursor").boundingBox()).not.toEqual(before);
  // It plays again from the start.
  await expect(slots.nth(1)).toHaveClass("open");
  await page.getByRole("button", { name: "show example: T", exact: true }).click();
  await expect(page.locator(".example:visible")).toHaveCount(1);
  await expect(page.getByRole("button", { name: /^hide example/ })).toHaveCount(1);
  await page.getByRole("button", { name: "start the exercises" }).click();
  await expect(page.locator(".example:visible")).toHaveCount(0);
  await page.waitForTimeout(1200);
  await expect(page.locator(".count")).toContainText(/^0 \//);
});

test("an example goes one key at a time, or at a lower speed", async ({ page }) => {
  await page.goto("/lesson/till-char/");
  await page.getByRole("button", { name: "show example: t", exact: true }).click();
  const hit = page.locator(".example:visible .slots .hit");
  const button = (name: string) => page.locator(".example:visible").getByRole("button", { name, exact: true });
  const opened = () =>
    expect
      .poll(() => page.locator(".example").evaluateAll((all) => all.flatMap((e) => e.getAnimations()).length))
      .toBe(0);
  await opened();
  await button("next key").click();
  await expect(hit).toHaveCount(1);
  await page.waitForTimeout(1200);
  await expect(hit).toHaveCount(1);
  const cursor = page.locator(".example:visible .cm-fat-cursor");
  const before = await cursor.boundingBox();
  await button("next key").click();
  await expect(hit).toHaveCount(2);
  await expect.poll(() => cursor.boundingBox()).not.toEqual(before);
  await button("prev key").click();
  await expect(hit).toHaveCount(1);
  await expect.poll(() => cursor.boundingBox()).toEqual(before);
  await button("next key").click();
  await expect(hit).toHaveCount(2);
  // After the last key it starts again.
  await button("next key").click();
  await expect(hit).toHaveCount(0);
  await button("playback speed 0.5x").click();
  await button("play").click();
  await expect(hit).toHaveCount(1);
  await page.waitForTimeout(1200);
  await expect(hit).toHaveCount(1);
  await expect(hit).toHaveCount(2);
  await button("pause").click();
  await page.waitForTimeout(2600);
  await expect(hit).toHaveCount(2);
  // The next example keeps the speed.
  await page.getByRole("button", { name: "show example: T", exact: true }).click();
  await opened();
  await button("playback speed 0.25x").click();
  await expect(button("playback speed 1x")).toBeVisible();
});

test("an example opens and closes over a moment, also when you change your mind", async ({ page }) => {
  await page.goto("/lesson/till-char/");
  const button = page.getByRole("button", { name: / example: t$/ });
  const box = page.locator(".example").first();
  /** The height of the box on every frame until it rests. */
  const heights = () =>
    box.evaluate(async (e: HTMLElement) => {
      const seen = [e.offsetHeight];
      while (e.getAnimations().length > 0) {
        await new Promise(requestAnimationFrame);
        seen.push(e.offsetHeight);
      }
      return seen;
    });
  const click = () => button.evaluate((e) => (e as HTMLElement).click());
  await expect(page.locator(".door")).toBeVisible();
  await click();
  const opening = await heights();
  const full = opening.at(-1)!;
  expect(full).toBeGreaterThan(200);
  expect(opening.some((h) => h > 0 && h < full)).toBe(true);
  expect(opening).toEqual(opening.toSorted((a, b) => a - b));
  await click();
  const closing = await heights();
  expect(closing.some((h) => h > 0 && h < full)).toBe(true);
  await expect(box).toBeHidden();
  // Opened again before it is closed, it stays open.
  await click();
  await click();
  await click();
  await heights();
  await expect(button).toHaveText("hide example");
  await expect(box.locator(".slots .hit").first()).toBeVisible();
  expect(await box.evaluate((e: HTMLElement) => e.offsetHeight)).toBe(full);
});

test("an example during the exercises starts the exercise again when you come back to it", async ({ page }) => {
  await openLesson(page, "change-words");
  const keys = await answer(page);
  await press(page, keys[0]!);
  await expect(page.locator(".count")).toContainText(/^1 \//);
  await page
    .getByRole("button", { name: /^show example/ })
    .first()
    .click();
  await expect(page.locator(".example:visible .slots .hit").first()).toBeVisible();
  await page.locator(".exercise .stage").click();
  await expect(page.locator(".example:visible")).toHaveCount(0);
  await expect(page.locator(".count")).toContainText(/^0 \//);
  // Also one that you closed yourself, because its text is still in the registers.
  await press(page, keys[0]!);
  const button = page.getByRole("button", { name: / example/ }).first();
  await button.click();
  await expect(page.locator(".example:visible .slots .hit").first()).toBeVisible();
  await button.click();
  await expect(page.locator(".example:visible")).toHaveCount(0);
  await page.locator(".exercise .stage").click();
  await expect(page.locator(".count")).toContainText(/^0 \//);
  await press(page, keys);
  await expect(page.locator(".message")).toHaveText("Clean");
});

test("an example with a search leaves the focus alone", async ({ page }) => {
  await page.goto("/lesson/search/");
  const button = page.getByRole("button", { name: "show example: /", exact: true });
  await button.click();
  await expect(page.locator(".example:visible .cm-vim-panel input")).toHaveValue(/^\w{2,}/);
  await expect(page.getByRole("button", { name: "hide example: /", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator(".example:visible")).toHaveCount(0);
  await expect(button).toBeFocused();
});

test("a LazyVim example shows the screen after each of its keys", async ({ page }) => {
  await page.goto("/lesson/lazyvim-files/");
  await page.getByRole("button", { name: "show example: space e", exact: true }).click();
  const screen = page.locator(".example:visible .screen");
  await expect(screen).toContainText("export function checkout");
  await expect(screen).not.toContainText("Explorer");
  await expect(screen).toContainText("+buffer");
  await expect(screen).toContainText("package.json");
  await expect(page.locator(".example:visible .slots li")).toHaveText(["space", "e"]);
  await expect(screen).not.toContainText("Explorer");
});
