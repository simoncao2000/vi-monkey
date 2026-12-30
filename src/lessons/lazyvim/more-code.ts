import { command, commandOn } from "../commands.ts";
import { lazyvimChapter } from "./kit.ts";

const MENU = "https://cmp.saghen.dev/configuration/keymap";

const TROUBLE = "https://github.com/folke/trouble.nvim";

const menu = commandOn("items");

export const moreCode = lazyvimChapter("More code", [
  {
    id: "jump-more",
    title: "Follow the code further",
    keys: "]] gai",
    intro:
      "Put the cursor on a name and press `]]` to go to the next place where this file uses it. `[[` goes to the previous place.\n\nYou can also follow function calls. `gai` lists the functions that call this one. `gao` lists the functions that this one calls.",
    table: [
      ["] ]", "go to the next use of this name"],
      ["[ [", "go to the previous use of this name"],
      ["g a i", "list what calls this function"],
      ["g a o", "list what this function calls"],
      ["g D", "go to the declaration"],
      ["g K", "show the parameters of the function"],
      ["space s S", "search the names in the whole project"],
    ],
    families: [
      command("]]", 'Go to the next use of "NAME" in this file'),
      command("[[", 'Go to the previous use of "NAME" in this file'),
      command("gai", 'List what calls "NAME"'),
      command("gao", 'List what "NAME" calls'),
      command("gD", 'Go to the declaration of "NAME"'),
      command("gK", "Show the parameters this call takes"),
      command(" sS", "Search the names in the whole project"),
    ],
  },
  {
    id: "problem-lists",
    title: "Errors and warnings",
    keys: "]w [e",
    intro:
      "You know that `]d` goes to the next problem of any kind. If there are too many, use `]e` to go only to errors, or `]w` to go only to warnings.\n\nYou can also list the problems. The commands with a capital letter only list the problems in this file.",
    table: [
      ["[ e", "go to the previous error"],
      ["] w [ w", "go to the next, previous warning"],
      ["space s d", "search all the problems"],
      ["space s D", "search the problems in this file"],
      ["space x X", "list the problems in this file"],
    ],
    families: [
      command("[e", "Go to the previous error and skip the warnings"),
      command("]w", "Go to the next warning"),
      command("[w", "Go to the previous warning"),
      command(" sd", "Search all the problems in the project"),
      command(" sD", "Search the problems in this file"),
      command(" xX", "List the problems in this file"),
    ],
  },
  {
    id: "lists",
    title: "Lists that stay open",
    keys: "space x",
    source: TROUBLE,
    intro:
      "The quickfix list is a list of places in your code, such as search results. Press `]q` to go to the next place in the list, and `[q` to go to the previous one. A location list is the same, but it belongs to one window.\n\nYou can open these lists in Trouble, a plugin that groups the places by file. The commands with a capital letter do that.",
    table: [
      ["] q [ q", "go to the next, previous place in the list"],
      ["space x q", "open the quickfix list"],
      ["space x l", "open the location list"],
      ["space x Q", "open the quickfix list in Trouble"],
      ["space x L", "open the location list in Trouble"],
      ["space c s", "show the outline of this file"],
      ["space c S", "show the uses and definitions of this name"],
    ],
    families: [
      command("]q", "Go to the next item in the open list"),
      command("[q", "Go to the previous item in the open list"),
      command(" xq", "Open the quickfix list", true),
      command(" xl", "Open the location list", true),
      command(" xQ", "Open the quickfix list in Trouble"),
      command(" xL", "Open the location list in Trouble"),
      command(" cs", "Show the outline of this file on the side"),
      command(" cS", 'Show the uses and definitions of "NAME" on the side'),
    ],
  },
  {
    id: "todos",
    title: "To-do comments",
    keys: "]t",
    intro:
      "Many people write comments such as TODO or FIXME to mark work that is left. LazyVim highlights these comments. Press `]t` to go to the next one, and `[t` to go to the previous one.\n\nYou can also list them all. The commands with a capital `T` leave out the comments that are only notes.",
    table: [
      ["] t [ t", "go to the next, previous to-do comment"],
      ["space s t", "search all the to-do comments"],
      ["space s T", "search only TODO, FIX and FIXME"],
      ["space x t", "list all the to-do comments in Trouble"],
      ["space x T", "list only TODO, FIX and FIXME in Trouble"],
    ],
    families: [
      command("]t", "Go to the next to-do comment"),
      command("[t", "Go to the previous to-do comment"),
      command(" st", "Search every to-do comment, notes too"),
      command(" sT", "Search only the TODO, FIX and FIXME comments"),
      command(" xt", "List every to-do comment in Trouble"),
      command(" xT", "List only TODO, FIX and FIXME in Trouble"),
    ],
  },
  {
    id: "change-more",
    title: "More code actions",
    keys: "space c",
    intro:
      "These are more commands that change your code. They start with `space` `c`, and most of the ones with a capital letter work on the whole file.\n\nA codelens is an action that is shown inside your code, such as a link to run a test. Put the cursor on its line and press `space` `c` `c` to run it.",
    table: [
      ["space c R", "rename the file, and fix the imports"],
      ["space c A", "show the code actions for the whole file"],
      ["space c F", "format the code inside strings and Markdown"],
      ["space c c", "run the codelens on this line"],
      ["space c C", "refresh the codelenses"],
      ["space c l", "show the language servers"],
      ["space c m", "open Mason, which installs language tools"],
    ],
    families: [
      command(" cR", "Rename this file and update its imports"),
      command(" cA", "Show the code actions for the whole file"),
      command(" cF", "Format the code inside strings and Markdown"),
      command(" cc", "Run the codelens on this line"),
      command(" cC", "Refresh the codelenses"),
      command(" cl", "See which language servers are running"),
      command(" cm", "Open Mason"),
    ],
  },
  {
    id: "completion",
    title: "The completion menu",
    keys: "ctrl+y",
    source: MENU,
    panel: "menu",
    intro:
      "When you type in insert mode, LazyVim shows a menu with suggestions. The first one is already selected. Press `enter` or `ctrl+y` to use it. Press `ctrl+n` or `ctrl+p` to select another one.\n\nIf you want to start a new line while the menu is open, close it first with `ctrl+e`. If you don't, `enter` uses the suggestion.",
    table: [
      ["ctrl+y or enter", "use the selected suggestion"],
      ["ctrl+n", "go to the next suggestion"],
      ["ctrl+p", "go to the previous suggestion"],
      ["ctrl+e", "close the menu"],
      ["ctrl+f ctrl+b", "scroll the documentation down, up"],
      ["ctrl+k", "show the parameters of the function"],
    ],
    families: [
      menu("<C-y>", 'Take the suggestion "NAME"'),
      menu("<C-n>", "Go to the next suggestion"),
      menu("<C-p>", "Go to the previous suggestion"),
      menu("<C-e>", "Close the menu and keep what you typed"),
      menu("<C-f>", "Scroll the suggestion's docs down"),
      menu("<C-b>", "Scroll the suggestion's docs up"),
      menu("<C-k>", "Show the parameters of this function"),
    ],
  },
]);
