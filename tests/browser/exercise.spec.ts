import { press } from "../../generators/exercises/press-keys.ts";
import { answer, expect, openLesson, shownKeys, test } from "./app.ts";

test("Enter starts the exercises without typing into the first one", async ({ page }) => {
  await openLesson(page, "change-words");
  await expect(page.locator(".count")).toContainText(/^0 \//);
});

test("solving at par is clean and brings the next exercise", async ({ page }) => {
  await openLesson(page, "change-words");
  await press(page, await answer(page));
  await expect(page.locator(".message")).toHaveText("Clean");
  await expect(page.locator(".status")).toContainText(/^2\//);
  await expect(page.locator(".count")).toContainText(/^0 \//);
});

test("extra keys still solve the exercise and say how far over par", async ({ page }) => {
  await openLesson(page, "change-words");
  const keys = await answer(page);
  await press(page, "lh" + keys);
  await expect(page.locator(".message")).toHaveText("Solved, 2 over par");
});

test("a mistake can be undone with u", async ({ page }) => {
  await openLesson(page, "change-words");
  const keys = await answer(page);
  await press(page, "xu" + keys);
  await expect(page.locator(".message")).toHaveText("Solved, 2 over par");
});

test("showing the keys or starting over means the exercise is not clean", async ({ page }) => {
  await openLesson(page, "change-words");
  let keys = await answer(page);
  await page.keyboard.press("Control+/");
  await expect(page.locator(".slots .hint").first()).toHaveText("c");
  await press(page, keys);
  await expect(page.locator(".message")).toHaveText("Solved with the keys shown");
  await expect(page.locator(".status")).toContainText(/^2\//);
  keys = await answer(page);
  await press(page, "x");
  await page.keyboard.press("Control+Enter");
  await expect(page.locator(".count")).toContainText(/^0 \//);
  await expect(page.locator(".slots .hint")).toHaveCount(0);
  await press(page, keys);
  await expect(page.locator(".message")).toHaveText("Solved on another try");
});

test("the reset icon starts the exercise again, also right after it is solved", async ({ page }) => {
  await openLesson(page, "lazyvim-files");
  const reset = page.getByRole("button", { name: "reset this exercise" });
  const keys = await shownKeys(page);
  await page.keyboard.press(keys[0] === " " ? "Space" : keys[0]!);
  await expect(page.locator(".count")).toContainText(/^1 \//);
  await reset.click();
  await expect(page.locator(".count")).toContainText(/^0 \//);
  await press(page, keys.join(""));
  await expect(page.locator(".message")).toContainText("Solved");
  await reset.click();
  await expect(page.locator(".message")).toHaveText("");
  await expect(page.locator(".count")).toContainText(/^0 \//);
  // Longer than a solved exercise stays, so the old one can no longer bring the next.
  await page.waitForTimeout(2300);
  await expect(page.locator(".status")).toContainText(/^1\//);
  await press(page, keys.join(""));
  await expect(page.locator(".status")).toContainText(/^2\//);
});

test("the current Vim mode is always shown", async ({ page }) => {
  await openLesson(page, "change-words");
  const mode = page.locator(".mode");
  await expect(mode).toHaveText("normal");
  await press(page, "i");
  await expect(mode).toHaveText("insert");
  await press(page, "<Esc>V");
  await expect(mode).toHaveText("visual line");
});

test("arrow keys and the mouse do not move the cursor or count as keys", async ({ page }) => {
  await openLesson(page, "change-words");
  const before = await page.locator(".cm-fat-cursor").boundingBox();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator(".message")).toContainText("Arrow keys are off");
  await page.locator(".cm-line").first().click();
  await expect(page.locator(".message")).toContainText("mouse is off");
  await expect(page.locator(".count")).toContainText(/^0 \//);
  expect(await page.locator(".cm-fat-cursor").boundingBox()).toEqual(before);
});

test("after leaving the editor any key brings it back without counting", async ({ page }) => {
  await openLesson(page, "change-words");
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await expect(page.locator(".resume")).toBeVisible();
  await page.keyboard.press("j");
  await expect(page.locator(".resume")).toBeHidden();
  await expect(page.locator(".count")).toContainText(/^0 \//);
});

test("the result appears within 50 ms of the last key", async ({ page }) => {
  await openLesson(page, "change-words");
  const keys = await answer(page);
  await page.evaluate(() => {
    const seen = window as unknown as { last: number; took: number };
    document.addEventListener("keydown", () => (seen.last = performance.now()), true);
    new MutationObserver(() => {
      if (document.querySelector(".message")!.textContent)
        requestAnimationFrame(() => (seen.took ??= performance.now() - seen.last));
    }).observe(document.querySelector(".message")!, { childList: true });
  });
  await press(page, keys);
  await expect(page.locator(".message")).toHaveText("Clean");
  await page.waitForFunction(() => "took" in window);
  const took = await page.evaluate(() => (window as unknown as { took: number }).took);
  console.log(`result shown after ${took.toFixed(1)} ms`);
  expect(took).toBeLessThan(50);
});

test("selected code keeps its own colour", async ({ page }) => {
  await openLesson(page, "visual-lines");
  await press(page, "V");
  const selected = await page
    .locator(".cm-activeLine")
    .evaluate((line) => getComputedStyle(line, "::selection").color === getComputedStyle(line).color);
  expect(selected).toBe(true);
});

test("the search prompt shows only the search", async ({ page }) => {
  await openLesson(page, "search");
  await press(page, "/");
  await expect(page.locator(".cm-vim-panel input")).toBeVisible();
  await expect(page.getByText("JavaScript regexp")).toBeHidden();
});

test("a letter key also resumes the exercise from a focused button", async ({ page }) => {
  await openLesson(page, "change-words");
  await page.getByRole("button", { name: "start over" }).focus();
  await expect(page.locator(".resume")).toBeVisible();
  await page.keyboard.press("j");
  await expect(page.locator(".resume")).toBeHidden();
  await expect(page.locator(".count")).toContainText(/^0 \//);
});

test("a marked block of lines has no gap at blank lines", async ({ page }) => {
  await page.goto("/tests/harness/index.html");
  await page.waitForFunction(() => "load" in window);
  await page.evaluate(() =>
    (window as any).load({
      doc: "a\n\nb\nc",
      cursor: 0,
      keys: "Vjj",
      par: 3,
      goal: { kind: "select", mode: "line", from: 0, to: 3 },
    }),
  );
  await expect(page.locator(".mark-line")).toHaveCount(3);
});

test("a marked selection also marks the blank line inside it", async ({ page }) => {
  await page.goto("/tests/harness/index.html");
  await page.waitForFunction(() => "load" in window);
  await page.evaluate(() =>
    (window as any).load({
      doc: "ab\n\ncd",
      cursor: 0,
      keys: "vjj",
      par: 3,
      goal: { kind: "select", mode: "visual", from: 0, to: 4 },
    }),
  );
  await expect(page.locator(".cm-line").nth(1).locator(".mark-empty")).toHaveCount(1);
});

test("the page stays dim when the mouse shakes a little while you type, and comes back when it moves", async ({
  page,
}) => {
  await openLesson(page, "hjkl");
  const body = page.locator("body");
  await page.mouse.move(600, 400);
  await page.keyboard.press("l");
  await expect(body).toHaveClass("typing");
  await page.mouse.move(601, 400);
  await expect(body).toHaveClass("typing");
  await page.mouse.move(700, 500);
  await expect(body).not.toHaveClass("typing");
});

test("the + register works without touching the real clipboard", async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).touched = 0;
    for (const name of ["readText", "writeText"])
      Object.defineProperty(navigator.clipboard, name, {
        value: async () => {
          (window as any).touched++;
          return "";
        },
      });
  });
  await openLesson(page, "clipboard");
  for (let i = 1; i <= 10; i++) {
    await press(page, (await shownKeys(page)).join(""));
    await expect(page.locator(".message")).toHaveText("Solved with the keys shown");
    if (i < 10) await expect(page.locator(".status")).toContainText(`${i + 1}/10`);
  }
  await expect(page.locator(".solutions li")).toHaveCount(10);
  expect(await page.evaluate(() => (window as any).touched)).toBe(0);
});

test("a file command says what a wrong one is for, and ZZ counts as :wq", async ({ page }) => {
  await expect(async () => {
    await page.goto("/");
    await openLesson(page, "save-quit");
    expect(await page.locator(".prompt").textContent()).toBe("Save the file and close it");
  }).toPass();
  await press(page, ":w<CR>");
  await expect(page.locator(".message")).toHaveText("That key is for: Save");
  await press(page, "ZZ");
  await expect(page.locator(".message")).toContainText("Save and quit");
});

test("scrolling with zz solves an exercise on its own", async ({ page }) => {
  await openLesson(page, "scroll-line");
  const keys = await shownKeys(page);
  await press(page, "l");
  await expect(page.locator(".message")).toHaveText("");
  await press(page, keys.join(""));
  await expect(page.locator(".message")).toHaveText("Solved, 1 over par");
});

test("every place a replace has to change is marked", async ({ page }) => {
  await openLesson(page, "replace-file");
  const word = (await page.locator(".prompt").textContent())!.match(/every "(\w+)"/)![1]!;
  const marked = await page.locator(".mark-cut").allTextContents();
  expect(marked.length).toBeGreaterThan(2);
  expect(new Set(marked)).toEqual(new Set([word]));
});
