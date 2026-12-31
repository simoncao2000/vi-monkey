import { press } from "../../generators/exercises/press-keys.ts";
import examsJson from "../../src/data/exams.json" with { type: "json" };
import type { Exercise } from "../../src/lessons/types.ts";
import { keyLimit } from "../../src/practice/exam.ts";
import { answer, expect, openLesson, test } from "./app.ts";

const exams = examsJson as Record<string, Exercise[]>;
for (const [id, questions] of Object.entries(exams)) {
  test(`the answers pass the ${id} exam`, async ({ page }) => {
    await page.goto(`/exam/${id}/`);
    await page.getByRole("button", { name: "start exam" }).press("Enter");
    for (const [i, q] of questions.entries()) {
      await expect(page.locator(".status strong")).toHaveText(`${i + 1}/${questions.length}`);
      await expect(page.locator(".prompt")).toHaveText(q.prompt);
      await press(page, q.keys);
    }
    await expect(page.locator(".summary h1")).toHaveText(`${questions.length} of ${questions.length} right`);
    await expect(page.locator(".chapters [aria-current] .tick")).toBeAttached();
    await expect(page.locator(".solutions li")).toHaveCount(questions.length);
  });
}

test("the limit, skip and disabled shortcuts work with the keyboard alone", async ({ page }) => {
  const id = "tmux-start-here";
  await page.goto(`/exam/${id}/`);
  await page.keyboard.press("Enter");
  const count = page.locator(".count");
  await expect(count).toHaveText("0 / 4 keys");
  await expect(page.locator(".reset, .slots, button:has-text('hints'), button:has-text('start over')")).toHaveCount(0);
  await press(page, "a");
  await page.keyboard.press("Control+/");
  await page.keyboard.press("Control+Enter");
  await expect(count).toHaveText("1 / 4 keys");
  await press(page, "aaa");
  await expect(page.locator(".message")).toHaveText("Key limit reached");
  await press(page, "xx");
  await expect(page.locator(".status strong")).toHaveText("2/5");
  await expect(count).toHaveText(`0 / ${keyLimit(exams[id]![1]!.par)} keys`);
  for (let i = 2; i <= 5; i++) {
    await expect(page.locator(".status strong")).toHaveText(`${i}/5`);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "skip question" })).toBeFocused();
    await page.keyboard.press("Enter");
  }
  await expect(page.locator(".summary h1")).toHaveText("0 of 5 right");
  await expect(page.locator(".summary")).toContainText("You need 4 right");
  await expect(page.locator(".solutions li a")).toHaveCount(5);
  await expect(page.locator(".solutions li").first()).toContainText("4 keys");
  await expect(page.locator(".chapters [aria-current] .tick")).toHaveCount(0);
  await page.locator(".solutions li a").first().click();
  await expect(page).toHaveURL("/lesson/tmux-leave/");
});

test("a last-lesson summary leads to the exam, passing keeps the tick and leads to the next chapter", async ({
  page,
}) => {
  await openLesson(page, "tmux-leave");
  for (let i = 1; i <= 5; i++) {
    await expect(page.locator(".status")).toContainText(`${i}/5`);
    await press(page, await answer(page));
  }
  await expect(page.locator(".summary > h2")).toHaveText("Leave and come back: passed");
  const before = await page.evaluate(() => localStorage.getItem("vimmonkey.v1"));
  await page.locator(".summary").getByRole("link", { name: "next: chapter exam" }).click();
  await expect(page).toHaveURL("/exam/tmux-start-here/");
  await page.getByRole("button", { name: "start exam" }).click();
  for (const [i, q] of exams["tmux-start-here"]!.entries()) {
    await expect(page.locator(".status strong")).toHaveText(`${i + 1}/5`);
    await press(page, q.keys);
  }
  await expect(page.locator(".summary h1")).toHaveText("5 of 5 right");
  await expect(page.locator(".chapters [aria-current] .tick")).toBeAttached();
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem("vimmonkey.v1")!));
  expect({ ...after, exams: undefined }).toEqual({ ...JSON.parse(before!), exams: undefined });
  expect(after.exams).toEqual({ "tmux-start-here": 5 });
  await page.reload();
  await expect(page.locator(".chapters [aria-current] .tick")).toBeAttached();
  await page.getByRole("link", { name: "next: split the window" }).click();
  await expect(page).toHaveURL("/lesson/tmux-split/");
});

test("another way of solving passes on the last allowed key in Vim, live tmux and live LazyVim", async ({ page }) => {
  // Vim editor: par 8 -> limit 12; two moves right and back before typing reaches the goal on key 12.
  await page.goto("/exam/vim-first-steps/");
  await page.keyboard.press("Enter");
  await press(page, "llhhifresh <Esc>");
  await expect(page.locator(".message")).toHaveText("Right");
  await expect(page.locator(".count")).toHaveText("12 / 12 keys");

  // Live tmux: alternative prefix and split key on key 4 of 4.
  await page.goto("/exam/tmux-panes/");
  await page.keyboard.press("Enter");
  await press(page, "aa<C-a>%");
  await expect(page.locator(".message")).toContainText("Right");
  await expect(page.locator(".count")).toHaveText("4 / 4 keys");

  // Live LazyVim: warm up Neovim, then solve Q1 ("  ", par 2 -> limit 4) on key 4 of 4.
  await page.goto("/lesson/lazyvim-files/");
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const path = "/src/practice/live.ts";
          return ((await import(path)) as typeof import("../../src/practice/live.ts")).runsNow(" e");
        }),
      { timeout: 15_000 },
    )
    .toBe(true);
  await page.goto("/exam/lazyvim-find-things/");
  await page.keyboard.press("Enter");
  await press(page, "ll  ");
  await expect(page.locator(".message")).toContainText("Right");
  await expect(page.locator(".count")).toHaveText("4 / 4 keys");
});
