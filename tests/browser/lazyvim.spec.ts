import { press } from "../../generators/exercises/press-keys.ts";
import { answer, exerciseOn, expect, openLesson, openLive, shownKeys, test } from "./app.ts";

test("showing the file tree opens LazyVim's real one, and any key moves on", async ({ page }) => {
  await expect(async () => {
    await page.goto("/");
    await openLesson(page, "lazyvim-files");
    expect(await answer(page)).toBe(" e");
  }).toPass();
  const screen = page.locator(".screen");
  await expect(screen).toContainText("export function checkout");
  await expect(screen).not.toContainText("Explorer");
  // The real menu of what can follow space.
  await press(page, " ");
  await expect(screen).toContainText("+buffer");
  // All of it, without scrolling.
  await expect(screen).toContainText("+file/find");
  await expect(screen).toContainText("+tabs");
  await press(page, "e");
  await expect(screen).toContainText("Explorer");
  await expect(screen).toContainText("package.json");
  await page.waitForTimeout(350);
  await page.keyboard.press("j");
  await expect(page.locator(".status")).toContainText(/^2\//);
  await expect(page.locator(".count")).toContainText(/^0 \//);
  await expect(screen).toBeVisible();
});

test("a LazyVim command says what a wrong key is for, then takes the right one", async ({ page }) => {
  await openLive(page, "lazyvim-files");
  const { goal, keys } = await exerciseOn(page);
  await press(page, " l");
  await expect(page.locator(".message")).toHaveText("That key is for: Lazy");
  await expect(page.locator(".status")).toContainText(/^1\//);
  await press(page, keys);
  await expect(page.locator(".message")).toContainText("Solved, 2 over par: ");
  expect(goal.kind).toBe("command");
});

test("a wrong key in LazyVim shows its menu, and esc closes it", async ({ page }) => {
  await openLive(page, "lazyvim-tabs");
  const { keys, par } = await exerciseOn(page);
  const typed = page.locator(".slots .hit, .slots .over");
  const screen = page.locator(".screen");
  await press(page, " x");
  await expect(screen).toContainText("Quickfix List");
  await expect(typed).toHaveCount(0);
  await press(page, "<Esc>");
  await expect(screen).not.toContainText("Quickfix List");
  await press(page, keys);
  await expect(page.locator(".message")).toContainText("Solved, 3 over par: ");
  await expect(screen).not.toContainText("Quickfix List");
  expect(par).toBe(3);
});

test("in a live exercise you can go anywhere and change anything first", async ({ page }) => {
  await openLive(page, "lazyvim-files");
  const { keys } = await exerciseOn(page);
  const screen = page.locator(".screen");
  await press(page, "ggdd");
  await expect(screen).not.toContainText("./api/orders");
  await press(page, "jji");
  await expect(screen).toContainText("INSERT");
  // Here the right keys are only text.
  await press(page, keys);
  await expect(page.locator(".message")).toContainText("not in this place");
  await press(page, "<Esc>");
  await expect(screen).toContainText("NORMAL");
  await expect(screen).not.toContainText("./api/orders");
  await press(page, keys);
  await expect(page.locator(".message")).toContainText("Solved, ");
});

test("an exercise that began with recorded screens goes live once LazyVim is there", async ({ page }) => {
  let go = () => {};
  const held = new Promise<void>((resolve) => (go = resolve));
  await page.route("**/*.gzip*", async (route) => {
    await held;
    await route.continue();
  });
  await openLesson(page, "lazyvim-files");
  const screen = page.locator(".screen");
  await press(page, "gg");
  await expect(page.locator(".message")).toContainText("This is a recording");
  go();
  await expect(page.locator(".message")).toHaveText("", { timeout: 15_000 });
  await press(page, "ggdd");
  await expect(screen).not.toContainText("./api/orders");
});

test("exercises for LazyVim start at once with recorded screens, also if Neovim never comes", async ({ page }) => {
  await page.route("**/*.gzip*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.abort();
  });
  await openLesson(page, "lazyvim-files");
  for (let i = 1; i <= 4; i++) {
    const { keys } = await exerciseOn(page);
    await press(page, keys);
    await expect(page.locator(".message")).toContainText("Clean");
    if (i < 4) await expect(page.locator(".status")).toContainText(`${i + 1}/4`);
  }
});

test("any key for the same LazyVim command counts", async ({ page }) => {
  await openLesson(page, "lazyvim-buffers");
  const names = new Set<string>();
  for (let i = 1; i <= 5; i++) {
    const exercise = await exerciseOn(page);
    names.add(exercise.prompt);
    await press(page, exercise.best ?? exercise.keys);
    await expect(page.locator(".message")).toContainText("Clean");
    if (i < 5) await expect(page.locator(".status")).toContainText(`${i + 1}/5`);
  }
  // Five commands, so five exercises, and each one is another.
  expect(names.size).toBe(5);
  await expect(page.getByText("No shorter solution is known.")).toHaveCount(5);
  await expect(page.locator("h2", { hasText: "Switch files: passed" })).toBeVisible();
});

test("an exercise that asks for one key does not take another key with the same command", async ({ page }) => {
  await openLesson(page, "tmux-split");
  for (let i = 1; i <= 5; i++) {
    const { prompt, keys } = await exerciseOn(page);
    if (prompt === "Open a pane on the right with tmux's own key") {
      await press(page, "<C-b>|");
      await expect(page.locator(".message")).toContainText("That works too");
      await press(page, "<C-b>%");
      await expect(page.locator(".message")).toContainText("Solved");
    } else {
      // Without that wish, tmux's own key is as good as the other one.
      await press(page, prompt === "Open a pane on the right" ? "<C-b>%" : keys);
      await expect(page.locator(".message")).toContainText("Clean");
    }
    if (i < 5) await expect(page.locator(".status")).toContainText(`${i + 1}/5`);
  }
  await expect(page.locator(".figures")).toBeVisible();
});

test("Vim keys that start like a LazyVim key still work", async ({ page }) => {
  await openLesson(page, "lazyvim-move-lines");
  await press(page, "G");
  await expect(page.locator(".cm-activeLineGutter")).not.toHaveText("1");
  await press(page, "gg");
  await expect(page.locator(".cm-activeLineGutter")).toHaveText("1");
});

test("flash labels the matches and jumps to one", async ({ page }) => {
  await openLesson(page, "lazyvim-flash");
  const keys = await shownKeys(page);
  await press(page, keys.slice(0, 3).join(""));
  await expect(page.locator(".flash-label", { hasText: keys[3]! })).toBeVisible();
  await press(page, keys[3]!);
  await expect(page.locator(".message")).toHaveText("Solved with the keys shown");
});

test("LazyVim keys stay out of the Vim lessons", async ({ page }) => {
  await openLesson(page, "words");
  await press(page, "s");
  await expect(page.locator(".flash-label")).toHaveCount(0);
  await expect(page.locator(".mode")).toHaveText(/insert/i);
});

test("LazyVim's text objects stay out of the Vim lessons", async ({ page }) => {
  await openLesson(page, "change-words");
  const code = await page.locator(".cm-content").textContent();
  await press(page, "daf");
  await expect(page.locator(".mode")).toHaveText("normal");
  expect(await page.locator(".cm-content").textContent()).toBe(code);
});

test("in the file tree a key acts on the file and never on the text", async ({ page }) => {
  await openLesson(page, "lazyvim-tree");
  await expect(page.locator(".mode")).toHaveText("file tree");
  const { keys } = await exerciseOn(page);
  const text = await page.locator(".cm-content").textContent();
  await press(page, keys === "d" ? "r" : "d");
  await expect(page.locator(".message")).toHaveText(`That key is for: ${keys === "d" ? "Rename" : "Delete"} this file`);
  expect(await page.locator(".cm-content").textContent()).toBe(text);
  await press(page, keys);
  await expect(page.locator(".message")).toContainText("Solved, 1 over par: ");
});

test("tab belongs to LazyVim after space, and moves the focus otherwise", async ({ page }) => {
  await openLesson(page, "lazyvim-tabs");
  await press(page, " <Tab>l");
  await expect(page.locator(".message")).toContainText("Last Tab");
  await openLesson(page, "lazyvim-buffers");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "start over" })).toBeFocused();
});
