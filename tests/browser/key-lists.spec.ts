import { readFileSync } from "node:fs";
import keymap from "../../src/data/lazyvim.json" with { type: "json" };
import tmux from "../../src/data/tmux.json" with { type: "json" };
import { expect, test } from "./app.ts";

test("no heading of a cheat sheet is left alone at the end of a column", async ({ page }) => {
  for (const path of ["/vim-keys/", "/lazyvim-keys/", "/tmux-keys/"])
    for (const width of [820, 1000, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await expect(page.locator(".reference h2").first()).toBeVisible();
      const alone = await page.locator(".reference section").evaluateAll((all) =>
        all
          .filter((s) => {
            const title = s.querySelector("h2")!.getClientRects()[0]!;
            // Safari also counts an empty piece of the key in the column before.
            const key = [...s.querySelector("dt")!.getClientRects()].at(-1)!;
            return title.left !== key.left || key.top < title.top;
          })
          .map((s) => s.querySelector("h2")!.textContent),
      );
      expect(alone, `${path} at ${width}`).toEqual([]);
    }
});

test("every LazyVim key is on the reference page once, with a link to its lesson", async ({ page }) => {
  await page.goto("/lazyvim/");
  await page.getByRole("link", { name: "See every key on one page" }).click();
  await expect(page.locator("h1")).toHaveText("Every LazyVim key");
  await expect(page.getByText("191 of its 191 commands have an exercise")).toBeVisible();
  const { keys, panels } = keymap;
  const listed = await page
    .locator(".reference section")
    .evaluateAll((all) =>
      all.map((s) => [s.querySelector("h2")!.textContent, s.querySelectorAll("dt").length] as const),
    );
  const groups = listed.slice(
    0,
    listed.findIndex(([title]) => title === "Flash jumps"),
  );
  expect(groups.reduce((sum, [, n]) => sum + n, 0)).toBe(Object.keys(keys).length);
  expect(Object.fromEntries(listed)["Inside the file tree"]).toBe(Object.keys(panels.tree).length);
  await page.getByRole("link", { name: "Lazygit (Root Dir)" }).click();
  await expect(page.locator("h1")).toHaveText("History and lazygit");
});

test("the Vim cheat sheet links each key to its lesson", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "See every key on one page" }).click();
  await expect(page).toHaveTitle("Vim cheat sheet: commands and motions to print");
  await page.getByRole("link", { name: "every a in the file" }).click();
  await expect(page.locator("h1")).toHaveText("Replace in the file");
});

test("the tmux page lists every key once and offers the settings", async ({ page }) => {
  await page.goto("/tmux-keys/");
  await expect(page.locator("h1")).toHaveText("Every tmux key");
  await expect(page.locator(".top nav [aria-current]")).toHaveText("tmux");
  const listed = await page
    .locator(".reference section")
    .evaluateAll((all) =>
      all.map((s) => [s.querySelector("h2")!.textContent, s.querySelectorAll("dt").length] as const),
    );
  const copyMode = listed.findIndex(([title]) => title === "In copy mode");
  expect(listed.slice(0, copyMode).reduce((sum, [, n]) => sum + n, 0)).toBe(Object.keys(tmux.tmux).length);
  expect(listed[copyMode]![1]).toBe(Object.keys(tmux.copy).length);
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "the settings from this course" }).click(),
  ]);
  expect(readFileSync(await file.path(), "utf8")).toContain("set -g prefix2 C-a");
});
