import type { Task } from "../lab.ts";

/**
 * A day at work in the LazyVim lab, in this order. It starts in src/cart.ts of the project in src/lab/project.ts. To add a
 * task, add a line. Its goal is a Lua expression that is true when the task is done. It can use the functions in
 * nvim/lua/lab/goals.lua. A task must also work right after a start, because the reader can start over at any time.
 */
export const tasks: Task<string>[] = [
  {
    prompt: "Customers cannot check out. Jump to the error in this file",
    hint: "`]` `e`",
    goal: `line():find("save%(user")`,
  },
  {
    prompt: "Fix the name, then save the file",
    hint: "`c` `i` `w` on the name, type price, `esc`, then `ctrl+s`",
    goal: `saved("src/cart.ts"):find("save%(user, price%)")`,
  },
  {
    prompt: "Someone left a FIX note. Find it among the to-dos of the project",
    hint: "`space` `s` `t` lists them. `ctrl+j` goes down, `enter` opens",
    goal: `line():find("FIX:")`,
  },
  {
    prompt: "The tax has changed. Search the project for the old rate, 0.25, and go to it",
    hint: "`space` `/`, type 0.25, then `enter`",
    goal: `line():find("tax%(sum, 0")`,
  },
  {
    prompt: "Make it 0.27, and save",
    hint: "`f` `5` goes to the 5, `r` `7` replaces it, `ctrl+s` saves",
    goal: `saved("src/tax.ts"):find("0.27", 1, true)`,
  },
  {
    prompt: "Show cart.ts next to tax.ts, to compare them",
    hint: "`space` `|` opens a second window. `H` and `L` go through the open files",
    goal: `shows("src/cart.ts") and shows("src/tax.ts")`,
  },
  { prompt: "Close one of the two windows", hint: "`space` `w` `d`", goal: `windows() == 1` },
  {
    prompt: "Find the page that shows the cart, cart-page.tsx, by its name",
    hint: "`space` `space`, type page, then `enter`",
    goal: `file() == "src/views/cart-page.tsx"`,
  },
  {
    prompt: "The page needs a footer. Make footer.tsx next to it, in the file tree",
    hint: "`space` `e`, then `a`, type footer.tsx and `enter`",
    goal: `exists("src/views/footer.tsx")`,
  },
  {
    prompt: "Open the new file, write a line in it, and save",
    hint: "`enter` in the tree opens a file. `i` starts to type, `esc` stops, `ctrl+s` saves",
    goal: `saved("src/views/footer.tsx"):find("%S")`,
  },
  {
    prompt: "Go to main.ts and turn its last line into a comment",
    hint: "`space` `space`, type main, `enter`, then `G` and `g` `c` `c`",
    goal: `file() == "src/main.ts" and line():find("^%s*// ?console")`,
  },
  {
    prompt: "Undo that. The line is still needed",
    hint: "`u`",
    goal: `file() == "src/main.ts" and line():find("^console")`,
  },
  { prompt: "Tidy up. Close every file but this one", hint: "`space` `b` `o`", goal: `open_files() == 1` },
  {
    prompt: "Forgot a key? Open the list of all keymaps",
    hint: "`space` `s` `k`",
    goal: `picker("keymaps")`,
  },
];
