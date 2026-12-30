import type { Page } from "@playwright/test";
import { tokens } from "../../src/keys.ts";
import type { Drill } from "../../src/lessons/types.ts";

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
export async function play(page: Page, drill: Drill): Promise<string | null> {
  const start = await page.evaluate((d) => (window as any).load(d), drill);
  if (start.doc !== drill.doc || start.cursor !== drill.cursor || start.mode !== "normal")
    return `starts at ${JSON.stringify(start)}, expected cursor ${drill.cursor}`;
  await press(page, drill.keys);
  const { ok, early, keys, now } = await page.evaluate(() => (window as any).result());
  if (!ok) return `${drill.keys} ended at ${JSON.stringify(now)}, expected ${JSON.stringify(drill.goal)}`;
  if (early) return `${drill.keys} reaches the goal before the last key`;
  if (keys !== drill.par) return `${drill.keys} counted ${keys} keys, par is ${drill.par}`;
  return null;
}
