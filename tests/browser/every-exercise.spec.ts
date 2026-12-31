import { expect, test, type Page } from "@playwright/test";
import exercises from "../../src/data/exercises.json" with { type: "json" };
import { lessonById, lessons } from "../../src/lessons/index.ts";
import type { Exercise } from "../../src/lessons/types.ts";
import { tokens } from "../../src/keys.ts";
import keymap from "../../src/data/lazyvim.json" with { type: "json" };
import { recordingId, screenAfter, type Picture } from "../../src/terminal/recording.ts";
import { MENUS_FROM, screenId, type Screens } from "../../src/terminal/screens.ts";
import screens from "../../src/data/screens.json" with { type: "json" };
import { play, press } from "../../generators/exercises/press-keys.ts";

const PARTS = 6;
const all = exercises as Exercise[];
const shortest = all.flatMap((d) => (d.best ? [{ ...d, keys: d.best, par: tokens(d.best).length }] : []));

test("every lesson has 20 exercises, or one for each of its commands", () => {
  const counts = Map.groupBy(all, (d) => d.lessonId);
  expect(counts.size).toBe(128);
  for (const [id, list] of counts) {
    // Four is what a review takes from a lesson.
    if (list.every((d) => d.goal.kind === "command")) expect(list.length, id).toBeGreaterThanOrEqual(4);
    else expect(list, id).toHaveLength(20);
  }
});

test("a command has one name everywhere, and comes once in a lesson", () => {
  const commands = all.filter((d) => d.goal.kind === "command");
  const twice = Map.groupBy(commands, (d) => `${d.lessonId} ${d.keys}`);
  expect([...twice].filter(([, list]) => list.length > 1).map(([id]) => id)).toEqual([]);
  const inLesson = Map.groupBy(commands, (d) => `${d.lessonId} ${d.prompt}`);
  expect([...inLesson].filter(([, list]) => list.length > 1).map(([id]) => id)).toEqual([]);
  const names = Map.groupBy(commands, (d) => `${d.goal.kind === "command" && d.goal.name} ${d.keys}`);
  expect([...names].filter(([, list]) => new Set(list.map((d) => d.prompt)).size > 1).map(([id]) => id)).toEqual([]);
});

test("every LazyVim command has an exercise", () => {
  const practiced = new Set(
    all.flatMap((d) => (d.lessonId.startsWith("lazyvim-") && d.goal.kind === "command" ? [d.goal.name] : [])),
  );
  expect(Object.values(keymap.keys).filter((name) => !practiced.has(name))).toEqual([]);
});

test("every LazyVim and tmux command has a recording from before it and after each of its keys", () => {
  const { starts, after } = screens as unknown as Screens;
  const wanted = all.flatMap((d) => {
    const { course, panel } = lessonById.get(d.lessonId)!;
    return course && d.goal.kind === "command" ? [[screenId(panel, d.keys), tokens(d.keys)] as const] : [];
  });
  expect(wanted.length).toBeGreaterThan(350);
  const missing = wanted.filter(
    ([id, keys]) => !keys.every((_, i) => after[starts[id]!]?.[keys.slice(0, i + 1).join("")] !== undefined),
  );
  expect(missing).toEqual([]);
});

const textOf = ({ rows }: Picture) => rows.map((runs) => runs.filter((_, i) => i % 2 === 0).join("")).join("\n");

test("LazyVim's menu shows the next key of every exercise", () => {
  /** How the menu writes these. */
  const icons: Record<string, string> = { " ": "\u{f1050}", "<Tab>": "\u{f0312}" };
  let looked = 0;
  const hidden = all.flatMap((d) => {
    const id = recordingId(d);
    if (lessonById.get(d.lessonId)!.course !== "lazyvim" || !id) return [];
    const keys = tokens(d.keys);
    return keys.slice(1).flatMap((key, i) => {
      const typed = keys.slice(0, i + 1).join("");
      looked++;
      return textOf(screenAfter(id, typed)!).includes(` ${icons[key] ?? key} ➜`) ? [] : [`${key} after ${typed}`];
    });
  });
  expect(looked).toBeGreaterThan(350);
  expect([...new Set(hidden)]).toEqual([]);
});

test("no LazyVim menu is too long for its window", () => {
  const { starts, after } = screens as unknown as Screens;
  for (const id of Object.values(MENUS_FROM)) {
    const menus = Object.keys(after[starts[id]!]!).filter((typed) => typed && !(typed in keymap.keys));
    expect(menus.length).toBeGreaterThan(5);
    expect(menus.filter((typed) => textOf(screenAfter(id, typed)!).includes(" scroll"))).toEqual([]);
  }
});

test("a shortest solution always beats the lesson's own", () => {
  for (const d of all) if (d.best) expect(tokens(d.best).length, d.id).toBeLessThan(d.par);
});

