// Real LazyVim and tmux in the drill window, through the dev server. Skipped where they are not installed.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import drills from "../src/drills.json" with { type: "json" };
import { press } from "../scripts/play.ts";

test.use({ baseURL: "http://localhost:5318" });
test.skip(spawnSync("tmux", ["-V"]).status !== 0, "tmux is not installed");
const hasLazyVim = existsSync(join(process.env.XDG_DATA_HOME ?? join(homedir(), ".local/share"), "nvim/lazy/LazyVim"));

/** Opens the lesson with the drill on `keys` first, and waits until the window is live. */
async function openDrill(page: Page, lesson: string, keys: string) {
  const prompts = drills.filter((d) => d.lessonId === lesson && d.keys === keys).map((d) => d.prompt);
  // Always the same shuffle until the drill comes first.
  await expect(async () => {
    await page.goto("about:blank");
    await page.goto(`/lesson/${lesson}/`);
    await page.getByRole("button", { name: "start the drills" }).click();
    expect(prompts).toContain(await page.locator(".prompt").textContent({ timeout: 2_000 }));
  }).toPass();
  const screen = page.locator(".drill .screen");
  await expect(screen).toHaveAttribute("aria-label", "Live terminal", { timeout: 25_000 });
  return screen;
}

test("tmux is real: split the window, then work in the new pane until you move on", async ({ page }) => {
  const screen = await openDrill(page, "tmux-split", "<C-b>|");
  await expect(screen).not.toContainText("│");
  await press(page, "<C-b>|");
  await expect(screen).toContainText("│");
  await expect(page.locator(".message")).toContainText("Keep typing to try it out.");
  await page.keyboard.type("echo $((6 * 7))");
  await page.keyboard.press("Enter");
  await expect(screen).toContainText("42");
  // An arrow key brings the last command back, though the drills themselves refuse it.
  await page.keyboard.press("ArrowUp");
  await expect(screen).toContainText(/42[^]*echo \$\(\(6/);
  await page.waitForTimeout(2_200);
  await expect(page.locator(".status")).toContainText("1/10");
  await page.keyboard.press("Control+Enter");
  await expect(page.locator(".status")).toContainText("2/10");
  await expect(page.locator(".screen")).not.toContainText("42");
});

test("LazyVim is real: open the file tree, then open a file from it", async ({ page }) => {
  test.skip(!hasLazyVim, "LazyVim is not installed");
  test.setTimeout(90_000);
  const screen = await openDrill(page, "lazyvim-files", " e");
  await expect(screen).not.toContainText("Explorer");
  await press(page, " e");
  await expect(screen).toContainText("Explorer");
  // The tree first draws itself, then moves to the open file.
  let last: string | null = null;
  await expect(async () => {
    const now = await screen.textContent();
    const still = now === last;
    last = now;
    expect(still).toBe(true);
  }).toPass({ intervals: [600] });
  await page.keyboard.press("j");
  await page.keyboard.press("Enter");
  await expect(screen).toContainText("new Cart()", { timeout: 10_000 });
});
