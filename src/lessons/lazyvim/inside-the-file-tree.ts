import { command, commandOn } from "../commands.ts";
import { lazyvimChapter } from "./kit.ts";

const EXPLORER = "https://github.com/folke/snacks.nvim/blob/main/docs/explorer.md";

const onFile = commandOn("cart.ts");

const onFolder = commandOn("api");

export const insideTheFileTree = lazyvimChapter("Inside the file tree", [
  {
    id: "tree",
    title: "Change files in the tree",
    keys: "a r d",
    source: EXPLORER,
    panel: "tree",
    intro:
      "Press `space` `e` to open the file tree. In the tree, you use single letters to change the file under the cursor. For example, `a` adds a file, `r` renames a file and `d` deletes a file.\n\nTo move or copy several files, press `tab` on each one to mark it. Then go to the folder where you want them and press `m` to move them, or `c` to copy them.",
    table: [
      ["a", "add a file, or a folder if the name ends with /"],
      ["r", "rename the file"],
      ["d", "delete the file"],
      ["c", "copy the file"],
      ["m", "move the marked files here"],
      ["y", "copy the file, to paste it later"],
      ["p", "paste the copied files here"],
      ["o", "open the file in its own app"],
    ],
    families: [
      command("a", "Add a new file here"),
      onFile("r", 'Rename "NAME"'),
      onFile("d", 'Delete "NAME"'),
      onFile("c", 'Make a copy of "NAME"'),
      onFolder("m", 'Move the marked files into "NAME"'),
      onFile("y", 'Yank "NAME" so you can paste it in another folder'),
      onFolder("p", 'Paste the yanked files into "NAME"'),
      onFile("o", 'Open "NAME" in its own app, outside Neovim'),
    ],
  },
  {
    id: "tree-view",
    title: "Look around the tree",
    keys: "l h H",
    source: EXPLORER,
    panel: "tree",
    intro:
      "In the file tree, `j` and `k` move the cursor down and up. `l` opens a file or a folder, and `h` closes the folder.\n\nSome files are not shown. For example, files that start with a dot are hidden. Press `H` to show them, and press it again to hide them.",
    table: [
      ["l", "open the file or the folder"],
      ["h", "close the folder"],
      ["bksp", "go up one folder"],
      [".", "make this folder the top of the tree"],
      ["H", "show or hide hidden files"],
      ["I", "show or hide files that git ignores"],
      ["P", "show or hide a preview of the file"],
      ["Z", "close all the folders"],
      ["u", "refresh the tree"],
    ],
    families: [
      onFile("l", 'Open "NAME"'),
      command("h", "Close the folder this row is in"),
      command("<BS>", "Go up one folder"),
      onFolder(".", 'Make "NAME" the top of the tree'),
      command("H", "Show the hidden files"),
      command("I", "Show the files that git ignores"),
      command("P", "Show a preview of each file"),
      command("Z", "Close every folder at once"),
      command("u", "Refresh the tree"),
    ],
  },
  {
    id: "tree-jump",
    title: "Jump and work in the tree",
    keys: "]g ]e",
    source: EXPLORER,
    panel: "tree",
    intro:
      "In the file tree, `]` means next and `[` means previous, as in your code. The second key says what to look for: `g` is a file with git changes, `d` is a file with a problem, `e` is an error and `w` is a warning.\n\nThis also finds files in folders that are closed.",
    table: [
      ["] g [ g", "go to the next, previous changed file"],
      ["] d [ d", "go to the next, previous file with a problem"],
      ["] e [ e", "go to the next, previous file with an error"],
      ["] w [ w", "go to the next, previous file with a warning"],
      ["space /", "search this folder for text"],
      ["ctrl+t", "open a terminal in this folder"],
      ["ctrl+c", "make this the current folder"],
    ],
    families: [
      command("]g", "Go to the next file with git changes"),
      command("[g", "Go to the previous file with git changes"),
      command("]d", "Go to the next file with a problem"),
      command("[d", "Go to the previous file with a problem"),
      command("]e", "Go to the next file with an error"),
      command("[e", "Go to the previous file with an error"),
      command("]w", "Go to the next file with a warning"),
      command("[w", "Go to the previous file with a warning"),
      onFolder(" /", 'Search for text inside "NAME"'),
      onFolder("<C-t>", 'Open a terminal in "NAME"'),
      onFolder("<C-c>", 'Make "NAME" the current folder of this tab page'),
    ],
  },
]);
