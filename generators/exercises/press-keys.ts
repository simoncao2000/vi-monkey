import type { Page } from "@playwright/test";
import { tokens } from "../../src/keys.ts";
import type { Exercise } from "../../src/lessons/types.ts";

const pressOf = (token: string) =>
  token === "<Esc>"
    ? "Escape"
    : token === "<CR>"
      ? "Enter"
      : token === "<BS>"
        ? "Backspace"
        : token === "<Tab>"
          ? "Tab"
          : token.replace(/^<C-(.)>$/, "Control+$1").replace(/^<A-(.)>$/, "Alt+$1");

export async function press(page: Page, keys: string) {
  for (const token of tokens(keys)) {
    if (token.length > 1) await page.keyboard.press(pressOf(token));
    else await page.keyboard.type(token);
  }
}

/** Plays the reference solution with real key presses. Returns null when it works, or what went wrong. */
export async function play(page: Page, exercise: Exercise): Promise<string | null> {
  const start = await page.evaluate((d) => (window as any).load(d), exercise);
  if (start.doc !== exercise.doc || start.cursor !== exercise.cursor || start.mode !== "normal")
    return `starts at ${JSON.stringify(start)}, expected cursor ${exercise.cursor}`;
  await press(page, exercise.keys);
  const { ok, early, keys, now } = await page.evaluate(() => (window as any).result());
  if (!ok) return `${exercise.keys} ended at ${JSON.stringify(now)}, expected ${JSON.stringify(exercise.goal)}`;
  if (early) return `${exercise.keys} reaches the goal before the last key`;
  if (keys !== exercise.par) return `${exercise.keys} counted ${keys} keys, par is ${exercise.par}`;
  return null;
}
