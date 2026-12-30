// Finds solutions with fewer keys than the lesson's own.
import { isDeepStrictEqual } from "node:util";
import { tokens } from "../../src/keys.ts";
import { lessonById } from "../../src/lessons/index.ts";
import type { Drill, Goal } from "../../src/lessons/types.ts";
import { flash } from "../../src/vim/flash.ts";
import { OBJECTS } from "../../src/vim/objects.ts";
import { usesLazyVim } from "./draft-drills.ts";
import { findGoals, type CommandsFor } from "./find-goals.ts";
import type { Chrome } from "./play-in-chrome.ts";
import { neovim } from "./run-in-neovim.ts";

const PARTS = 6;
/** What a setup may leave behind to use: places to go back to, a macro, a register and a change to repeat. */
const AFTER_SETUP = ["<C-o>", "<C-i>", "2<C-o>", "``", "''", "@a", "p", "P", "."];

/** The keys that the search in Neovim does not know: it has only the text, the cursor and Vim's own commands. */
function unknownToSearch({ goal, par, doc, cursor, keys, lessonId, setup }: Drill, commandsFor: CommandsFor): string[] {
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

/** Keys worth checking for each drill, shortest first. */
async function candidatesFor(all: Drill[], commandsFor: CommandsFor): Promise<string[][]> {
  const out = all.map((drill) => unknownToSearch(drill, commandsFor));
  const plain = all
    .map((drill, i) => ({ ...drill, i, lazyvim: usesLazyVim(drill) }))
    .filter((d) => ["cursor", "text", "select", "mark"].includes(d.goal.kind));
  const parts = await Promise.all(
    Array.from({ length: PARTS }, (_, part) =>
      neovim<Record<string, string[]>>("generators/drills/find-shorter-keys.lua", {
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

/** Gives each drill its shortest keys, if they are shorter than its own and work in Neovim and in Chrome. */
export async function addShorterKeys(drills: Drill[], commandsFor: CommandsFor, chrome: Chrome) {
  const offers = (await candidatesFor(drills, commandsFor)).flatMap((list, i) =>
    list.map((keys) => ({ i, drill: { ...drills[i]!, keys, par: tokens(keys).length } })),
  );
  const reached = await findGoals(
    offers.map(({ drill }) => {
      const watch = watchOf(drill.goal);
      return watch ? { ...drill, watch } : drill;
    }),
    commandsFor,
  );
  // Chrome plays the shortest offer for each drill first, and the next one only where that fails.
  for (let left = offers.filter((o, n) => isDeepStrictEqual(reached[n]?.goal, o.drill.goal)); left.length > 0;) {
    const now = [...new Map(left.toReversed().map((o) => [o.i, o])).values()];
    const wrong = await chrome.playAll(now.map((o) => o.drill));
    now.forEach(({ i, drill }, n) => {
      if (!wrong[n]) drills[i]!.best = drill.keys;
    });
    left = left.filter((o) => !now.includes(o) && !drills[o.i]!.best);
  }
}
