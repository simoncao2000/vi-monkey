// Real LazyVim and tmux in the drill window, through the dev server. Skipped where they are not installed.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import drills from "../src/data/drills.json" with { type: "json" };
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
    expect(prompts).toContain(await page.locator(".prompt").textContent({ timeout: 2_000 }));
  }).toPass();
  const screen = page.locator(".drill .screen");
  // Reading a lesson starts nothing.
  await expect(screen).toHaveAttribute("aria-label", "Recorded terminal");
  await page.getByRole("button", { name: "start the drills" }).click();
  await expect(screen).toHaveAttribute("aria-label", "Live terminal", { timeout: 25_000 });
  return screen;
}

test("tmux is real: split the window, then work in the new pane until you move on", async ({ page }) => {
  const screen = await openDrill(page, "tmux-split", "<C-b>|");
  await expect(screen).not.toContainText("│");
  // A wrong key never reaches tmux, so there is no fourth window, and the prefix still counts.
  await press(page, "<C-b>c");
  await expect(page.locator(".message")).toHaveText("That key is for: Open a new window");
  await press(page, "|");
  await expect(screen).toContainText("│");
  await expect(screen).not.toContainText("4:");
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

/** Does every exercise with the keys its own hint shows. */
async function doExercises(page: Page, count: number) {
  const NAMES: Record<string, string> = { enter: "Enter", esc: "Escape", space: "Space" };
  for (let n = 1; n <= count; n++) {
    await expect(page.locator(".status")).toContainText(`${n}/${count}`, { timeout: 12_000 });
    await page.keyboard.press("Control+/");
    for (const key of await page.locator(".message kbd").allTextContents()) {
      await page.keyboard.press(NAMES[key] ?? key.replace("ctrl+", "Control+"));
      // As a person would. A search also needs a moment to list what it finds.
      await page.waitForTimeout(key === "enter" || key === "space" || key === "esc" ? 350 : 120);
    }
  }
  await expect(page.locator("h1")).toHaveText("That was the last exercise. Keep trying things.", { timeout: 12_000 });
}

test("the tmux sandbox: each exercise ticks off with its own keys, and it starts over after it closes", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await page.goto("/tmux/");
  await page.getByRole("link", { name: "open the sandbox" }).click();
  const screen = page.locator(".screen");
  await expect(screen).toContainText("[shop]", { timeout: 25_000 });
  await doExercises(page, 10);
  // Leave tmux, then the shell it was started from.
  await press(page, "<C-b>d");
  await expect(screen).toContainText("detached");
  await page.keyboard.type("exit");
  await page.keyboard.press("Enter");
  await expect(page.locator(".message")).toContainText("tmux has closed");
  await page.keyboard.press("a");
  await expect(page.locator(".status")).toContainText("1/10");
  await expect(screen).toContainText("[shop]");
  await page.keyboard.press("Shift+Tab");
  await expect(page.locator(".recording")).not.toBeFocused();
});

test("the LazyVim sandbox: each exercise ticks off with its own keys", async ({ page }) => {
  test.skip(!hasLazyVim, "LazyVim is not installed");
  test.setTimeout(90_000);
  await page.goto("/lazyvim/sandbox/");
  await expect(page.locator(".screen")).toContainText("NORMAL", { timeout: 25_000 });
  await doExercises(page, 8);
});
