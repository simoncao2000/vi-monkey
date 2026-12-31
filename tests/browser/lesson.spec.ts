import { press } from "../../generators/exercises/press-keys.ts";
import { answer, exerciseOn, expect, openLesson, passed, seed, test } from "./app.ts";

test("passing a lesson is saved and leads to the next one, in another theme if asked", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("vimonkey.settings", localStorage.getItem("vimonkey.settings") ?? '{"random":"light"}'),
  );
  await openLesson(page, "change-words");
  for (let i = 1; i <= 10; i++) {
    await expect(page.locator(".status")).toContainText(`${i}/10`);
    await press(page, await answer(page));
  }
  await expect(page.locator(".summary > h2")).toHaveText("Change words: passed");
  await expect(page.locator(".summary")).toContainText("comes back for review tomorrow");
  await expect(page.locator("h1")).toHaveText("Change words");
  await expect(page.getByRole("link", { name: /^passed Change words/ })).toBeVisible();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await expect(page.locator("a.button")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("h1")).toHaveText("Whole lines");
  // The random theme stays after the page loads again, until something else is picked.
  const shown = () => page.evaluate(() => document.documentElement.style.cssText);
  const drawn = await shown();
  await page.goto("/");
  await page.reload();
  await expect(page.getByRole("link", { name: /^passed Change words/ })).toBeVisible();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  expect(await shown()).toBe(drawn);
});

test("a lesson shows its time, and a faster round is the new best", async ({ page }) => {
  await seed(page, { "lazyvim-files": { ...passed("2099-01-01"), fastestMs: 900_000 } });
  const figures = page.locator(".figures");
  const best = async () =>
    (await page.evaluate(() => JSON.parse(localStorage.getItem("vimmonkey.v1")!))).lessons["lazyvim-files"].fastestMs;
  await openLesson(page, "lazyvim-files");
  for (let i = 1; i <= 4; i++) {
    await expect(page.locator(".status")).toContainText(`${i}/4`);
    // The time to read an exercise counts too.
    if (i === 1) await page.waitForTimeout(1000);
    await press(page, (await exerciseOn(page)).keys);
  }
  await expect(figures).toContainText(/^new best time\d+\.\dsbest before900\.0s$/);
  expect(await best()).toBeGreaterThanOrEqual(1000);
  expect(await best()).toBeLessThan(900_000);
  // Its review keeps the date it had.
  await expect(page.locator(".summary")).not.toContainText("tomorrow");
});

test("the header comes back when a lesson ends, without touching the mouse", async ({ page }) => {
  await openLesson(page, "change-words");
  await press(page, "x");
  await expect(page.locator(".brand")).toHaveCSS("opacity", "0.25");
  await page.evaluate(() => document.querySelector(".exercise")!.remove());
  await expect(page.locator(".brand")).toHaveCSS("opacity", "1");
});

test("the exercise waits below the lesson's text and leaves the keys to the page", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 500 });
  await page.goto("/lesson/words/");
  const door = page.locator(".door");
  await expect(door).toBeVisible();
  const top = async (selector: string) => (await page.locator(selector).boundingBox())!.y;
  expect(await top(".prompt")).toBeGreaterThan(await top(".intro .note"));
  await page.keyboard.press("w");
  await page.keyboard.press("Control+Enter");
  await expect(door).toBeVisible();
  // Chrome adds the rest of a scroll that still runs to the jump that Enter makes.
  const scrolled = page.evaluate(() => new Promise((done) => addEventListener("scrollend", done, { once: true })));
  await page.keyboard.press("Space");
  await scrolled;
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
  await page.keyboard.press("Enter");
  await expect(door).toBeHidden();
  await expect(page.locator(".exercise .cm-content")).toBeFocused();
  await expect(page.locator(".prompt")).toBeInViewport();
  // Away from the exercise and out of its sight, they are for the page again.
  await page.evaluate(() => {
    (document.activeElement as HTMLElement).blur();
    window.scrollTo(0, 0);
  });
  await page.keyboard.press("w");
  await expect(page.locator(".exercise .cm-content")).not.toBeFocused();
});

test("each course has its own chapters and progress", async ({ page }) => {
  await seed(page, { "lazyvim-files": passed("2099-01-01") });
  await page.goto("/");
  const list = page.getByRole("navigation", { name: "Chapters" });
  await expect(page.locator("h1")).toHaveText("Learn Vim by pressing the keys");
  await expect(list.locator("li")).toHaveCount(89);
  await expect(list.locator("h2").nth(1)).toHaveText("2. Into insert mode");
  await page.getByRole("navigation", { name: "Courses" }).getByRole("link", { name: "lazyvim" }).click();
  await expect(page.locator("h1")).toHaveText("Learn LazyVim's keymaps");
  await expect(list.locator("li")).toHaveCount(62); // 46 lessons, 15 exams and the lab
  await expect(list.getByRole("link", { name: /^passed / })).toHaveCount(1);
});
