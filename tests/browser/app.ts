// What the browser tests share.
import { test as plain, expect, type Page } from "@playwright/test";
import exercisesJson from "../../src/data/exercises.json" with { type: "json" };
import type { Exercise } from "../../src/lessons/types.ts";

export { expect };

/** A test that also fails when the page throws an error. */
export const test = plain.extend<{ noErrors: void }>({
  noErrors: [
    async ({ page }, use) => {
      page.on("pageerror", (error) => {
        throw error;
      });
      await use();
    },
    { auto: true },
  ],
});

const exercises = exercisesJson as Exercise[];

/** The keys that solve the exercise on screen. */
export const answer = async (page: Page) => (await exerciseOn(page)).keys;
export const exerciseOn = async (page: Page) => {
  const prompt = await page.locator(".prompt").textContent();
  const doc = (await page.locator(".cm-line").allTextContents()).join("\n");
  const found = exercises.find((d) => d.prompt === prompt && d.doc === doc);
  if (!found) throw new Error(`No exercise matches "${prompt}"`);
  return found;
};
/** The same keys from the app's own hint, for lessons where two exercises share a prompt and code. */
export const shownKeys = async (page: Page) => {
  await page.keyboard.press("Control+/");
  const names: Record<string, string> = { esc: "<Esc>", enter: "<CR>", space: " ", tab: "<Tab>", bksp: "<BS>" };
  const keys = await page.locator(".slots li").allTextContents();
  return keys.map((k) => names[k] ?? k.replace(/^ctrl\+(.)$/, "<C-$1>").replace(/^alt\+(.)$/, "<A-$1>"));
};
export const openLesson = async (page: Page, id: string) => {
  await page.goto(`/lesson/${id}/`);
  await expect(page.locator(".door")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.locator(".status")).toContainText(/^1\//);
};
/** Opens a lesson and waits until LazyVim itself runs the exercises, not the recordings. */
export const openLive = async (page: Page, id: string) => {
  await page.goto(`/lesson/${id}/`);
  await expect(page.locator(".door")).toBeVisible();
  const runs = () =>
    page.evaluate(async () => {
      // The name is in a variable, because this is a file for the browser and not for the test.
      const path = "/src/practice/live.ts";
      return ((await import(path)) as typeof import("../../src/practice/live.ts")).runsNow(" e");
    });
  await expect.poll(runs, { timeout: 15_000 }).toBe(true);
  await page.keyboard.press("Enter");
  await expect(page.locator(".status")).toContainText(/^1\//);
};
export const seed = (page: Page, lessons: object, runs: object[] = []) =>
  page.addInitScript((d) => {
    if (!localStorage.getItem("vimmonkey.v1")) localStorage.setItem("vimmonkey.v1", d);
  }, JSON.stringify({ lessons, runs }));
export const passed = (due: string) => ({ attempts: 10, clean: 9, fastestMs: 45_000, passed: true, box: 1, due });
