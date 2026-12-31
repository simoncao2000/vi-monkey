// Plays exercises in Chrome, with the editor of the site.
import { chromium } from "@playwright/test";
import { createServer } from "vite";
import type { Exercise } from "../../src/lessons/types.ts";
import { play } from "./press-keys.ts";

const PAGES = 6;

export type Chrome = Awaited<ReturnType<typeof openChrome>>;

export async function openChrome() {
  const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: "error" });
  await server.listen();
  const url = `${server.resolvedUrls!.local[0]}tests/harness/index.html`;
  const browser = await chromium.launch({ channel: "chrome" });
  return {
    /** Returns what went wrong with each exercise, or null. */
    async playAll(all: Exercise[]) {
      const problems: (string | null)[] = [];
      let next = 0;
      await Promise.all(
        Array.from({ length: PAGES }, async () => {
          const page = await browser.newPage();
          await page.goto(url);
          await page.waitForFunction(() => "load" in window);
          while (next < all.length) {
            const i = next++;
            problems[i] = await play(page, all[i]!);
          }
          await page.close();
        }),
      );
      return problems;
    },
    async close() {
      await browser.close();
      await server.close();
    },
  };
}
