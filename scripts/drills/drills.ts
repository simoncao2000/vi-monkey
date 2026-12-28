// Builds src/data/lazyvim.json, src/data/tmux.json and src/data/drills.json. Neovim decides each goal, then Chrome must reach it with the same keys.
import { writeFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { FILE_KEYS } from "../../src/data/file-keys.ts";
import { flash } from "../../src/vim/flash.ts";
import { tokens } from "../../src/keys.ts";
import { lessonById, lessons } from "../../src/lessons/index.ts";
import { OBJECTS } from "../../src/vim/objects.ts";
import type { Draft, Drill, Goal, Rng } from "../../src/lessons/types.ts";
import { exportKeys } from "../keymaps/lazyvim-keys.ts";
import { once } from "../../src/practice/progress.ts";
import { neovim } from "./neovim.ts";
import { play } from "../play.ts";
import { exportTmuxKeys } from "../keymaps/tmux-keys.ts";

const WANTED = 20;
const SPARE = 14;
const HALF_PAGE = 7; // half of ROWS in src/vim/editor.ts

const seeded =
  (seed: number): Rng =>
  () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };

type Played = Pick<Drill, "lessonId" | "doc" | "cursor" | "keys" | "setup" | "top"> & Pick<Draft, "watch">;
const drafts: (Played & Pick<Draft, "prompt" | "spots">)[] = [];
for (const [l, lesson] of lessons.entries()) {
  const rng = seeded(1000 + l);
  const seen = new Set<string>();
  for (let tries = 0; seen.size < WANTED + SPARE && tries < 20_000; tries++) {
    // Take the families in turn so every kind of drill in a lesson gets practised.
    // Some fit few places in the code, so each may look for one for a while.
    let made = null;
    for (let i = 0; i < 100 && !made; i++) made = lesson.families[tries % lesson.families.length]!(rng);
    if (!made) continue;
    const { setup, ...draft } = made;
    const id = [draft.cursor, setup, draft.keys, draft.top, draft.doc].join("|");
    if (seen.has(id)) continue;
    seen.add(id);
    drafts.push({ ...draft, ...(setup && { setup: { cursor: draft.cursor, keys: setup } }), lessonId: lesson.id });
  }
}

/** `start` is where the drill begins, after its setup, or -1 when the setup changed the text. */
type Result = {
  doc: string;
  cursor: number;
  other: number;
  mode: string;
  start: number;
  register?: string;
  mark?: number;
  top?: number;
};
const usesLazyVim = (d: { lessonId: string }) => lessonById.get(d.lessonId)!.course === "lazyvim";

const goalOf = (draft: Played, r: Result): Goal | null => {
  if (r.start < 0) return null;
  if (draft.watch) {
    if (r.doc !== draft.doc || r.mode !== "n") return null;
    if (r.top !== undefined) return { kind: "view", top: r.top };
    const name = draft.watch[1]!;
    if (r.mark !== undefined) return { kind: "mark", name, pos: r.mark };
    return r.register ? { kind: "register", name, text: r.register } : null;
  }
  if (r.mode === "v")
    return { kind: "select", mode: "visual", from: Math.min(r.cursor, r.other), to: Math.max(r.cursor, r.other) };
  if (r.mode === "V") {
    const [a, b] = [Math.min(r.cursor, r.other), Math.max(r.cursor, r.other)];
    const end = r.doc.indexOf("\n", b);
    return {
      kind: "select",
      mode: "line",
      from: r.doc.lastIndexOf("\n", a - 1) + 1,
      to: (end < 0 ? r.doc.length : end) - 1,
    };
  }
  if (r.doc !== draft.doc) return { kind: "text", doc: r.doc };
  return r.cursor === r.start ? null : { kind: "cursor", pos: r.cursor };
};

const [lazyvim, fileProblems] = await Promise.all([
  exportKeys(),
  neovim<string[]>("scripts/drills/file-keys.lua", { input: FILE_KEYS }),
]);
if (fileProblems.length) throw new Error(`Neovim disagrees with src/data/file-keys.ts: ${fileProblems.join(", ")}`);
const panels = { ...lazyvim.panels, ...exportTmuxKeys() };
const commandsFor = (d: { lessonId: string }): Record<string, string> => {
  const { panel } = lessonById.get(d.lessonId)!;
  return panel ? panels[panel] : usesLazyVim(d) ? lazyvim.keys : FILE_KEYS;
};
/** What each set of keys leads to, and from where: the command lists know their keys, and Neovim plays the rest. */
async function goals(all: Played[]): Promise<({ goal: Goal; cursor: number } | null)[]> {
  const out = all.map((d): { goal: Goal; cursor: number } | null => {
    const name = commandsFor(d)[d.keys];
    return name ? { goal: { kind: "command", name }, cursor: d.cursor } : null;
  });
  const left = all.map((d, i) => ({ d, i })).filter((_, i) => !out[i]);
  // LazyVim takes about 60 ms per drill, so it gets three Neovims.
  await Promise.all(
    [false, true, true, true].map(async (forLazyVim, part) => {
      const mine = left
        .filter(({ d }) => usesLazyVim(d) === forLazyVim)
        .filter((_, n) => !forLazyVim || n % 3 === part - 1);
      if (mine.length === 0) return;
      const results = await neovim<Result[]>("scripts/drills/oracle.lua", {
        input: mine.map(({ d }) => d),
        lazyvim: forLazyVim,
        env: { DRILLS_SCROLL: String(HALF_PAGE) },
        timeout: 60_000,
      });
      mine.forEach(({ d, i }, n) => {
        const goal = goalOf(d, results[n]!);
        if (goal) out[i] = { goal, cursor: results[n]!.start };
      });
    }),
  );
  return out;
}

