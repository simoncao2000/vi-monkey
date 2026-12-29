import keymap from "../../data/lazyvim.json" with { type: "json" };
import { tokens } from "../../keys.ts";
import { sceneOf } from "../../terminal/scenes.ts";
import { screenId } from "../../terminal/screens.ts";
import type { Lab, StartExercise } from "../lab.ts";
import { startNeovim, type Neovim } from "./neovim.ts";
import { tasks } from "./tasks.ts";

const keysOfAll = {
  main: Object.keys(keymap.keys),
  tree: Object.keys(keymap.panels.tree),
  picker: Object.keys(keymap.panels.picker),
};
type Window = keyof typeof keysOfAll;

/** A Neovim that waits for the next exercise or lab, so that one starts at once. */
let spare: Neovim | undefined;
function closeSpare() {
  spare?.stop();
  spare = undefined;
}
/** Starts the spare one, and resolves when it is ready. It closes when the signal says that nothing follows. */
export async function warmUp(signal: AbortSignal) {
  if (signal.aborted) return;
  const neovim = (spare ??= startNeovim());
  signal.addEventListener("abort", closeSpare);
  try {
    await neovim.ready;
  } catch (error) {
    // One that failed is no use. The next start tries again.
    if (spare === neovim) closeSpare();
    throw error;
  }
}
function takeNeovim() {
  const neovim = spare ?? startNeovim();
  spare = undefined;
  return neovim;
}

/** Goes to where the exercise starts. Windows open and lists fill in steps, so each step waits for the last one. */
async function prepare(neovim: Neovim, id: string) {
  for (const step of [sceneOf(id).before ?? []].flat()) {
    for (const key of tokens(step)) neovim.press(key);
    do await neovim.still(80, 1500);
    while (await neovim.lua(`return require("lab.commands").searching()`));
  }
}

export const startExercise: StartExercise = async (id, events, signal) => {
  const neovim = takeNeovim();
  await neovim.ready;
  await neovim.still(30, 500);
  await prepare(neovim, id);
  neovim.heard.ran = (window, keys) => events.ran?.(screenId(window as Window, keys));
  await neovim.lua(`require("lab.commands").watch(...)`, keysOfAll);
  neovim.show(events);
  // If it fails, the next exercise finds out.
  warmUp(signal).catch(() => {});
  return neovim;
};

/** The real LazyVim. A goal is a Lua expression, and can use the functions in nvim/lua/lab/goals.lua. */
export const lab: Lab<string> = {
  tasks,
  warmUp,
  async start(events) {
    const neovim = takeNeovim();
    await neovim.ready;
    neovim.show(events);
    return {
      press: neovim.press,
      meets: async (goal) => (await neovim.lua(`return (require("lab.goals").check(...))`, goal)) === true,
      stop: () => neovim.stop(),
    };
  },
};