test("shortest solutions include ones that type text", () => {
  const slow = all.filter((d) => d.keys.startsWith("viwc"));
  expect(slow.length).toBeGreaterThan(0);
  for (const d of slow) expect(d.best, d.id).toMatch(/<Esc>$/);
});

test("no exercise starts at its goal", async ({ page }) => {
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
  test(`lesson and shortest solutions solve every exercise at par, part ${part + 1}`, async ({ page }) => {
    await page.goto("/tests/harness/index.html");
    await page.waitForFunction(() => "load" in window, null, { timeout: 5_000 });
    const problems: string[] = [];
    for (const exercise of [...all, ...shortest].filter((_, i) => i % PARTS === part)) {
      const problem = await play(page, exercise);
      if (problem) problems.push(`${exercise.id}: ${problem}`);
    }
    expect(problems).toEqual([]);
  });
}

const KEYMAPS_ON = { esc: "jk", keymaps: ["H L", "Y", ";"] };
const withKeymaps = async (page: Page) => {
  await page.addInitScript((s) => localStorage.setItem("vimonkey.settings", s), JSON.stringify(KEYMAPS_ON));
  await page.goto("/tests/harness/index.html");
  await page.waitForFunction(() => "load" in window, null, { timeout: 5_000 });
};
const remapped = [...all, ...shortest]
  .filter((d) => !lessonById.get(d.lessonId)!.course && /<Esc>|[HLY;]/.test(d.keys))
  .map((d) => ({ ...d, keys: d.keys.replaceAll("<Esc>", "jk") }));
for (let part = 0; part < 2; part++) {
  test(`every Vim exercise can be solved with all keymaps on, part ${part + 1}`, async ({ page }) => {
    await withKeymaps(page);
    const problems: string[] = [];
    for (const exercise of remapped.filter((_, i) => i % 2 === part)) {
      const problem = await play(page, { ...exercise, par: tokens(exercise.keys).length });
      if (problem) problems.push(`${exercise.id}: ${problem}`);
    }
    expect(remapped.length).toBeGreaterThan(400);
    expect(problems).toEqual([]);
  });
}

test("keymaps do what they say, and only in Vim lessons that do not teach the key", async ({ page }) => {
  await withKeymaps(page);
  const after = async (lessonId: string, doc: string, cursor: number, keys: string) => {
    await page.evaluate((d) => (window as any).load(d), {
      lessonId,
      doc,
      cursor,
      keys,
      par: 9,
      goal: { kind: "text", doc },
    });
    await press(page, keys);
    const { now } = await page.evaluate(() => (window as any).result());
    return `${now.mode} ${now.cursor} ${now.doc}`;
  };
  expect(await after("words", "  one two", 6, "H")).toBe("normal 2   one two");
  expect(await after("words", "  one two", 6, "dL")).toBe("normal 5   one ");
  expect(await after("words", "  one two", 6, "vHd")).toBe("normal 2   wo");
  const copied = await after("words", "one two", 4, "YP");
  expect(copied).toContain("one twotwo");
  expect(copied).toBe(await after("words", "one two", 4, "y$P"));
  expect(await after("words", "one two", 0, ";s/one/1<CR>")).toBe("normal 0 1 two");
  // As a letter to find, it is no command.
  expect(await after("words", "a;b", 0, "f;x")).toBe("normal 1 ab");
  expect(await after("words", "one", 0, "ijack jk")).toBe("normal 4 jack one");
  expect(await after("find-char", "a.b.c.d", 0, "f.;")).toBe("normal 3 a.b.c.d");
  expect(await after("screen-lines", "one\n  two", 6, "H")).toBe("normal 0 one\n  two");
  const lazyvim = all.find((d) => lessonById.get(d.lessonId)!.course === "lazyvim" && d.goal.kind === "text")!;
  expect(await after(lazyvim.lessonId, "one", 0, "ijk")).toBe("insert 2 jkone");
});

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

test("an exercise Vim would solve differently is reported", async ({ page }) => {
  await page.goto("/tests/harness/index.html");
  await page.waitForFunction(() => "load" in window, null, { timeout: 5_000 });
  // Neovim keeps the closing brace on its own line here. The in-page engine does not.
  const exercise: Exercise = {
    id: "planted",
    lessonId: "square-curly",
    prompt: "",
    doc: "if (x) {\n  go();\n}",
    cursor: 12,
    keys: "di{",
    par: 3,
    goal: { kind: "text", doc: "if (x) {\n}" },
  };
  expect(await play(page, exercise)).toContain("di{ ended at");
});

// The engine shows "1 lines yanked" for 1.5 seconds and "No match found" for 15.
for (const first of ["yyp", "/zzz<CR>"]) {
  test(`the notice after ${first} does not close the next exercise's search prompt`, async ({ page }) => {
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
