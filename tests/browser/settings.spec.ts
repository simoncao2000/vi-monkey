import type { Page } from "@playwright/test";
import { press } from "../../generators/exercises/press-keys.ts";
import { exerciseOn, expect, openLesson, test } from "./app.ts";

const colour = (page: Page, name: string) =>
  page.evaluate((v) => getComputedStyle(document.documentElement).getPropertyValue(v), `--${name}`);

test("a theme saved under the site's first name is still the picked one", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("vimonkey.settings", '{"theme":"vimonkey"}'));
  await page.goto("/settings/");
  await expect(page.locator('.theme .pick[aria-pressed="true"]')).toHaveCount(1);
});

test("a picked theme is there before the app runs, on every page", async ({ page }) => {
  await page.goto("/settings/");
  await page.getByRole("button", { name: "everforest light", exact: true }).click();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  const bg = await colour(page, "bg");
  expect(bg).not.toBe("#2b2d31");
  // The logo in the browser's tab has the theme's colours too.
  const icon = await page.locator('link[rel="icon"][type="image/svg+xml"]').getAttribute("href");
  expect(decodeURIComponent(icon!)).toContain(`--bg:${bg};`);
  await page.route("**/src/main.ts", (route) => route.abort());
  await page.goto("/lesson/words/");
  expect(await colour(page, "bg")).toBe(bg);
});

test("a picked font is there before the app runs, and the LazyVim screens still fit", async ({ page }) => {
  await page.goto("/settings/");
  const fonts = page.getByRole("group", { name: "font" }).getByRole("button");
  const names = await fonts.allTextContents();
  // Every font is there, and its characters are as wide as those of the first one.
  const widths = await page.evaluate(
    async (families) => {
      const pen = document.createElement("canvas").getContext("2d")!;
      return Promise.all(
        families.map(async (family) => {
          const loaded = await document.fonts.load(`100px "${family}"`);
          pen.font = `100px "${family}"`;
          return [loaded.length > 0, Math.round(pen.measureText("0").width), Math.round(pen.measureText("i").width)];
        }),
      );
    },
    ["Roboto Mono Variable", ...names.slice(1)],
  );
  expect(widths).toEqual(names.map(() => [true, 60, 60]));

  await page.getByRole("button", { name: "jetbrains mono" }).click();
  await expect(page.getByRole("button", { name: "jetbrains mono" })).toHaveAttribute("aria-pressed", "true");
  await page.route("**/src/main.ts", (route) => route.abort());
  await page.goto("/lesson/words/");
  expect(await page.evaluate(() => document.documentElement.style.getPropertyValue("--font"))).toBe('"jetbrains mono"');
});

test("a favourite theme moves to the top and can be the random one", async ({ page }) => {
  await page.goto("/settings/");
  const favourites = page.getByRole("list", { name: "Favourite themes" });
  await expect(favourites).toBeHidden();
  const star = page.getByRole("button", { name: "favourite: rose pine", exact: true });
  await star.focus();
  await page.keyboard.press("Enter");
  await expect(favourites.getByRole("button", { name: "rose pine", exact: true })).toBeVisible();
  await expect(star).toBeFocused();
  await page.reload();
  await expect(star).toHaveAttribute("aria-pressed", "true");
  await star.click();
  await expect(favourites).toBeHidden();
});

test("the theme can follow the computer", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/settings/");
  await page.getByRole("group", { name: "auto switch theme" }).getByRole("button", { name: "on" }).click();
  await page.getByLabel(/^light/).selectOption("rose pine dawn");
  await page.getByLabel(/^dark/).selectOption("everforest");
  await expect(page.getByRole("button", { name: "everforest", exact: true, pressed: true })).toBeVisible();
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.getByRole("button", { name: "rose pine dawn", exact: true, pressed: true })).toBeVisible();
  // Picking one by hand ends that.
  await page.getByRole("button", { name: "nord", exact: true }).click();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await expect(page.getByLabel(/^light/)).toBeHidden();
});

test("a theme of your own starts from another one and is saved", async ({ page }) => {
  await page.goto("/settings/");
  await page.getByRole("button", { name: "nord", exact: true }).click();
  const nord = await colour(page, "bg");
  await page.getByRole("button", { name: "custom" }).click();
  expect(await colour(page, "bg")).toBe(nord);
  await page.getByLabel("start from").selectOption("dracula");
  const text = await colour(page, "text");
  await page.getByLabel("accent").fill("#12ab34");
  await page.goto("/lesson/words/");
  await page.reload();
  expect(await colour(page, "accent")).toBe("#12ab34");
  expect(await colour(page, "text")).toBe(text);
});

test("a Vim keymap from the settings works in the exercises and counts as the key it stands for", async ({ page }) => {
  await page.goto("/settings/");
  await page.getByRole("button", { name: "nord", exact: true }).click();
  const nord = await colour(page, "bg");
  const option = (group: string, name: string) =>
    page.getByRole("group", { name: group, exact: true }).getByRole("button", { name, exact: true });
  await expect(option("leave insert mode", "esc")).toHaveAttribute("aria-pressed", "true");
  await option("leave insert mode", "jk").click();
  await option("H L", "on").click();
  await page.reload();
  await expect(option("leave insert mode", "jk")).toHaveAttribute("aria-pressed", "true");
  await expect(option("H L", "on")).toHaveAttribute("aria-pressed", "true");
  await expect(option("Y", "off")).toHaveAttribute("aria-pressed", "true");
  expect(await colour(page, "bg")).toBe(nord);
  await openLesson(page, "change-words");
  const { keys, par } = await exerciseOn(page);
  expect(keys).toMatch(/<Esc>$/);
  await press(page, keys.replace("<Esc>", "j"));
  // Longer than the 200 ms that the engine waits by itself.
  await page.waitForTimeout(400);
  await press(page, "k");
  await expect(page.locator(".message")).toHaveText("Clean");
  await expect(page.locator(".count")).toHaveText(`${par} / ${par} keys`);
  await expect(page.locator(".status")).toContainText(/^2\//);
});

test("settings that make no sense are left alone", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "vimonkey.settings",
      '{"theme":"gone","custom":true,"colours":["red;--x:url(//a)"],"favourites":3,"font":"x;--bg:red","esc":"q"}',
    ),
  );
  await page.goto("/settings/");
  await expect(page.locator("h1")).toHaveText("Settings");
  expect(await colour(page, "bg")).toBe("#2b2d31");
});
