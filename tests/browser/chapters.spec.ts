import { expect, openLesson, passed, seed, test } from "./app.ts";

test("each course has a start page, which goes on where you left", async ({ page }) => {
  await seed(page, { modes: passed("2099-01-01"), "lazyvim-files": passed("2099-01-01") });
  for (const [address, heading, next, count] of [
    ["/", "Learn Vim by pressing the keys", "continue: left, down, up, right", "You have passed 1 of 69 lessons."],
    ["/lazyvim/", "Learn LazyVim's keymaps", "continue: search the project", "You have passed 1 of 46 lessons."],
    [
      "/tmux/",
      "Learn tmux's key bindings",
      "start: leave and come back",
      "Vi-monkey, the Vim monkey, is free, with no account.",
    ],
  ] as const) {
    await page.goto(address);
    await expect(page.locator("h1")).toHaveText(heading);
    await expect(page.locator("main")).toContainText(count);
    await expect(page.getByRole("link", { name: next })).toBeFocused();
  }
});

test("back and next walk through the chapters, and the list marks and shows the open lesson", async ({ page }) => {
  await page.goto("/lesson/play-macro/");
  const current = page.locator(".chapters [aria-current]");
  await expect(current).toContainText("Play a macro");
  await expect(current).toBeInViewport({ ratio: 1 });
  await page.getByRole("link", { name: "next: record a macro" }).click();
  await expect(current).toContainText("Record a macro");
  await page.getByRole("link", { name: "next: " }).click();
  await expect(current).toHaveText("Exam");
  await page.getByRole("link", { name: "next: tags" }).click();
  await expect(current).toContainText("Tags");
  await expect(current).toBeInViewport({ ratio: 1 });
  await page.getByRole("link", { name: "back: record a macro" }).click();
  await expect(page.locator("h1")).toHaveText("Record a macro");
});

test("the open lesson's own row leads out of its exercises", async ({ page }) => {
  await openLesson(page, "change-words");
  await page.locator(".chapters [aria-current]").click();
  await expect(page.locator("h1")).toHaveText("Change words");
  await expect(page.getByRole("button", { name: "start the exercises" })).toBeVisible();
  await expect(page.locator("main")).toBeFocused();
});

test("the chapters list closes, and stays closed", async ({ page }) => {
  await page.goto("/lesson/change-words/");
  const toggle = page.getByRole("button", { name: "chapters" });
  const list = page.locator(".chapters");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  const width = async () => (await page.locator(".exercise").boundingBox())!.width;
  const before = await width();
  await toggle.click();
  await expect(list).toBeHidden();
  expect(await width()).toBeGreaterThan(before);
  // The lesson is in the middle then, and its text, its exercise and the footer have the same edges.
  await page.setViewportSize({ width: 1700, height: 900 });
  const edges = (part: string) =>
    page.locator(part).evaluate((e) => [e.getBoundingClientRect().left, innerWidth - e.getBoundingClientRect().right]);
  for (const part of [".intro", ".practice", ".foot"]) await expect.poll(() => edges(part)).toEqual([338, 338]);
  await page.getByRole("link", { name: /^next:/ }).click();
  await expect(page.locator("h1")).toHaveText("Whole lines");
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(list).toBeHidden();
  await toggle.click();
  await expect(page.locator(".chapters [aria-current]")).toBeFocused();
  // The start pages do the same, but in a small window the list is what they are for, so there it always shows.
  await toggle.click();
  for (const start of ["/", "/lazyvim/", "/tmux/"]) {
    await page.setViewportSize({ width: 1700, height: 900 });
    await page.goto(start);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(list).toBeHidden();
    await page.setViewportSize({ width: 390, height: 800 });
    await page.reload();
    await expect(list).toBeVisible();
    await expect(toggle).toBeHidden();
  }
});

