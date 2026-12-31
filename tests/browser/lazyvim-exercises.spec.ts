// Solves every exercise that the real LazyVim runs, with the keys of its lesson.
import { expect, test } from "@playwright/test";
import screens from "../../src/data/screens.json" with { type: "json" };
import { runsInBrowser } from "../../src/lab/lazyvim/recorded.ts";
import { inTmux } from "../../src/terminal/screens.ts";

const ids = Object.keys(screens.starts).filter((id) => !inTmux(id) && runsInBrowser(id));
const PARTS = 4;

for (let part = 0; part < PARTS; part++)
  test(`LazyVim runs its exercises, part ${part + 1} of ${PARTS}`, async ({ page }) => {
    await page.goto("/lazyvim/");
    const wrong = await page.evaluate(
      async (mine) => {
        // The names are in variables, because these are files for the browser and not for the test.
        const [lab, terminal, keys] = ["/src/lab/lazyvim/index.ts", "/src/terminal/screens.ts", "/src/keys.ts"];
        const { startExercise } = (await import(lab)) as typeof import("../../src/lab/lazyvim/index.ts");
        const { keysOf } = (await import(terminal)) as typeof import("../../src/terminal/screens.ts");
        const { tokens } = (await import(keys)) as typeof import("../../src/keys.ts");
        const { signal } = new AbortController();
        const found: string[] = [];
        const nap = (ms: number) => new Promise((done) => setTimeout(done, ms));

        async function solve(id: string) {
          let text = "";
          const ran: string[] = [];
          const program = await startExercise(
            id,
            {
              draw: ({ rows }) => (text = rows.map((row) => row.filter((_, i) => i % 2 === 0).join("")).join("\n")),
              ran: (each) => ran.push(each),
              // `space` `q` `q` is the one that should end it.
              ended: (reason) => id !== " qq" && found.push(`"${id}" ended: ${reason}`),
            },
            signal,
          );
          for (const key of tokens(keysOf(id))) program.press(key);
          for (let i = 0; i < 60 && !ran.includes(id); i++) await nap(50);
          await nap(150);
          if (!ran.includes(id)) found.push(`"${id}" ran ${ran.join(", ") || "nothing"}`);
          const error = /\bE\d+:.*|.*stack traceback.*|.*not found on your path.*/.exec(text);
          if (error) found.push(`"${id}" shows ${error[0].trim()}`);
          program.stop();
        }
        const worker = async () => {
          for (let id = mine.pop(); id !== undefined; id = mine.pop()) await solve(id);
        };
        await Promise.all([worker(), worker()]);
        return found;
      },
      ids.filter((_, i) => i % PARTS === part),
    );
    expect(wrong).toEqual([]);
  });
