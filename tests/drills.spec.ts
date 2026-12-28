import { expect, test } from "@playwright/test";
import drills from "../src/data/drills.json" with { type: "json" };
import { lessonById, lessons } from "../src/lessons/index.ts";
import type { Drill } from "../src/lessons/types.ts";
import { tokens } from "../src/keys.ts";
import keymap from "../src/data/lazyvim.json" with { type: "json" };
import { screenId, type Screens } from "../src/terminal/screens.ts";
import screens from "../src/data/screens.json" with { type: "json" };
import { play, press } from "../scripts/play.ts";

const PARTS = 6;
const all = drills as Drill[];
const shortest = all.flatMap((d) => (d.best ? [{ ...d, keys: d.best, par: tokens(d.best).length }] : []));

test("every lesson has 20 drills", () => {
  const counts = Map.groupBy(all, (d) => d.lessonId);
  expect(counts.size).toBe(128);
  for (const [id, list] of counts) expect(list, id).toHaveLength(20);
});

test("every LazyVim command has a drill", () => {
  const drilled = new Set(
    all.flatMap((d) => (d.lessonId.startsWith("lazyvim-") && d.goal.kind === "command" ? [d.goal.name] : [])),
  );
  expect(Object.values(keymap.keys).filter((name) => !drilled.has(name))).toEqual([]);
});

test("every LazyVim and tmux command has a recording from before it and after each of its keys", () => {
  const { starts, after } = screens as unknown as Screens;
  const wanted = all.flatMap((d) => {
    const { course, panel } = lessonById.get(d.lessonId)!;
    return course && d.goal.kind === "command" ? [[screenId(panel, d.keys), tokens(d.keys)] as const] : [];
  });
  expect(wanted.length).toBeGreaterThan(1000);
  const missing = wanted.filter(
    ([id, keys]) => !keys.every((_, i) => after[starts[id]!]?.[keys.slice(0, i + 1).join("")] !== undefined),
  );
  expect(missing).toEqual([]);
});

test("a shortest solution always beats the lesson's own", () => {
  for (const d of all) if (d.best) expect(tokens(d.best).length, d.id).toBeLessThan(d.par);
});

test("shortest solutions include ones that type text", () => {
  const slow = all.filter((d) => d.keys.startsWith("viwc"));
  expect(slow.length).toBeGreaterThan(0);
  for (const d of slow) expect(d.best, d.id).toMatch(/<Esc>$/);
});

test("no drill starts at its goal", async ({ page }) => {
  await page.goto("/tests/harness/index.html");
  await page.waitForFunction(() => "load" in window, null, { timeout: 5_000 });
  const done = await page.evaluate(
    (list) =>
      list
        .filter((d) => {
          (window as any).load(d);
          return (window as any).result().ok;
        })
        .map((d) => d.id),
    all,
  );
  expect(done).toEqual([]);
});

for (let part = 0; part < PARTS; part++) {
  test(`lesson and shortest solutions solve every drill at par, part ${part + 1}`, async ({ page }) => {
    await page.goto("/tests/harness/index.html");
    await page.waitForFunction(() => "load" in window, null, { timeout: 5_000 });
    const problems: string[] = [];
    for (const drill of [...all, ...shortest].filter((_, i) => i % PARTS === part)) {
      const problem = await play(page, drill);
      if (problem) problems.push(`${drill.id}: ${problem}`);
    }
    expect(problems).toEqual([]);
  });
}

test("every example reaches its goal without a keyboard", async ({ page }) => {
  await page.goto("/tests/harness/index.html");
  await page.waitForFunction(() => "load" in window, null, { timeout: 5_000 });
  const examples: { lesson: string; row: string; ok: boolean }[] = await page.evaluate(() =>
    (window as any).examples(),
  );
  expect(examples.filter((e) => !e.ok)).toEqual([]);
  // Every row of a Vim lesson has one, apart from the mixed reviews and saving, which changes nothing on screen.
  const without = lessons.flatMap((l) =>
    l.table.filter(([row]) => !examples.some((e) => e.lesson === l.id && e.row === row)).map(() => l.id),
  );
  expect(without.filter((id) => !/^lazyvim|review$/.test(id) && id !== "save-quit")).toEqual([]);
});

test("a drill Vim would solve differently is reported", async ({ page }) => {
  await page.goto("/tests/harness/index.html");
  await page.waitForFunction(() => "load" in window, null, { timeout: 5_000 });
  // Neovim keeps the closing brace on its own line here. The in-page engine does not.
  const drill: Drill = {
    id: "planted",
    lessonId: "square-curly",
    prompt: "",
    doc: "if (x) {\n  go();\n}",
    cursor: 12,
    keys: "di{",
    par: 3,
    goal: { kind: "text", doc: "if (x) {\n}" },
  };
  expect(await play(page, drill)).toContain("di{ ended at");
});

// The engine shows "1 lines yanked" for 1.5 seconds and "No match found" for 15.
for (const first of ["yyp", "/zzz<CR>"]) {
  test(`the notice after ${first} does not close the next drill's search prompt`, async ({ page }) => {
    await page.clock.install();
    await page.goto("/tests/harness/index.html");
    await page.waitForFunction(() => "load" in window, null, { timeout: 5_000 });
    const load = (keys: string) =>
      page.evaluate((d) => (window as any).load(d), {
        doc: "one two three",
        cursor: 0,
        keys,
        par: 9,
        goal: { kind: "cursor", pos: 8 },
      });
    await load(first);
    await press(page, first);
    await load("/three<CR>");
    await press(page, "/th");
    await page.clock.runFor(16_000);
    await press(page, "ree<CR>");
    expect(await page.evaluate(() => (window as any).result().ok)).toBe(true);
  });
}
