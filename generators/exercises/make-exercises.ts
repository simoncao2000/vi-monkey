// Writes src/data/lazyvim.json, src/data/tmux.json and src/data/exercises.json, `pnpm make:exercises`.
// Neovim decides what each exercise has to reach. Then Chrome must reach it with the same keys.
import { writeFileSync } from "node:fs";
import { FILE_KEYS } from "../../src/data/file-keys.ts";
import { tokens } from "../../src/keys.ts";
import { lessonById, lessons } from "../../src/lessons/index.ts";
import type { Exercise, Lesson } from "../../src/lessons/types.ts";
import { once } from "../../src/practice/progress.ts";
import { exportKeys } from "../keymaps/read-lazyvim-keys.ts";
import { exportTmuxKeys } from "../keymaps/read-tmux-keys.ts";
import { draftExercises, usesLazyVim, WANTED } from "./draft-exercises.ts";
import { findGoals, type CommandsFor } from "./find-goals.ts";
import { addShorterKeys } from "./find-shorter-keys.ts";
import { makeExams } from "./make-exams.ts";
import { openChrome } from "./play-in-chrome.ts";
import { neovim } from "./run-in-neovim.ts";

/** The longest report of a problem. */
const REPORT = process.argv.includes("--long") ? 2000 : 160;

const [lazyvim, fileProblems] = await Promise.all([
  exportKeys(),
  neovim<string[]>("generators/exercises/check-file-keys.lua", { input: FILE_KEYS }),
]);
if (fileProblems.length) throw new Error(`Neovim disagrees with src/data/file-keys.ts: ${fileProblems.join(", ")}`);
const panels = { ...lazyvim.panels, ...exportTmuxKeys() };
const commandsFor: CommandsFor = (lessonId) => {
  const { panel } = lessonById.get(lessonId)!;
  return panel ? panels[panel] : usesLazyVim({ lessonId }) ? lazyvim.keys : FILE_KEYS;
};

const chrome = await openChrome();
const drafts = draftExercises();
const goals = await findGoals(drafts, commandsFor);
const candidates = drafts.flatMap(({ watch, ...draft }, i): Exercise[] =>
  goals[i] ? [{ id: "", par: tokens(draft.keys).length, ...draft, ...goals[i] }] : [],
);
const problems = await chrome.playAll(candidates);

/** The exercises of a lesson that work, or as many as it needs. */
function choose({ id: lessonId }: Lesson): Exercise[] {
  const mine = candidates
    .map((exercise, i) => ({ exercise, problem: problems[i] }))
    .filter(({ exercise }) => exercise.lessonId === lessonId);
  const all = once(mine.map(({ exercise }) => exercise));
  // A lesson about commands has one exercise for each, and no other code would make a new one.
  const wanted = all.every((d) => d.goal.kind === "command") ? all.length : WANTED;
  const good = once(mine.filter(({ problem }) => !problem).map(({ exercise }) => exercise)).slice(0, wanted);
  const bad = mine.filter(({ problem }) => problem);
  if (bad.length)
    console.log(`${lessonId}: left out ${bad.length} of ${mine.length}. First: ${bad[0]!.problem!.slice(0, REPORT)}`);
  if (good.length < wanted) {
    process.exitCode = 1;
    console.error(`${lessonId}: only ${good.length} exercises work, ${wanted} needed`);
  }
  return good.map((exercise, i) => ({ ...exercise, id: `${lessonId}-${i + 1}` }));
}

const kept = lessons.flatMap(choose);
if (process.exitCode) process.exit();

await addShorterKeys(kept, commandsFor, chrome);
try {
  await makeExams(commandsFor, chrome);
} finally {
  await chrome.close();
}

writeFileSync("src/data/exercises.json", `[\n${kept.map((d) => JSON.stringify(d)).join(",\n")}\n]\n`);
console.log(
  `Wrote ${kept.length} exercises for ${lessons.length} lessons. ${kept.filter((d) => d.best).length} have a shorter solution than the lesson's.`,
);
