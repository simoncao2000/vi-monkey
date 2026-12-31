import { expect, test, type Page } from "@playwright/test";
import { press } from "../../generators/exercises/press-keys.ts";
import { tokens } from "../../src/keys.ts";
import { tasks } from "../../src/lab/lazyvim/tasks.ts";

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
  await expect(status(page)).toContainText("1/16");
  await press(page, "<C-b>2");
  await expect(page.locator(".message")).toHaveText(
    "Done: Customers cannot check out. Look for the error in the server's window",
  );
  await press(page, "<C-b>[kkVy");
  await expect(status(page)).toContainText("3/16");
  await expect(stage(page)).toContainText("ReferenceError: prise is not defined");

  await open(page, "tmux");
  await expect(status(page)).toContainText("3/16");
});

test("a task that is done from the start waits until you do it yourself", async ({ page }) => {
  await openAt(page, "tmux", 5);
  await expect(page.locator(".prompt")).toHaveText("Bring the log back");
  await press(page, "<C-b>|<C-b>z");
  await expect(status(page)).toContainText("6/16");
  await press(page, "<C-b>z");
  await expect(status(page)).toContainText("7/16");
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
  await openAt(page, "tmux", 15);
  await press(page, "<C-b>d");
  await expect(stage(page)).toContainText("[detached (from session shop)]");
  await press(page, "tmux attach -t shop<CR>");
  await expect(page.locator(".prompt")).toContainText("You did every task");
  await page.keyboard.press("Control+Enter");
  await expect(status(page)).toContainText("1/16");
});

test("the start page and the chapters lead to the lab", async ({ page }) => {
  await page.goto("/lazyvim/");
  await page.getByRole("link", { name: "try it in your browser" }).click();
  await expect(page).toHaveURL("/lazyvim/lab/");
  await expect(page.locator(".chapters [aria-current]")).toHaveText("Real-world practice");
  await page.goto("/");
  await expect(page.getByRole("link", { name: "try it in your browser" })).toHaveCount(0);
});

test("doing what the hints say finishes every task in LazyVim", async ({ page }) => {
  await open(page, "lazyvim");
  /** Keys, or a text that has to be on the screen before the next keys. */
  const steps: (string | { see: string | RegExp })[][] = [
    ["]e"],
    ["ciwprice<Esc><C-s>"],
    [" st", { see: "Todo Comments" }, "FIX", { see: " 1/" }, "<CR>"],
    [" /", { see: "Grep" }, "0.25", { see: "1/1" }, "<CR>"],
    [{ see: "return tax(sum, 0.25)" }, "f5r7<C-s>"],
    [" |", { see: /function tax.*function tax/ }, "H"],
    [" wd"],
    ["  ", { see: "─ Files ─" }, "page", { see: "2/" }, "<CR>"],
    [" e", { see: "Explorer" }, "a", { see: "Add a new file" }, "footer.tsx", { see: "footer.tsx" }, "<CR>"],
    [{ see: /views.*footer\.tsx/ }, "<CR>", { see: /footer\.tsx.*footer\.tsx/ }, "iexport const Footer = 1;<Esc><C-s>"],
    ["  ", { see: "─ Files ─" }, "main", { see: "1/" }, "<CR>", { see: /NORMAL.{1,9}src\/main\.ts/ }, "Ggcc"],
    ["u"],
    [" bo"],
    [" sk"],
  ];
  expect(steps).toHaveLength(tasks.length);
  /** LazyVim goes on for a moment after a change on the screen. Nobody presses the next key sooner than this. */
  const react = () => page.waitForTimeout(200);
  /** With no time at all between them, LazyVim sometimes takes `gcc` for `gc` and `c`. Nobody types that fast. */
  const type = async (keys: string) => {
    for (const key of tokens(keys)) {
      await press(page, key);
      await page.waitForTimeout(50);
    }
  };
  for (const [i, parts] of steps.entries()) {
    await test.step(tasks[i]!.prompt, async () => {
      for (const part of parts)
        if (typeof part === "string") await type(part);
        else {
          await expect(stage(page)).toContainText(part.see);
          await react();
        }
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
