// Finds what each exercise has to reach.
import type { Exercise, Goal } from "../../src/lessons/types.ts";
import { usesLazyVim, type Played } from "./draft-exercises.ts";
import { neovim } from "./run-in-neovim.ts";

const HALF_PAGE = 7; // half of ROWS in src/vim/editor.ts

/**
 * What Neovim answers. `start` is where the exercise begins, after its setup, or -1 when the setup changed the text.
 */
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
/** The commands that a lesson can use, by their keys. */
export type CommandsFor = (lessonId: string) => Record<string, string>;
export type Found = Pick<Exercise, "goal" | "cursor"> | null;

/** For exercises that change neither the text nor the cursor: where the screen is, a mark, or a register. */
function watchedGoal(name: string, { top, mark, register }: Result): Goal | null {
  if (top !== undefined) return { kind: "view", top };
  if (mark !== undefined) return { kind: "mark", name, pos: mark };
  return register ? { kind: "register", name, text: register } : null;
}

function selection({ doc, cursor, other, mode }: Result): Goal {
  const [from, to] = [Math.min(cursor, other), Math.max(cursor, other)];
  if (mode === "v") return { kind: "select", mode: "visual", from, to };
  const end = doc.indexOf("\n", to);
  return {
    kind: "select",
    mode: "line",
    from: doc.lastIndexOf("\n", from - 1) + 1,
    to: (end < 0 ? doc.length : end) - 1,
  };
}

function goalOf(draft: Played, result: Result): Goal | null {
  const { doc, cursor, mode, start } = result;
  if (start < 0) return null;
  if (draft.watch) return doc === draft.doc && mode === "n" ? watchedGoal(draft.watch[1]!, result) : null;
  if (mode === "v" || mode === "V") return selection(result);
  if (doc !== draft.doc) return { kind: "text", doc };
  return cursor === start ? null : { kind: "cursor", pos: cursor };
}

/** What each set of keys leads to, and from where: the command lists know their keys, and Neovim plays the rest. */
export async function findGoals(all: Played[], commandsFor: CommandsFor): Promise<Found[]> {
  const out = all.map((d): Found => {
    const name = commandsFor(d.lessonId)[d.keys];
    return name ? { goal: { kind: "command", name }, cursor: d.cursor } : null;
  });
  const left = all.map((d, i) => ({ d, i })).filter((_, i) => !out[i]);
  // LazyVim takes about 60 ms per exercise, so it gets three Neovims.
  await Promise.all(
    [false, true, true, true].map(async (forLazyVim, part) => {
      const mine = left
        .filter(({ d }) => usesLazyVim(d) === forLazyVim)
        .filter((_, n) => !forLazyVim || n % 3 === part - 1);
      if (mine.length === 0) return;
      const results = await neovim<Result[]>("generators/exercises/play-drafts.lua", {
        input: mine.map(({ d }) => d),
        lazyvim: forLazyVim,
        env: { EXERCISES_SCROLL: String(HALF_PAGE) },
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
