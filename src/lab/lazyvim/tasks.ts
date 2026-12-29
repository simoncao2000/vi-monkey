import type { Task } from "../lab.ts";

/**
 * What to try in the LazyVim lab, in this order. To add a task, add a line. Its goal is a Lua expression that is true
 * when the task is done. It can use the functions in nvim/lua/lab/goals.lua. A task must also work right after a start,
 * because the reader can start over at any time.
 */
export const tasks: Task<string>[] = [
  { prompt: "Open the file tree", hint: "`space` `e`", goal: `picker("explorer")` },
  { prompt: "Open tax.ts from the tree", hint: "`j` and `k` move, `enter` opens", goal: `file() == "src/tax.ts"` },
  { prompt: "Go back to cart.ts", hint: "`H` goes to the open file on the left", goal: `file() == "src/cart.ts"` },
  {
    prompt: "Find header.tsx by its name",
    hint: "`space` `space`, type a part of the name, then `enter`",
    goal: `file() == "src/views/header.tsx"`,
  },
  {
    prompt: "Search the whole project for TODO, and go to it",
    hint: "`space` `/`, type TODO, then `enter`",
    goal: `line():find("TODO")`,
  },
  { prompt: "Open a second window on the right", hint: "`space` `|`", goal: `windows() == 2` },
  {
    prompt: "Go to the window on the left",
    hint: "`ctrl+h`, once there are two windows",
    goal: `windows() == 2 and in_first_window()`,
  },
  { prompt: "Close one of the two windows", hint: "`space` `w` `d`", goal: `windows() == 1` },
  {
    prompt: "Jump to the word RATE",
    hint: "`s`, type RA, then the letter that shows up next to the word",
    goal: `vim.fn.expand("<cword>") == "RATE"`,
  },
  { prompt: "Turn this line into a comment", hint: "`g` `c` `c`", goal: `line():find("^%s*//")` },
  {
    prompt: "Change anything, then save the file",
    hint: "`x` deletes a letter, `ctrl+s` saves",
    goal: `not vim.bo.modified and file() ~= ""`,
  },
  {
    prompt: "Make a new file, notes.md, in the tree",
    hint: "In the tree, `a`, the name and `enter`. `space` `e` opens and closes the tree",
    goal: `exists("notes.md")`,
  },
  { prompt: "Pick from the files that are open", hint: "`space` `,`", goal: `picker("buffers")` },
  { prompt: "Close cart.ts", hint: "Go to it, then `space` `b` `d`", goal: `not open("src/cart.ts")` },
  { prompt: "Look up any key in the list of keymaps", hint: "`space` `s` `k`", goal: `picker("keymaps")` },
];
