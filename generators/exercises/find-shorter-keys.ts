// Finds solutions with fewer keys than the lesson's own.
import { isDeepStrictEqual } from "node:util";
import { tokens } from "../../src/keys.ts";
import { lessonById } from "../../src/lessons/index.ts";
import type { Exercise, Goal } from "../../src/lessons/types.ts";
import { flash } from "../../src/vim/flash.ts";
import { OBJECTS } from "../../src/vim/objects.ts";
import { usesLazyVim } from "./draft-exercises.ts";
import { findGoals, type CommandsFor } from "./find-goals.ts";
import type { Chrome } from "./play-in-chrome.ts";
import { neovim } from "./run-in-neovim.ts";

const PARTS = 6;
/** What a setup may leave behind to use: places to go back to, a macro, a register and a change to repeat. */
const AFTER_SETUP = ["<C-o>", "<C-i>", "2<C-o>", "``", "''", "@a", "p", "P", "."];

/** The keys that the search in Neovim does not know: it has only the text, the cursor and Vim's own commands. */
function unknownToSearch(
  { goal, par, doc, cursor, keys, lessonId, setup }: Exercise,
  commandsFor: CommandsFor,
): string[] {
  const isShorter = (other: string) => tokens(other).length < par;
  if (goal.kind === "command") {
    const commands = commandsFor(lessonId);
    return Object.keys(commands).filter((other) => commands[other] === goal.name && isShorter(other));
  }
  if (setup) return AFTER_SETUP.filter(isShorter);
  // LazyVim's text objects, without their "next" or "last".
  const aside = keys.match(/^([dcyv][ia])[nl].(.*)$/s);
  if (aside) return OBJECTS.map((id) => aside[1]! + id + aside[2]!);
  if (goal.kind !== "cursor" || !lessonById.get(lessonId)!.course) return [];
  const letter = doc.slice(goal.pos, goal.pos + 1).toLowerCase();
  const label = flash(doc, cursor, letter).labels.get(goal.pos);
  return label && par > 3 ? [`s${letter}${label}`] : [];
}

/** Keys worth checking for each exercise, shortest first. */
async function candidatesFor(all: Exercise[], commandsFor: CommandsFor): Promise<string[][]> {
  const out = all.map((exercise) => unknownToSearch(exercise, commandsFor));
  const plain = all
    .map((exercise, i) => ({ ...exercise, i, lazyvim: usesLazyVim(exercise) }))
    .filter((d) => ["cursor", "text", "select", "mark"].includes(d.goal.kind));
  const parts = await Promise.all(
    Array.from({ length: PARTS }, (_, part) =>
      neovim<Record<string, string[]>>("generators/exercises/find-shorter-keys.lua", {
        input: plain,
        env: { BEST_PART: String(part), BEST_PARTS: String(PARTS) },
        timeout: 90_000,
      }),
    ),
  );
  for (const part of parts) for (const [n, keys] of Object.entries(part)) out[plain[Number(n) - 1]!.i]!.push(...keys);
  return out.map((list) => list.toSorted((a, b) => tokens(a).length - tokens(b).length));
}

/** What to look at after the keys, if it is not the text or the cursor. */
function watchOf(goal: Goal) {
  if (goal.kind === "register") return `"${goal.name}`;
  if (goal.kind === "mark") return `'${goal.name}`;
  return goal.kind === "view" ? "view" : undefined;
}

/** Gives each exercise its shortest keys, if they are shorter than its own and work in Neovim and in Chrome. */
export async function addShorterKeys(exercises: Exercise[], commandsFor: CommandsFor, chrome: Chrome) {
  const offers = (await candidatesFor(exercises, commandsFor)).flatMap((list, i) =>
    list.map((keys) => ({ i, exercise: { ...exercises[i]!, keys, par: tokens(keys).length } })),
  );
  const reached = await findGoals(
    offers.map(({ exercise }) => {
      const watch = watchOf(exercise.goal);
      return watch ? { ...exercise, watch } : exercise;
    }),
    commandsFor,
  );
  // Chrome plays the shortest offer for each exercise first, and the next one only where that fails.
  for (let left = offers.filter((o, n) => isDeepStrictEqual(reached[n]?.goal, o.exercise.goal)); left.length > 0;) {
    const now = [...new Map(left.toReversed().map((o) => [o.i, o])).values()];
    const wrong = await chrome.playAll(now.map((o) => o.exercise));
    now.forEach(({ i, exercise }, n) => {
      if (!wrong[n]) exercises[i]!.best = exercise.keys;
    });
    left = left.filter((o) => !now.includes(o) && !exercises[o.i]!.best);
  }
}
