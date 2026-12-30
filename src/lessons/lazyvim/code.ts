import { command, commandOn } from "../commands.ts";
import { lazyvimChapter } from "./kit.ts";

export const jumps = [
  command("gd", 'Go to the definition of "NAME"'),
  command("gr", 'List all the uses of "NAME"'),
  command("K", 'Show the documentation for "NAME"'),
  command("gI", 'Go to the implementation of "NAME"'),
  commandOn("cart")("gy", 'Go to the type definition of "NAME"'),
  command(" ss", "Search the functions and other names in this file"),
];

export const problems = [
  command("]d", "Go to the next problem"),
  command("[d", "Go to the previous problem"),
  command("]e", "Go to the next error and skip the warnings"),
  command(" cd", "Show the full message for the problem on this line"),
  command(" xx", "List all the problems in the project"),
];

export const change = [
  command(" cr", 'Rename "NAME" everywhere'),
  command(" ca", "Show the code actions"),
  command(" cf", "Format this file"),
  command(" co", "Organize the imports"),
];

export const code = lazyvimChapter("Code", [
  {
    id: "jump",
    title: "Jump around code",
    keys: "gd gr K",
    intro:
      "LazyVim can take you from a name to the code that defines it. Put the cursor on the name and press `gd`. To come back, press `ctrl+o`.\n\n`gr` lists all the places where the name is used, and `K` shows its documentation. For this, LazyVim uses a language server, which is a program that understands your code. You need one for each language you work in.",
    table: [
      ["g d", "go to the definition"],
      ["g r", "list all the uses"],
      ["K", "show the documentation"],
      ["g I", "go to the implementation"],
      ["g y", "go to the definition of the type"],
      ["space s s", "search the functions and other names in this file"],
    ],
    families: jumps,
  },
  {
    id: "problems",
    title: "Find problems",
    keys: "]d [d",
    intro:
      "LazyVim marks the lines that have a problem. Press `]d` to go to the next problem, and `[d` to go to the previous one. To go only to errors, use `]e`.\n\nIn LazyVim, `]` means next and `[` means previous. You will see these two keys again in other lessons.",
    table: [
      ["] d", "go to the next problem"],
      ["[ d", "go to the previous problem"],
      ["] e", "go to the next error"],
      ["space c d", "show the message for this line"],
      ["space x x", "list all the problems"],
    ],
    families: problems,
  },
  {
    id: "change",
    title: "Rename and fix",
    keys: "space c",
    intro:
      "Commands that start with `space` `c` change your code. For example, to rename a variable, put the cursor on it and press `space` `c` `r`. LazyVim changes the name in every file that uses it.\n\n`space` `c` `a` shows a list of fixes for the code under the cursor. These are called code actions.",
    table: [
      ["space c r", "rename the name under the cursor"],
      ["space c a", "show the code actions"],
      ["space c f", "format the file"],
      ["space c o", "organize the imports"],
    ],
    families: change,
  },
]);
