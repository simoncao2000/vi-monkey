import { command } from "../commands.ts";
import { lazyvimChapter } from "./kit.ts";

export const openFiles = [
  command("  ", "Find a file by its name"),
  command(" fr", "Open a file you used recently"),
  command(" ,", "List the open files"),
  command(" e", "Open the file tree"),
];

export const search = [
  command(" /", "Search all files for text"),
  command(" sw", 'Search all files for "NAME"'),
  command(" sb", "Search the lines of this file"),
  command(" sr", "Search and replace in all files"),
  command(" sR", "Open your last search again"),
];

export const findThings = lazyvimChapter("Find things", [
  {
    id: "files",
    title: "Open files",
    keys: "space space",
    intro:
      "In LazyVim, most commands start with the `space` key. It is called the leader key. Press `space` first, let go, and then press the next key. After you press `space`, a menu shows the keys you can press next.\n\nTo open a file, press `space` twice. Then type a part of the file name and press `enter`.",
    table: [
      ["space space", "find a file by its name"],
      ["space f r", "find a file you opened before"],
      ["space ,", "list the open files"],
      ["space e", "open the file tree"],
    ],
    families: openFiles,
  },
  {
    id: "search",
    title: "Search the project",
    keys: "space /",
    intro:
      "In Vim, `/` searches the current file. In LazyVim, `space` `/` searches all the files in your project.\n\nOther searches start with `space` `s`, and the next key says what to search. For example, `space` `s` `w` searches the project for the word under the cursor.",
    table: [
      ["space /", "search all files for text"],
      ["space s w", "search all files for the word under the cursor"],
      ["space s b", "search the lines of this file"],
      ["space s r", "search and replace in all files"],
      ["space s R", "open the last search again"],
    ],
    families: search,
  },
]);