const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: "error" });
await server.listen();
const url = `${server.resolvedUrls!.local[0]}tests/harness/index.html`;
const browser = await chromium.launch({ channel: "chrome" });
/** Plays every drill in Chrome. Returns what went wrong with each, or null. */
async function inChrome(all: Drill[]) {
  const problems: (string | null)[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: 6 }, async () => {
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
}

const found = await goals(drafts);
const candidates = drafts.flatMap(({ watch, ...draft }, i): Drill[] =>
  found[i] ? [{ id: "", par: tokens(draft.keys).length, ...draft, ...found[i] }] : [],
);
const problems = await inChrome(candidates);

const kept: Drill[] = [];
let failed = false;
for (const lesson of lessons) {
  const mine = candidates
    .map((drill, i) => ({ drill, problem: problems[i] }))
    .filter((x) => x.drill.lessonId === lesson.id);
  const all = once(mine.map((x) => x.drill));
  // A lesson about commands has one drill for each, and no other code would make a new one.
  const wanted = all.every((d) => d.goal.kind === "command") ? all.length : WANTED;
  const good = once(mine.filter((x) => !x.problem).map((x) => x.drill)).slice(0, wanted);
  const bad = mine.filter((x) => x.problem);
  if (bad.length)
    console.log(
      `${lesson.id}: left out ${bad.length} of ${mine.length}. First: ${bad[0]!.problem!.slice(0, process.argv.includes("--long") ? 2000 : 160)}`,
    );
  if (good.length < wanted) {
    failed = true;
    console.error(`${lesson.id}: only ${good.length} drills work, ${wanted} needed`);
  }
  kept.push(...good.map((drill, i) => ({ ...drill, id: `${lesson.id}-${i + 1}` })));
}
if (failed) process.exit(1);

/** Shorter keys worth checking for each drill, shortest first. */
async function shorter(all: Drill[]): Promise<string[][]> {
  const PARTS = 6;
  const out: string[][] = all.map(({ goal, par, doc, cursor, keys, lessonId, setup }) => {
    if (goal.kind === "command") {
      const commands = commandsFor({ lessonId });
      return Object.keys(commands).filter((other) => commands[other] === goal.name && tokens(other).length < par);
    }
    // The search only knows the text and the cursor, so try what the setup left behind here.
    if (setup)
      return ["<C-o>", "<C-i>", "2<C-o>", "``", "''", "@a", "p", "P", "."].filter(
        (other) => tokens(other).length < par,
      );
    // The search knows Vim's text objects only, so try LazyVim's without "next" or "last" here.
    const aside = keys.match(/^([dcyv][ia])[nl].(.*)$/s);
    if (aside) return OBJECTS.map((id) => aside[1]! + id + aside[2]!);
    if (goal.kind !== "cursor" || !lessonById.get(lessonId)!.course) return [];
    const letter = doc.slice(goal.pos, goal.pos + 1).toLowerCase();
    const label = flash(doc, cursor, letter).labels.get(goal.pos);
    return label && par > 3 ? [`s${letter}${label}`] : [];
  });
  const plain = all
    .map((drill, i) => ({ ...drill, i, lazyvim: usesLazyVim(drill) }))
    .filter((d) => ["cursor", "text", "select", "mark"].includes(d.goal.kind));
  const parts = await Promise.all(
    Array.from({ length: PARTS }, (_, part) =>
      neovim<Record<string, string[]>>("scripts/drills/best.lua", {
        input: plain,
        env: { BEST_PART: String(part), BEST_PARTS: String(PARTS) },
        timeout: 90_000,
      }),
    ),
  );
  for (const part of parts) for (const [n, keys] of Object.entries(part)) out[plain[Number(n) - 1]!.i]!.push(...keys);
  return out.map((list) => list.toSorted((a, b) => tokens(a).length - tokens(b).length));
}

const offers = (await shorter(kept)).flatMap((list, i) =>
  list.map((keys) => ({ i, drill: { ...kept[i]!, keys, par: tokens(keys).length } })),
);
const watchOf = (goal: Goal) =>
  goal.kind === "register"
    ? `"${goal.name}`
    : goal.kind === "mark"
      ? `'${goal.name}`
      : goal.kind === "view"
        ? "view"
        : undefined;
const reached = await goals(
  offers.map(({ drill }) => {
    const watch = watchOf(drill.goal);
    return watch ? { ...drill, watch } : drill;
  }),
);
// Chrome plays the shortest offer for each drill first, and the next one only where that fails.
for (let left = offers.filter((o, n) => isDeepStrictEqual(reached[n]?.goal, o.drill.goal)); left.length > 0;) {
  const now = [...new Map(left.toReversed().map((o) => [o.i, o])).values()];
  const wrong = await inChrome(now.map((o) => o.drill));
  now.forEach(({ i, drill }, n) => {
    if (!wrong[n]) kept[i]!.best = drill.keys;
  });
  left = left.filter((o) => !now.includes(o) && !kept[o.i]!.best);
}
await browser.close();
await server.close();

writeFileSync("src/data/drills.json", `[\n${kept.map((d) => JSON.stringify(d)).join(",\n")}\n]\n`);
console.log(
  `Wrote ${kept.length} drills for ${lessons.length} lessons. ${kept.filter((d) => d.best).length} have a shorter solution than the lesson's.`,
);