test("only the open lesson's chapter stands out, until the list is used", async ({ page }) => {
  await page.goto("/lesson/words/");
  const chapters = page.locator(".chapters section");
  const own = chapters.filter({ has: page.locator("[aria-current]") });
  const other = chapters.last();
  await expect(own).toHaveCSS("opacity", "1");
  await expect(other).toHaveCSS("opacity", "0.45");
  await page.locator(".chapters").hover();
  await expect(other).toHaveCSS("opacity", "1");
  await page.mouse.move(1200, 400);
  await expect(other).toHaveCSS("opacity", "0.45");
  await page.locator(".chapters input").focus();
  await expect(other).toHaveCSS("opacity", "1");
});

test("the chapters stay as they are when you click another lesson", async ({ page }) => {
  await page.goto("/lesson/words/");
  const list = await page.locator(".chapters").elementHandle();
  await page.locator(".chapters a", { hasText: "Fix one letter" }).hover();
  const other = page.locator(".chapters section").first();
  await expect(other).toHaveCSS("opacity", "1");
  await page.locator(".chapters a", { hasText: "Fix one letter" }).click();
  await expect(page.locator("h1")).toHaveText("Fix one letter");
  await expect(page.locator(".chapters [aria-current]")).toContainText("Fix one letter");
  expect(await list.evaluate((old) => old.isConnected)).toBe(true);
  expect(await other.evaluate((chapter) => getComputedStyle(chapter).opacity)).toBe("1");
});

test("the link to every key stays at the bottom of the chapters", async ({ page }) => {
  await page.goto("/lesson/words/");
  const link = page.locator(".chapters").getByRole("link", { name: "See every key on one page" });
  await expect(link).toBeInViewport();
  await page.locator(".chapters").evaluate((list) => list.scrollTo(0, list.scrollHeight));
  await expect(link).toBeInViewport();
  // The last lesson ends above it.
  const last = (await page.locator(".chapters li").last().boundingBox())!;
  expect(last.y + last.height).toBeLessThan((await link.boundingBox())!.y);
});

test("the chapters list finds a lesson by its key or its name, also during an exercise", async ({ page }) => {
  await openLesson(page, "words");
  const search = page.getByRole("searchbox", { name: "find a key or a lesson" });
  const rows = page.locator(".chapters li:visible");
  await search.click();
  // Typed key by key: the exercise must not take them.
  await page.keyboard.type("ctrl+v");
  await expect(search).toHaveValue("ctrl+v");
  await expect(rows).toHaveCount(2);
  await search.fill("QUOTES");
  await expect(rows.first()).toContainText("Delete inside quotes");
  await search.fill("no such key");
  await expect(rows).toHaveCount(0);
  await expect(page.locator(".chapters")).toContainText("No lesson has that key or name.");
  await search.fill("");
  await expect(rows).toHaveCount(89);
  await search.fill("e");
  await expect(rows.filter({ hasText: "Exam" })).toHaveCount(0);
  await search.fill("exam");
  await expect(rows).toHaveCount(20);
  await search.fill("whole lines");
  await rows.first().click();
  await expect(page.locator("h1")).toHaveText("Whole lines");
});

test("on a narrow window the list opens above the lesson, and closes when you pick one", async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto("/lesson/change-words/");
  const list = page.locator(".chapters");
  await expect(page.locator(".door")).toBeVisible();
  await expect(list).toBeHidden();
  await page.getByRole("button", { name: "chapters" }).click();
  await expect(list).toBeVisible();
  await page.locator(".chapters a", { hasText: "Whole lines" }).click();
  await expect(page.locator("h1")).toHaveText("Whole lines");
  await expect(list).toBeHidden();
});

test("the chapters stand still beside a lesson, down to its footer", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/lesson/words/");
  const box = async (part: string) => (await page.locator(part).boundingBox())!;
  const before = await box(".side");
  expect(before.y + before.height).toBe(900);
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await expect(page.locator(".foot")).toBeInViewport({ ratio: 0.95 });
  expect((await box(".side")).y).toBeCloseTo(before.y, 0);
  expect((await box(".foot")).x).toBe((await box(".lesson")).x);
});
