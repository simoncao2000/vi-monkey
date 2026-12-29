import { expect, test, type Page } from "@playwright/test";
import { press } from "../scripts/play.ts";
import { tasks } from "../src/lab/lazyvim/tasks.ts";

const stage = (page: Page) => page.locator(".stage");
const status = (page: Page) => page.locator(".status");
const open = async (page: Page, lab: "lazyvim" | "tmux") => {
  await page.goto(`/${lab}/lab/`);
  await expect(page.locator(".door")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.locator(".lab")).not.toHaveClass(/away/, { timeout: 15_000 });
};
/** Opens a lab in which this many tasks are done. */
const openAt = async (page: Page, lab: "lazyvim" | "tmux", done: number) => {
  await page.addInitScript(
    (data) => localStorage.setItem("vimmonkey.v1", data),
    JSON.stringify({ lessons: {}, runs: [], labs: { [lab]: done } }),
  );
  await open(page, lab);
};

test("the tmux lab counts a task once it is done, and remembers it", async ({ page }) => {
  await open(page, "tmux");
  await expect(status(page)).toContainText("1/17");
  await press(page, "<C-b>|");
  await expect(page.locator(".message")).toHaveText("Done: Open a pane on the right");
  await press(page, "ls<CR>");
  await expect(status(page)).toContainText("3/17");
  await expect(stage(page)).toContainText("README.md");

  await open(page, "tmux");
  await expect(status(page)).toContainText("3/17");
});

test("a task that is done from the start waits until you do it yourself", async ({ page }) => {
  await openAt(page, "tmux", 5);
  await expect(page.locator(".prompt")).toHaveText("Bring the other panes back");
  await press(page, "<C-b>|");
  await expect(status(page)).toContainText("6/17");
  await press(page, "<C-b>z<C-b>z");
  await expect(status(page)).toContainText("7/17");
});

test("a lab shows a hint, starts over, and lets go of the keyboard", async ({ page }) => {
  await open(page, "tmux");
  await page.keyboard.press("Control+/");
  await expect(page.locator(".message")).toContainText("ctrl+b");
  await press(page, "echo mine<CR>");
  await expect(stage(page)).toContainText("echo mine");
  await page.keyboard.press("Control+Enter");
  await expect(stage(page)).not.toContainText("echo mine");
  await page.keyboard.press("Tab");
  await expect(stage(page)).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(stage(page)).not.toBeFocused();
  await expect(page.locator(".resume")).toHaveText("Click or press any key to continue");
});

test("after the last task there is no other, and starting over begins again", async ({ page }) => {
  await openAt(page, "tmux", 16);
  await press(page, "<C-b>:new -s blog<CR>");
  await expect(stage(page)).toContainText("[blog]");
  await press(page, "<C-b>s1");
  await expect(page.locator(".prompt")).toContainText("You did every task");
  await page.keyboard.press("Control+Enter");
  await expect(status(page)).toContainText("1/17");
});

test("the start page and the chapters lead to the lab", async ({ page }) => {
  await page.goto("/lazyvim/");
  await page.getByRole("link", { name: "open the lab" }).click();
  await expect(page).toHaveURL("/lazyvim/lab/");
  await expect(page.locator(".chapters [aria-current]")).toHaveText("Try LazyVim yourself");
  await page.goto("/");
  await expect(page.getByRole("link", { name: "open the lab" })).toHaveCount(0);
});

test("doing what the hints say finishes every task in LazyVim", async ({ page }) => {
  await open(page, "lazyvim");
  /** Keys, or a text that has to be on the screen before the next keys. */
  const steps: (string | { see: string | RegExp })[][] = [
    [" e"],
    ["/tax", { see: " 3/" }, "<CR>", { see: "package.json" }, "<CR>"],
    [{ see: "export function tax" }, "H"],
    ["  ", { see: "─ Files ─" }, "header", { see: " 1/" }, "<CR>"],
    [" /", { see: "Grep" }, "TODO", { see: " 1/" }, "<CR>"],
    [" |"],
    ["<C-h>"],
    [" wd"],
    [
      "  ",
      { see: "─ Files ─" },
      "cart.ts",
      { see: " 3/" },
      "<CR>",
      { see: "RATE = " },
      "sRA",
      { see: /const RA[a-z]E/ },
    ],
    ["gcc"],
    ["<C-s>"],
    ["<C-h>", { see: "Explorer" }, "a", { see: "Add a new file" }, "notes.md", { see: "notes.md" }, "<CR>"],
    [" ,"],
    ["<Esc><Esc>", { see: "Explorer" }, "<C-l>", { see: "src/cart.ts" }, " bd"],
    [" sk"],
  ];
  expect(steps).toHaveLength(tasks.length);
  /** LazyVim goes on for a moment after a change on the screen. Nobody presses the next key sooner than this. */
  const react = () => page.waitForTimeout(200);
  for (const [i, parts] of steps.entries()) {
    await test.step(tasks[i]!.prompt, async () => {
      for (const part of parts)
        if (typeof part === "string") await press(page, part);
        else {
          await expect(stage(page)).toContainText(part.see);
          await react();
        }
      // flash.nvim picks the letter that jumps to the word, and writes it over the T.
      const letter = /const RA([a-z])E/.exec((await stage(page).textContent())!)?.[1];
      if (letter) await press(page, letter);
      await expect(page.locator(".message")).toHaveText(`Done: ${tasks[i]!.prompt}`);
      await react();
    });
  }
});

test("LazyVim says so when you close it, and starts again with fresh files", async ({ page }) => {
  await open(page, "lazyvim");
  await press(page, "ggdd");
  await expect(stage(page)).not.toContainText("./api/orders");
  await press(page, ":qa!<CR>");
  await expect(page.locator(".resume")).toHaveText("Neovim was closed. Start over to go on.");
  await page.keyboard.press("Control+Enter");
  await expect(stage(page)).toContainText("./api/orders", { timeout: 15_000 });
});
