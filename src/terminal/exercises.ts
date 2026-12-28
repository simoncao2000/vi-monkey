// What to do in the LazyVim and the tmux sandbox.

/** `done` looks at the rows on screen, so any way of getting there counts. */
type Exercise = [task: string, keys: string, done: (rows: string[]) => boolean];
const some = (re: RegExp) => (rows: string[]) => rows.some((row) => re.test(row));
const none = (re: RegExp) => (rows: string[]) => !some(re)(rows);
/** The title of the open window. The menu after space also has the word. */
const EXPLORER = /─ Explorer ─/;
/** The file named in LazyVim's bar at the bottom. */
const inFile = (name: string) => (rows: string[]) =>
  rows.slice(-2).some((row) => /NORMAL/.test(row) && row.includes(`src/${name}`));
/** tmux's bar at the bottom. */
const bar = (re: RegExp) => (rows: string[]) => re.test(rows.at(-1)!);
const split = (rows: string[]) => rows.filter((row) => row.includes("│")).length > 5;

export const PROGRAMS: Record<"lazyvim" | "tmux", { name: string; id: string; exercises: Exercise[] }> = {
  lazyvim: {
    name: "LazyVim",
    id: "",
    exercises: [
      ["Open the file tree", "space e", some(EXPLORER)],
      ["Close the file tree again", "space e", none(EXPLORER)],
      ["Open main.ts by typing part of its name", "space space m a i n enter", inFile("main.ts")],
      ["Go back to cart.ts", "space b b", inFile("cart.ts")],
      [
        'Jump to the error and fix it: "prise" should be "price"',
        "] e c i w p r i c e esc",
        (rows) => inFile("cart.ts")(rows) && some(/save\(user, price\)/)(rows),
      ],
      ["Save the file", "ctrl+s", some(/written/)],
      [
        'Search the whole project for "total"',
        "space / t o t a l",
        (rows) => some(/─ Grep /)(rows) && some(/\.tsx?:\d+:\d+/)(rows),
      ],
      ["Leave the search, then look through every key LazyVim has", "esc esc space s k", some(/─ Keymaps ─/)],
    ],
  },
  tmux: {
    name: "tmux",
    id: "tmux ",
    exercises: [
      ["Split the window into left and right", "ctrl+b |", split],
      ["List the files in the new pane", "l s enter", some(/package\.json/)],
      ["Close this pane", "ctrl+b x y", (rows) => !split(rows)],
      ["Open a new window", "ctrl+b c", bar(/ 4:/)],
      ['Name the new window "notes"', "ctrl+b , ctrl+u n o t e s enter", bar(/ 4:notes/)],
      ["Go to the window where the server runs", "ctrl+b 2", bar(/ 2:server\*/)],
      ["Open copy mode, to scroll back", "ctrl+b [", some(/\[\d+\/\d+\]/)],
      ['Leave copy mode, then go to the session "blog"', "q ctrl+b )", bar(/^\[blog\]/)],
      ["Leave tmux, with everything still running", "ctrl+b d", some(/\[detached/)],
      ['Come back to the session "shop"', "t m u x space a space - t space s h o p enter", bar(/^\[shop\]/)],
    ],
  },
};
