import { writeFileSync } from "node:fs";
import { tokens } from "../../src/keys.ts";
import { chapters } from "../../src/lessons/chapters.ts";
import { lazyvimExams } from "../../src/lessons/exams/lazyvim.ts";
import { tmuxExams } from "../../src/lessons/exams/tmux.ts";
import { vimExams } from "../../src/lessons/exams/vim.ts";
import type { Exercise } from "../../src/lessons/types.ts";
import { findGoals, type CommandsFor } from "./find-goals.ts";
import { addShorterKeys } from "./find-shorter-keys.ts";
import type { Chrome } from "./play-in-chrome.ts";

const questions = { vim: vimExams, lazyvim: lazyvimExams, tmux: tmuxExams };

/** A missing goal or a disagreement with Chrome makes the whole exam invalid. */
export async function makeExams(commandsFor: CommandsFor, chrome: Chrome) {
  const drafts = chapters.flatMap(({ id, section, course }) =>
    questions[course][section]!.map(({ setup, ...q }, i) => ({
      ...q,
      id: `${id}-${i + 1}`,
      exam: id,
      ...(setup && { setup: { keys: setup, cursor: q.cursor } }),
    })),
  );
  const goals = await findGoals(drafts, commandsFor);
  const exams: Record<string, Exercise[]> = {};
  const all = drafts.map(({ watch, exam, ...draft }, i) => {
    const found = goals[i];
    if (!found) throw new Error(`${draft.id}: "${draft.prompt}" has no goal`);
    const exercise = { ...draft, ...found, par: tokens(draft.keys).length };
    (exams[exam] ??= []).push(exercise);
    return exercise;
  });
  const problems = await chrome.playAll(all);
  problems.forEach((problem, i) => {
    if (problem) throw new Error(`${all[i]!.id}: ${problem}`);
  });
  await addShorterKeys(all, commandsFor, chrome);
  const groups = Object.entries(exams).map(
    ([id, group]) => `"${id}": [\n${group.map((d) => JSON.stringify(d)).join(",\n")}\n]`,
  );
  writeFileSync("src/data/exams.json", `{\n${groups.join(",\n")}\n}\n`);
  console.log(`Wrote ${all.length} questions for ${groups.length} exams.`);
}
