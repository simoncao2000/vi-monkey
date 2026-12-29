import type { Lab } from "../lab.ts";
import { startNeovim } from "./neovim.ts";
import { tasks } from "./tasks.ts";

/** The real LazyVim. A goal is a Lua expression, and can use the functions in nvim/lua/lab/goals.lua. */
export const lab: Lab<string> = {
  tasks,
  async start(draw, ended) {
    const neovim = startNeovim(draw, ended);
    await neovim.ready;
    return {
      press: (key) => neovim.input(key === "<" ? "<lt>" : key),
      meets: async (goal) =>
        (await neovim.lua(`return (require("lab.goals").check(${JSON.stringify(goal)}))`)) === true,
      stop: neovim.stop,
    };
  },
};
