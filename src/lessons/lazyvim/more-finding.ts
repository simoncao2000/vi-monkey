import { command } from "../commands.ts";
import { lazyvimChapter } from "./kit.ts";

export const moreFinding = lazyvimChapter("More finding", [
  {
    id: "folder",
    title: "Only this folder",
    keys: "space s G",
    intro:
      "Most searches look in the whole project. Some of them also have a version with a capital letter. That version only looks in the current folder, which is the folder where you started Neovim.\n\nFor example, `space` `f` `r` lists all your recent files. `space` `f` `R` only lists the recent files in this folder.",
    table: [
      ["space f F", "find a file in this folder"],
      ["space f R", "find a recent file in this folder"],
      ["space s G", "search this folder for text"],
      ["space s W", "search this folder for the word under the cursor"],
      ["space E", "open the file tree of this folder"],
      ["space f T", "open a terminal in this folder"],
    ],
    families: [
      command(" fF", "Find a file in the current folder"),
      command(" fR", "Open a recent file from the current folder"),
      command(" sG", "Search the current folder for text"),
      command(" sW", 'Search the current folder for "NAME"'),
      command(" E", "Open the file tree of the current folder"),
      command(" fT", "Open a terminal in the current folder"),
    ],
  },
  {
    id: "more-files",
    title: "More places to look",
    keys: "space f p",
    intro:
      "Commands that start with `space` `f` help you to find files. The next key says where to look. For example, `space` `f` `g` only shows files that are in git, and `space` `f` `c` shows your Neovim settings.\n\nA buffer is a file that is open. Some buffers are hidden from the normal list. `space` `f` `B` shows all of them.",
    table: [
      ["space f g", "find a file that is in git"],
      ["space f c", "find a file in your Neovim settings"],
      ["space f p", "open another project"],
      ["space f B", "list all the buffers, also the hidden ones"],
      ["space s B", "search your open files for text"],
    ],
    families: [
      command(" fg", "Find a file that is in git"),
      command(" fc", "Find a file in your Neovim settings"),
      command(" fp", "Open another project"),
      command(" fB", "List all the buffers, the hidden ones too"),
      command(" sB", "Search your open files for text"),
    ],
  },
  {
    id: "search-lists",
    title: "Search Vim's own lists",
    keys: "space s j",
    intro:
      "Vim remembers a lot for you, such as the text you copied and the commands you typed. `space` `s` and one more key opens one of these lists, so you can search in it.\n\nTwo of the lists hold places in your code, for example search results. The quickfix list is for the whole project, and a location list is for one window.",
    table: [
      ['space s "', "search the text you copied or deleted"],
      ["space s m", "search your marks"],
      ["space s j", "search the places you jumped from"],
      ["space s u", "search the changes you can undo"],
      ["space s /", "search your past searches"],
      ["space s c", "search the commands you typed before"],
      ["space s q", "search the quickfix list"],
      ["space s l", "search the location list"],
    ],
    families: [
      command(' s"', "Search the text you copied or deleted"),
      command(" sm", "Search your marks"),
      command(" sj", "Search the places you jumped from"),
      command(" su", "Search the changes you can undo"),
      command(" s/", "Search your past searches"),
      command(" sc", "Search your past commands"),
      command(" sq", "Search the quickfix list", true),
      command(" sl", "Search the location list", true),
    ],
  },
  {
    id: "search-help",
    title: "Look up keys and help",
    keys: "space s k",
    intro:
      "You don't have to remember every key. Press `space` `s` `k` and type what you want to do. The list shows the keys that match.\n\nYou can also press `space` and wait. A menu shows the keys you can press next.",
    table: [
      ["space s k", "search all the keys"],
      ["space ?", "show the keys that only work in this file"],
      ["space s h", "search the help pages"],
      ["space s C", "search the commands"],
      ["space s M", "search the manuals of terminal commands"],
      ["space s a", "search the autocommands, which run on their own"],
      ["space s H", "search the highlight colors"],
      ["space s i", "search the icons"],
    ],
    families: [
      command(" sk", "Search all the keys"),
      command(" ?", "Show the keys that only work in this file"),
      command(" sh", "Search the help pages"),
      command(" sC", "Search all : commands"),
      command(" sM", "Search the manuals of terminal commands"),
      command(" sa", "Search the autocommands"),
      command(" sH", "Search the highlight colors"),
      command(" si", "Search for an icon"),
    ],
  },
]);
