import { textObject, type Side } from "../vim/objects.ts";
import { command, commandOn, lazyvim, lesson } from "./6-lazyvim.ts";
import { int, pick, swapName } from "./kit.ts";
import type { Draft, Family, Lesson, Panel, Rng } from "./types.ts";

const EXPLORER = "https://github.com/folke/snacks.nvim/blob/main/docs/explorer.md";
const PICKER = "https://github.com/folke/snacks.nvim/blob/main/docs/picker.md";
const MENU = "https://cmp.saghen.dev/configuration/keymap";
const OBJECT_DOCS = "https://github.com/nvim-mini/mini.ai";
const MOVE_DOCS = "https://github.com/nvim-treesitter/nvim-treesitter-textobjects";
const GITSIGNS = "https://github.com/lewis6991/gitsigns.nvim";
const TROUBLE = "https://github.com/folke/trouble.nvim";

// ---- Windows with keys of their own. The recordings have the cursor on these rows.

const [tree, onFile, onFolder] = [command, commandOn("cart.ts"), commandOn("api")];
const [picker, menu] = [command, commandOn("items")];

// ---- Text objects and moves that know the code.

const CODE = [
  `class Cart {
  items = [];

  add(item, count) {
    if (count < 1) {
      throw new Error("bad count");
    }
    this.items.push({ item, count });
  }

  total(rate) {
    return this.items.reduce(sum, 0) * rate;
  }
}

class Order {
  constructor(cart, user) {
    this.cart = cart;
    this.user = user;
  }
}`,
  `const cache = new Map();

function load(id, options) {
  if (cache.has(id)) {
    return cache.get(id);
  }
  const user = fetchUser(id, { retries: 3 });
  cache.set(id, user);
  return user;
}

function clear(ids) {
  for (const id of ids) {
    cache.delete(id);
  }
}`,
  `export function render(list, target) {
  const rows = list.map((item) => toRow(item, "compact"));
  if (rows.length === 0) {
    showEmpty(target, "nothing yet");
    return;
  }
  target.replaceChildren(rows);
}

class Timer {
  start(seconds) {
    this.left = seconds * 1000;
    while (this.left > 0) {
      this.tick(100);
    }
  }
}`,
  `class Player {
  move(dx, dy) {
    this.x = clamp(this.x + dx, 0, 320);
    this.y = clamp(this.y + dy, 0, 200);
  }

  hit(power) {
    this.lives -= power;
    if (this.lives < 1) {
      stopGame("game over", this.score);
    }
  }
}

function findPlayer(players, name) {
  return players.find((player) => player.name === name);
}`,
];
const LISTS = [
  `const theme = {
  name: "night",
  colors: ["black", "white", "amber"],
  font: { size: 16, face: "mono" },
};

setColor("text", "white");
setColor("page", mixColors("black", "amber", 20));
resizeTo(320, 200);`,
  `router.get("/users", listUsers);
router.get("/users/:id", showUser);
router.post("/users", guard("admin"), addUser);

const reply = await fetch("/api/orders", { method: "POST", body: makeBody(form, 2) });
redirect("/orders/" + reply.id, 302);`,
  `const words = splitWords(text, " ");
const longest = Math.max(countWords(words), 12);

print("most common:", topWord(words), 5);
print("total words:", words.length);
saveReport("words", { count: longest, limit: 50 });`,
  `test("sorts names", () => {
  const names = sortNames(["Mia", "Ben", "Zoe"], "up");
  expect(names[0]).toBe("Ben");
  expect(names).toHaveLength(3);
  expect(joinNames(names, ", ")).toBe("Ben, Mia, Zoe");
});`,
];
const VALUES = ["dark", "small", "ready", "home", "blue", "done"];
type Made = Pick<Draft, "prompt" | "keys" | "watch">;
/** A drill with the cursor somewhere inside the text object `id`. `side` asks for the next or previous one from there. */
const object =
  (docs: string[], id: string, build: (rng: Rng, text: string) => Made | null, side: Side = ""): Family =>
  (rng) => {
    const doc = pick(rng, docs);
    const at = pick(rng, [...doc.matchAll(/[\w"]/g)]).index;
    const here = textObject(doc, [at, at], id, false);
    if (!here || at < here[0] || at >= here[1]) return null;
    const target = side ? textObject(doc, [at, at], id, true, side) : textObject(doc, [at, at], id, true);
    // The next one can be far away. Keep it on the same line, where you would really use it.
    if (side && target && doc.slice(Math.min(at, target[0]), Math.max(at, target[1])).includes("\n")) return null;
    const made = target && target[0] < target[1] && build(rng, doc.slice(...target));
    return made ? { doc, cursor: at, ...made } : null;
  };
/** Replaces what is in the object with something of the same kind. */
const swap =
  (keys: string, prompt: string) =>
  (rng: Rng, text: string): Made | null => {
    const now = !/^[\w.]+$/.test(text)
      ? null
      : /^\d+$/.test(text)
        ? String(int(rng, 2, 9) * 10)
        : prompt.includes("quotes")
          ? pick(rng, VALUES)
          : swapName(rng, text);
    return now === null || now === text ? null : { prompt: prompt.replace("NEW", now), keys: `${keys}${now}<Esc>` };
  };
const move =
  (keys: string, prompt: string): Family =>
  (rng) => {
    const doc = pick(rng, /[aA]$/.test(keys) ? LISTS : CODE);
    return { doc, cursor: pick(rng, [...doc.matchAll(/\w+/g)]).index, keys, prompt };
  };

// ---- Lessons

const [finding, treeKeys, searchKeys, files, code, git, objects, look, all] = [
  "More finding",
  "Inside the file tree",
  "Inside the search window",
  "More files and windows",
  "More code",
  "More git",
  "Code as objects",
  "Look and settings",
  "All of LazyVim",
] as const;
const within = (panel: Panel, made: Lesson): Lesson => ({ ...made, panel });

const plain: Lesson[] = [
  lesson(
    finding,
    "folder",
    "Only this folder",
    "space s G",
    "Most searches look in the whole project. Some of them also have a version with a capital letter. That version only looks in the current folder, which is the folder where you started Neovim.\n\nFor example, `space` `f` `r` lists all your recent files. `space` `f` `R` only lists the recent files in this folder.",
    [
      ["space f F", "find a file in this folder"],
      ["space f R", "find a recent file in this folder"],
      ["space s G", "search this folder for text"],
      ["space s W", "search this folder for the word under the cursor"],
      ["space E", "open the file tree of this folder"],
      ["space f T", "open a terminal in this folder"],
    ],
    [
      command(" fF", "Find a file, but only in the current folder", "Find files here, not in the whole project"),
      command(" fR", "Open a recent file from the current folder", "List the recent files, only from here"),
      command(
        " sG",
        "Search for text, but only in the current folder",
        "Search file contents here, not in the whole project",
      ),
      command(" sW", 'Search for "NAME", but only in the current folder', 'Find every "NAME" in the files here'),
      command(" E", "Show the file tree of the current folder", "Open the explorer here, not at the project root"),
      command(" fT", "Open a terminal in the current folder", "Start a terminal here, not at the project root"),
    ],
  ),
  lesson(
    finding,
    "more-files",
    "More places to look",
    "space f p",
    "Commands that start with `space` `f` help you to find files. The next key says where to look. For example, `space` `f` `g` only shows files that are in git, and `space` `f` `c` shows your Neovim settings.\n\nA buffer is a file that is open. Some buffers are hidden from the normal list. `space` `f` `B` shows all of them.",
    [
      ["space f g", "find a file that is in git"],
      ["space f c", "find a file in your Neovim settings"],
      ["space f p", "open another project"],
      ["space f B", "list all the buffers, also the hidden ones"],
      ["space s B", "search your open files for text"],
    ],
    [
      command(" fg", "Find a file that git tracks", "Search only the files in git"),
      command(" fc", "Open one of your Neovim settings files", "Find a config file"),
      command(" fp", "Switch to another project", "List your projects"),
      command(" fB", "List every buffer, the hidden ones too", "Pick from all buffers, not just the listed ones"),
      command(" sB", "Search for text in the files you have open", "Search file contents in open buffers only"),
    ],
  ),
  lesson(
    finding,
    "search-lists",
    "Search Vim's own lists",
    "space s j",
    "Vim remembers a lot for you, such as the text you copied and the commands you typed. `space` `s` and one more key opens one of these lists, so you can search in it.\n\nTwo of the lists hold places in your code, for example search results. The quickfix list is for the whole project, and a location list is for one window.",
    [
      ['space s "', "search the text you copied or deleted"],
      ["space s m", "search your marks"],
      ["space s j", "search the places you jumped from"],
      ["space s u", "search the changes you can undo"],
      ["space s /", "search your past searches"],
      ["space s c", "search the commands you typed before"],
      ["space s q", "search the quickfix list"],
      ["space s l", "search the location list"],
    ],
    [
      command(' s"', "Look through the text you copied and cut", "Search the registers"),
      command(" sm", "Look through your marks", "Pick a mark to go to"),
      command(" sj", "Look through the places you jumped from", "Pick from the jump list"),
      command(" su", "Look through the undo history", "Go back to an older version of this file"),
      command(" s/", "Look through your past searches", "Run an old search again"),
      command(" sc", "Look through your past commands", "Run an old : command again"),
      command(" sq", "Search the quickfix list"),
      command(" sl", "Search the location list"),
    ],
  ),
  lesson(
    finding,
    "search-help",
    "Look up keys and help",
    "space s k",
    "You don't have to remember every key. Press `space` `s` `k` and type what you want to do. The list shows the keys that match.\n\nYou can also press `space` and wait. A menu shows the keys you can press next.",
    [
      ["space s k", "search all the keys"],
      ["space ?", "show the keys that only work in this file"],
      ["space s h", "search the help pages"],
      ["space s C", "search the commands"],
      ["space s M", "search the manuals of terminal commands"],
      ["space s a", "search the autocommands, which run on their own"],
      ["space s H", "search the highlight colors"],
      ["space s i", "search the icons"],
    ],
    [
      command(" sk", "Look up a key by what it does", "Search all your keymaps"),
      command(" ?", "Show the keys that work only in this file", "List this buffer's own keymaps"),
      command(" sh", "Search the help pages", "Find a page in Neovim's help"),
      command(" sC", "Search all : commands", "Look up a command by name"),
      command(" sM", "Search the man pages", "Read the manual of a shell command"),
      command(" sa", "Search the autocommands", "See what runs by itself on events"),
      command(" sH", "Search the highlight colors", "Find the name of a highlight group"),
      command(" si", "Search for an icon", "Find an emoji or icon to paste"),
    ],
  ),
  within(
    "tree",
    lesson(
      treeKeys,
      "tree",
      "Change files in the tree",
      "a r d",
      "Press `space` `e` to open the file tree. In the tree, you use single letters to change the file under the cursor. For example, `a` adds a file, `r` renames a file and `d` deletes a file.\n\nTo move or copy several files, press `tab` on each one to mark it. Then go to the folder where you want them and press `m` to move them, or `c` to copy them.",
      [
        ["a", "add a file, or a folder if the name ends with /"],
        ["r", "rename the file"],
        ["d", "delete the file"],
        ["c", "copy the file"],
        ["m", "move the marked files here"],
        ["y", "copy the file, to paste it later"],
        ["p", "paste the copied files here"],
        ["o", "open the file in its own app"],
      ],
      [
        tree("a", "Add a new file here", "Create a file or folder at this place"),
        onFile("r", 'Rename "NAME"', 'Give "NAME" a new name'),
        onFile("d", 'Delete "NAME"', 'Remove "NAME" from the project'),
        onFile("c", 'Make a copy of "NAME"', 'Copy "NAME" to a new name'),
        onFolder("m", 'Move the marked files into "NAME"'),
        onFile("y", 'Yank "NAME" so you can paste it in another folder'),
        onFolder("p", 'Paste the yanked files into "NAME"'),
        onFile("o", 'Open "NAME" in its own app, outside Neovim'),
      ],
      EXPLORER,
    ),
  ),
  within(
    "tree",
    lesson(
      treeKeys,
      "tree-view",
      "Look around the tree",
      "l h H",
      "In the file tree, `j` and `k` move the cursor down and up. `l` opens a file or a folder, and `h` closes the folder.\n\nSome files are not shown. For example, files that start with a dot are hidden. Press `H` to show them, and press it again to hide them.",
      [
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
      [
        onFile("l", 'Open "NAME"'),
        tree("h", "Close the folder this row is in", "Fold this part of the tree away"),
        tree("<BS>", "Go up one folder", "Make the parent folder the top of the tree"),
        onFolder(".", 'Make "NAME" the top of the tree', 'Show only what is in "NAME"'),
        tree("H", "Show the hidden files", "Show files that start with a dot"),
        tree("I", "Show the files that git ignores"),
        tree("P", "Show a preview of each file", "Turn the preview on"),
        tree("Z", "Close every folder at once"),
        tree("u", "Refresh the tree", "Read the files from disk again"),
      ],
      EXPLORER,
    ),
  ),
  within(
    "tree",
    lesson(
      treeKeys,
      "tree-jump",
      "Jump and work in the tree",
      "]g ]e",
      "In the file tree, `]` means next and `[` means previous, as in your code. The second key says what to look for: `g` is a file with git changes, `d` is a file with a problem, `e` is an error and `w` is a warning.\n\nThis also finds files in folders that are closed.",
      [
        ["] g [ g", "go to the next, previous changed file"],
        ["] d [ d", "go to the next, previous file with a problem"],
        ["] e [ e", "go to the next, previous file with an error"],
        ["] w [ w", "go to the next, previous file with a warning"],
        ["space /", "search this folder for text"],
        ["ctrl+t", "open a terminal in this folder"],
        ["ctrl+c", "make this the current folder"],
      ],
      [
        tree("]g", "Go to the next file with git changes"),
        tree("[g", "Go to the previous file with git changes"),
        tree("]d", "Go to the next file with a problem"),
        tree("[d", "Go to the previous file with a problem"),
        tree("]e", "Go to the next file with an error"),
        tree("[e", "Go to the previous file with an error"),
        tree("]w", "Go to the next file with a warning"),
        tree("[w", "Go to the previous file with a warning"),
        onFolder(" /", 'Search for text inside "NAME"'),
        onFolder("<C-t>", 'Open a terminal in "NAME"'),
        onFolder("<C-c>", 'Make "NAME" the current folder of this tab page'),
      ],
      EXPLORER,
    ),
  ),
  within(
    "picker",
    lesson(
      searchKeys,
      "picker",
      "Open what you found",
      "ctrl+v",
      "Every search opens the same window. You type at the top, and the results are listed below. Press `enter` to open the selected result.\n\nYou can also open the result in another place. For example, `ctrl+v` opens it in a new window on the right, so the file you were in stays on the screen.",
      [
        ["enter", "open the result in this window"],
        ["ctrl+s", "open the result in a new window below"],
        ["ctrl+v", "open the result in a new window on the right"],
        ["ctrl+t", "open the result in a new tab page"],
        ["ctrl+q", "send all the results to the quickfix list"],
        ["alt+t", "send all the results to the Trouble list"],
        ["ctrl+a", "select all the results"],
        ["ctrl+c", "close the search window"],
      ],
      [
        picker("<CR>", "Open this result"),
        picker("<C-s>", "Open this result in a split below"),
        picker("<C-v>", "Open this result in a split on the right", "Open this result next to your file"),
        picker("<C-t>", "Open this result in a new tab page"),
        picker("<C-q>", "Keep these results in the quickfix list", "Send the results to quickfix"),
        picker("<A-t>", "Keep these results in Trouble", "Send the results to Trouble"),
        picker("<C-a>", "Mark every result"),
        picker("<C-c>", "Close the search window", "Leave the search without opening anything"),
      ],
      PICKER,
    ),
  ),
  within(
    "picker",
    lesson(
      searchKeys,
      "picker-move",
      "Move through the results",
      "ctrl+j",
      "In the search window, the letters you type go into the search. That is why you can't use `j` and `k` alone to move through the results. Hold `ctrl` and press `j` to go down, or `k` to go up.\n\nNext to the results, you see a preview of the file. Use `ctrl+f` and `ctrl+b` to scroll it.",
      [
        ["ctrl+j", "go to the next result"],
        ["ctrl+k", "go to the previous result"],
        ["ctrl+d ctrl+u", "move down, up half a page"],
        ["ctrl+f ctrl+b", "scroll the preview down, up"],
        ["alt+s", "jump to a result you can see"],
        ["alt+w", "go to the next part of the search window"],
      ],
      [
        picker("<C-j>", "Go to the next result", "Move down one row"),
        picker("<C-k>", "Go to the previous result", "Move up one row"),
        picker("<C-d>", "Go half a page down the list"),
        picker("<C-u>", "Go half a page up the list"),
        picker("<C-f>", "Scroll the preview down", "Read further in the preview"),
        picker("<C-b>", "Scroll the preview back up"),
        picker("<A-s>", "Flash to a result", "Pick a result by its label"),
        picker("<A-w>", "Go to the next pane, such as the preview"),
      ],
      PICKER,
    ),
  ),
  within(
    "picker",
    lesson(
      searchKeys,
      "picker-filter",
      "Change the search",
      "alt+h alt+i",
      "You can change a search while its window is open. Hold `alt` and press a letter to turn an option on or off. For example, `alt+h` adds hidden files to the results. On a Mac, `alt` is the option key.\n\n`ctrl+g` is for text searches. Press it to stop searching and filter the results you already have. Press it again to go back to the search.",
      [
        ["alt+h", "show or hide hidden files"],
        ["alt+i", "show or hide files that git ignores"],
        ["alt+r", "turn regular expressions on or off"],
        ["alt+f", "follow links to other folders, or not"],
        ["alt+c", "search the project, or only the current folder"],
        ["ctrl+g", "search again, or filter the results"],
        ["alt+p", "show or hide the preview"],
        ["alt+m", "make the window fill the screen"],
      ],
      [
        picker("<A-h>", "Search the hidden files too", "Include files that start with a dot"),
        picker("<A-i>", "Search the files that git ignores too", "Include ignored files such as node_modules"),
        picker("<A-r>", "Turn regex on or off for this search", "Read the search text as plain text, not a pattern"),
        picker("<A-f>", "Follow symbolic links in this search"),
        picker("<A-c>", "Switch this search between the project and the current folder"),
        picker("<C-g>", "Stop searching and filter the results you have", "Switch between live search and filtering"),
        picker("<A-p>", "Hide the preview"),
        picker("<A-m>", "Make the search window fill the screen"),
      ],
      PICKER,
    ),
  ),
  lesson(
    files,
    "buffers-more",
    "Tidy your files",
    "space b",
    "After a while, you have many files open. These commands help you to close the ones you don't need. They all start with `space` `b`.\n\nFor example, press `space` `b` `p` to pin a file you want to keep. Then press `space` `b` `P` to close all the files that are not pinned.",
    [
      ["space b p", "pin or unpin this file"],
      ["space b P", "close all the files that are not pinned"],
      ["space b l", "close the files to the left"],
      ["space b r", "close the files to the right"],
      ["space b i", "close the files that no window shows"],
      ["space b j", "choose a file by the letter on its tab"],
      ["space b D", "close this file and its window"],
      ["] B [ B", "move this tab right, left"],
    ],
    [
      command(" bp", "Pin this file's tab", "Keep this file when you close the others"),
      command(" bP", "Close every file that is not pinned"),
      command(" bl", "Close the files to the left of this one"),
      command(" br", "Close the files to the right of this one"),
      command(" bi", "Close the files that no window shows", "Close the invisible buffers"),
      command(" bj", "Pick a file tab by its letter"),
      command(" bD", "Close this file and its window too"),
      command("]B", "Move this file's tab one place to the right"),
      command("[B", "Move this file's tab one place to the left"),
    ],
  ),
  lesson(
    files,
    "tabs",
    "Tab pages and zoom",
    "space tab",
    "A tab page is a screen with its own windows. You can have several tab pages, for example one for each task, and switch between them. It is not the same as a file tab at the top, because one tab page can show many files.\n\nAll these commands start with `space` and then `tab`.",
    [
      ["space tab tab", "open a new tab page"],
      ["space tab d", "close this tab page"],
      ["space tab ]", "go to the next tab page"],
      ["space tab [", "go to the previous tab page"],
      ["space tab f", "go to the first tab page"],
      ["space tab l", "go to the last tab page"],
      ["space tab o", "close the other tab pages"],
      ["space w m", "make this window full size, or normal again"],
    ],
    [
      command(" <Tab><Tab>", "Open a new tab page"),
      command(" <Tab>d", "Close this tab page"),
      command(" <Tab>]", "Go to the next tab page"),
      command(" <Tab>[", "Go to the previous tab page"),
      command(" <Tab>f", "Go to the first tab page"),
      command(" <Tab>l", "Go to the last tab page"),
      command(" <Tab>o", "Close every other tab page"),
      command(" wm", "Make this window fill the screen", "Zoom this window"),
    ],
  ),
  lesson(
    files,
    "sessions",
    "Sessions and notes",
    "space q",
    "When you quit, LazyVim saves the list of files you had open. This is called a session. Each folder has its own session, and you can open it again later.\n\nA scratch buffer is a place for quick notes. LazyVim saves the text for you, so you don't have to give the file a name.",
    [
      ["space q l", "open the last session, from any folder"],
      ["space q S", "choose a session"],
      ["space q d", "don't save this session"],
      ["space .", "open the scratch buffer"],
      ["space S", "choose a scratch buffer"],
    ],
    [
      command(" ql", "Restore the last session, whatever folder it was in"),
      command(" qS", "Pick a session from a list"),
      command(" qd", "Quit later without saving this session", "Stop saving this session"),
      command(" .", "Open the scratch buffer", "Write a quick note without naming a file"),
      command(" S", "Pick from your scratch buffers", "Find an old scratch note"),
    ],
  ),
  lesson(
    code,
    "jump-more",
    "Follow the code further",
    "]] gai",
    "Put the cursor on a name and press `]]` to go to the next place where this file uses it. `[[` goes to the previous place.\n\nYou can also follow function calls. `gai` lists the functions that call this one. `gao` lists the functions that this one calls.",
    [
      ["] ]", "go to the next use of this name"],
      ["[ [", "go to the previous use of this name"],
      ["g a i", "list what calls this function"],
      ["g a o", "list what this function calls"],
      ["g D", "go to the declaration"],
      ["g K", "show the parameters of the function"],
      ["space s S", "search the names in the whole project"],
    ],
    [
      command("]]", 'Go to the next use of "NAME" in this file'),
      command("[[", 'Go to the previous use of "NAME" in this file'),
      command("gai", 'List what calls "NAME"', "See the incoming calls"),
      command("gao", 'List what "NAME" calls', "See the outgoing calls"),
      command("gD", 'Go to the declaration of "NAME"'),
      command("gK", "Show the parameters this call takes", "Show the signature help"),
      command(" sS", "Find a function or class anywhere in the project", "Search the project's symbols"),
    ],
  ),
  lesson(
    code,
    "problem-lists",
    "Errors and warnings",
    "]w [e",
    "You know that `]d` goes to the next problem of any kind. If there are too many, use `]e` to go only to errors, or `]w` to go only to warnings.\n\nYou can also list the problems. The commands with a capital letter only list the problems in this file.",
    [
      ["[ e", "go to the previous error"],
      ["] w [ w", "go to the next, previous warning"],
      ["space s d", "search all the problems"],
      ["space s D", "search the problems in this file"],
      ["space x X", "list the problems in this file"],
    ],
    [
      command("[e", "Go to the previous error and skip the warnings"),
      command("]w", "Go to the next warning"),
      command("[w", "Go to the previous warning"),
      command(" sd", "Search all problems in the project", "Search the diagnostics"),
      command(" sD", "Search the problems in this file"),
      command(" xX", "List this file's problems and keep the list open"),
    ],
  ),
  lesson(
    code,
    "lists",
    "Lists that stay open",
    "space x",
    "The quickfix list is a list of places in your code, such as search results. Press `]q` to go to the next place in the list, and `[q` to go to the previous one. A location list is the same, but it belongs to one window.\n\nYou can open these lists in Trouble, a plugin that groups the places by file. The commands with a capital letter do that.",
    [
      ["] q [ q", "go to the next, previous place in the list"],
      ["space x q", "open the quickfix list"],
      ["space x l", "open the location list"],
      ["space x Q", "open the quickfix list in Trouble"],
      ["space x L", "open the location list in Trouble"],
      ["space c s", "show the outline of this file"],
      ["space c S", "show the uses and definitions of this name"],
    ],
    [
      command("]q", "Go to the next item in the open list"),
      command("[q", "Go to the previous item in the open list"),
      command(" xq", "Open the quickfix list"),
      command(" xl", "Open the location list"),
      command(" xQ", "Open the quickfix list in Trouble"),
      command(" xL", "Open the location list in Trouble"),
      command(" cs", "Keep an outline of this file open on the side"),
      command(" cS", 'Keep the uses and definitions of "NAME" open on the side'),
    ],
    TROUBLE,
  ),
  lesson(
    code,
    "todos",
    "To-do comments",
    "]t",
    "Many people write comments such as TODO or FIXME to mark work that is left. LazyVim highlights these comments. Press `]t` to go to the next one, and `[t` to go to the previous one.\n\nYou can also list them all. The commands with a capital `T` leave out the comments that are only notes.",
    [
      ["] t [ t", "go to the next, previous to-do comment"],
      ["space s t", "search all the to-do comments"],
      ["space s T", "search only TODO, FIX and FIXME"],
      ["space x t", "list all the to-do comments in Trouble"],
      ["space x T", "list only TODO, FIX and FIXME in Trouble"],
    ],
    [
      command("]t", "Go to the next to-do comment"),
      command("[t", "Go to the previous to-do comment"),
      command(" st", "Search every to-do comment, notes too"),
      command(" sT", "Search only the TODO, FIX and FIXME comments"),
      command(" xt", "List every to-do comment in Trouble"),
      command(" xT", "List only TODO, FIX and FIXME in Trouble"),
    ],
  ),
  lesson(
    code,
    "change-more",
    "More code actions",
    "space c",
    "These are more commands that change your code. They start with `space` `c`, and most of the ones with a capital letter work on the whole file.\n\nA codelens is an action that is shown inside your code, such as a link to run a test. Put the cursor on its line and press `space` `c` `c` to run it.",
    [
      ["space c R", "rename the file, and fix the imports"],
      ["space c A", "show the code actions for the whole file"],
      ["space c F", "format the code inside strings and Markdown"],
      ["space c c", "run the codelens on this line"],
      ["space c C", "refresh the codelenses"],
      ["space c l", "show the language servers"],
      ["space c m", "open Mason, which installs language tools"],
    ],
    [
      command(" cR", "Rename this file and update its imports"),
      command(" cA", "See the fixes offered for the whole file", "Open the source actions"),
      command(" cF", "Format the code inside strings and Markdown", "Format the injected languages"),
      command(" cc", "Run the codelens on this line"),
      command(" cC", "Refresh the codelenses"),
      command(" cl", "See which language servers are running"),
      command(" cm", "Install a language server or formatter", "Open Mason"),
    ],
  ),
  within(
    "menu",
    lesson(
      code,
      "completion",
      "The completion menu",
      "ctrl+y",
      "When you type in insert mode, LazyVim shows a menu with suggestions. The first one is already selected. Press `enter` or `ctrl+y` to use it. Press `ctrl+n` or `ctrl+p` to select another one.\n\nIf you want to start a new line while the menu is open, close it first with `ctrl+e`. If you don't, `enter` uses the suggestion.",
      [
        ["ctrl+y or enter", "use the selected suggestion"],
        ["ctrl+n", "go to the next suggestion"],
        ["ctrl+p", "go to the previous suggestion"],
        ["ctrl+e", "close the menu"],
        ["ctrl+f ctrl+b", "scroll the documentation down, up"],
        ["ctrl+k", "show the parameters of the function"],
      ],
      [
        menu("<C-y>", 'Take the suggestion "NAME"', "Take the selected suggestion"),
        menu("<C-n>", "Go to the next suggestion"),
        menu("<C-p>", "Go to the previous suggestion"),
        menu("<C-e>", "Close the menu and keep what you typed"),
        menu("<C-f>", "Scroll the suggestion's docs down"),
        menu("<C-b>", "Scroll the suggestion's docs up"),
        menu("<C-k>", "Show the parameters of this function"),
      ],
      MENU,
    ),
  ),
  lesson(
    git,
    "hunks-more",
    "Whole files and diffs",
    "space g h",
    "You have used `space` `g` `h` to work on one hunk. With a capital letter, some of these commands work on the whole file. For example, `space` `g` `h` `s` stages the hunk, and `space` `g` `h` `S` stages the file.\n\nA diff shows two versions of a file next to each other, so you can see what changed.",
    [
      ["space g h S", "stage the whole file"],
      ["space g h R", "undo all the changes in the file"],
      ["space g h u", "undo the last stage"],
      ["space g h d", "show a diff with the staged version"],
      ["space g h D", "show a diff with the commit before the last one"],
      ["space g h b", "show who changed this line, with details"],
      ["space g h B", "show who changed each line of the file"],
      ["] H [ H", "go to the last, first hunk"],
    ],
    [
      command(" ghS", "Stage every change in this file"),
      command(" ghR", "Throw away every change in this file"),
      command(" ghu", "Take back the hunk you just staged", "Undo staging a hunk"),
      command(" ghd", "Compare this file with the staged version"),
      command(" ghD", "Compare this file with the commit before the last one"),
      command(" ghb", "Show the full commit behind this line in a popup"),
      command(" ghB", "Show who changed each line of this file"),
      command("]H", "Go to the last change in this file"),
      command("[H", "Go to the first change in this file"),
    ],
    GITSIGNS,
  ),
  lesson(
    git,
    "git-tools",
    "History and lazygit",
    "space g g",
    "Lazygit is an app that lets you use git without typing git commands. Press `space` `g` `g` to open it inside Neovim. You have to install it first.\n\nThe other commands show the history of your project. For example, `space` `g` `l` lists all the commits, and `space` `g` `f` only lists the commits that changed this file.",
    [
      ["space g g", "open lazygit"],
      ["space g G", "open lazygit for the current folder"],
      ["space g l", "list the commits"],
      ["space g L", "list the commits, from the current folder"],
      ["space g f", "list the commits that changed this file"],
      ["space g d", "search your changes"],
      ["space g D", "search your changes since origin"],
      ["space g S", "list your stashes"],
    ],
    [
      command(" gg", "Open lazygit"),
      command(" gG", "Open lazygit for the current folder"),
      command(" gl", "Look through the commits", "Open the git log"),
      command(" gL", "Look through the commits of the current folder"),
      command(" gf", "See the history of this file"),
      command(" gd", "Search through your changes", "List every changed hunk"),
      command(" gD", "Compare your work with origin"),
      command(" gS", "Look through your stashes"),
    ],
  ),
  lesson(
    git,
    "github",
    "GitHub",
    "space g p",
    "You can read GitHub issues and pull requests inside Neovim. `space` `g` `i` lists the open issues, and `space` `g` `p` lists the open pull requests. Use a capital letter to list the closed ones too.\n\nFor these lists, you have to install GitHub's command line tool, gh.",
    [
      ["space g i", "list the open issues"],
      ["space g I", "list all the issues"],
      ["space g p", "list the open pull requests"],
      ["space g P", "list all the pull requests"],
      ["space g B", "open this line on the web"],
      ["space g Y", "copy a link to this line"],
    ],
    [
      command(" gi", "List the open issues on GitHub"),
      command(" gI", "List all issues on GitHub, closed ones too"),
      command(" gp", "List the open pull requests"),
      command(" gP", "List all pull requests, closed ones too"),
      command(" gB", "Open this line on GitHub in your browser"),
      command(" gY", "Copy a GitHub link to this line"),
    ],
  ),
  lesson(
    objects,
    "code-objects",
    "Functions, classes, blocks",
    "daf cif",
    "LazyVim has text objects for code. `f` is a function, `c` is a class and `o` is a block, such as an if or a loop. You use them like the other text objects, with `i` for inside and `a` for around.\n\nFor example, `daf` deletes the whole function, and `cif` replaces its body. The cursor can be anywhere in the function. If it is not in a function, LazyVim uses the next one.",
    [
      ["a f", "the whole function"],
      ["i f", "the body of the function"],
      ["a c i c", "the whole class, or its body"],
      ["a o i o", "the whole block, or its body"],
      ["a g", "the whole file"],
      ["S", "show labels around the cursor, and select one"],
    ],
    [
      object(CODE, "f", () => ({ prompt: "Delete this function", keys: "daf" })),
      object(CODE, "f", () => ({ prompt: "Empty this function", keys: "dif" })),
      object(CODE, "o", () => ({ prompt: "Delete this block", keys: "dao" })),
      object(CODE, "f", () => ({ prompt: "Copy this function", keys: "yaf", watch: '"0' })),
      object(CODE, "c", () => ({ prompt: "Delete this class", keys: "dac" })),
      object(CODE, "o", () => ({ prompt: "Empty this block", keys: "dio" })),
      object(CODE, "f", () => ({ prompt: "Select this function", keys: "vaf" })),
      object(CODE, "c", () => ({ prompt: "Select everything inside this class", keys: "vic" })),
      object(CODE, "g", () => ({ prompt: "Copy the whole file", keys: "yag", watch: '"0' })),
      command("S", "Label the code around the cursor so you can pick a part", "Select code by its label"),
    ],
    OBJECT_DOCS,
  ),
  lesson(
    objects,
    "small-objects",
    "Arguments, calls, quotes",
    "cia daa",
    "There are also text objects for the smaller parts of your code. `a` is an argument, `u` is a function call, `q` is any kind of quote and `b` is any kind of bracket.\n\nFor example, `cia` replaces an argument. `daa` deletes an argument and its comma, so you don't have to clean up after it.",
    [
      ["i a a a", "an argument, or an argument and its comma"],
      ["i u a u", "the arguments of a call, or the whole call"],
      ["i q", "the text inside any quotes"],
      ["i b", "the text inside any brackets"],
      ["i d", "a number"],
      ["i e", "one part of a camelCase name"],
    ],
    [
      object(LISTS, "a", () => ({ prompt: "Delete this argument and its comma", keys: "daa" })),
      object(LISTS, "a", swap("cia", 'Change this argument to "NEW"')),
      object(LISTS, "u", () => ({ prompt: "Delete this function call", keys: "dau" })),
      object(LISTS, "u", () => ({ prompt: "Remove everything this call is given", keys: "diu" })),
      object(LISTS, "q", swap("ciq", 'Change the text in these quotes to "NEW"')),
      object(LISTS, "b", () => ({ prompt: "Empty these brackets", keys: "dib" })),
      object(LISTS, "d", swap("cid", "Change this number to NEW")),
      object(LISTS, "e", (rng, text) =>
        /^[a-z]/.test(text)
          ? swap("cie", 'Change this part of the name to "NEW"')(rng, text)
          : { prompt: "Delete this part of the name", keys: "die" },
      ),
    ],
    OBJECT_DOCS,
  ),
  lesson(
    objects,
    "next-objects",
    "Next and previous ones",
    "cinq",
    "You can change text without moving to it first. Add an `n` before the object to use the next one. For example, `cinq` replaces the text inside the next quotes.\n\nTo use the previous one, add an `l`, which stands for last. So `cilq` replaces the text inside the previous quotes.",
    [
      ["c i n q", "replace the text inside the next quotes"],
      ["c i l q", "replace the text inside the previous quotes"],
      ["d i n (", "delete the text inside the next ( )"],
      ["d i l (", "delete the text inside the previous ( )"],
      ["c i n a", "replace the next argument"],
      ["d a l a", "delete the previous argument"],
    ],
    [
      object(LISTS, "q", swap("cinq", 'Change the text in the next quotes to "NEW"'), "n"),
      object(LISTS, "q", swap("cilq", 'Change the text in the previous quotes to "NEW"'), "l"),
      object(LISTS, "(", () => ({ prompt: "Empty the next ( )", keys: "din(" }), "n"),
      object(LISTS, "(", () => ({ prompt: "Empty the previous ( )", keys: "dil(" }), "l"),
      object(LISTS, "a", swap("cina", 'Change the next argument to "NEW"'), "n"),
      object(LISTS, "a", () => ({ prompt: "Delete the previous argument and its comma", keys: "dala" }), "l"),
    ],
    OBJECT_DOCS,
  ),
  lesson(
    objects,
    "code-moves",
    "Jump by function",
    "]f [f",
    "You can move through your code by function, class or argument. `]f` goes to the start of the next function, and `[f` goes to the start of the previous one. Use a capital letter to go to the end instead.\n\nThese are motions, so they also work after an operator. For example, `d` and then `]f` deletes everything up to the next function.",
    [
      ["] f [ f", "go to the start of the next, previous function"],
      ["] F [ F", "go to the end of the next, previous function"],
      ["] c [ c", "go to the next, previous class"],
      ["] a [ a", "go to the next, previous argument"],
      ["2 ] f", "go two functions down"],
    ],
    [
      move("]f", "Go to the next function"),
      move("[f", "Go back to the nearest function start"),
      move("]a", "Go to the next argument"),
      move("[a", "Go back to the nearest argument start"),
      move("]c", "Go to the next class"),
      move("[c", "Go back to the nearest class start"),
      move("]F", "Go to the next function end"),
      move("[F", "Go back to the nearest function end"),
      move("2]f", "Go down two function starts"),
    ],
    MOVE_DOCS,
  ),
  lesson(
    look,
    "toggle-lines",
    "Lines on and off",
    "space u",
    "Commands that start with `space` `u` turn settings on and off. The next key says which setting. For example, `space` `u` `l` hides the line numbers. Press the same keys again to show them.\n\n`space` `u` `w` turns on wrapping. Long lines then continue on the next row, so you don't have to scroll to the right.",
    [
      ["space u l", "turn line numbers on or off"],
      ["space u L", "turn relative line numbers on or off"],
      ["space u w", "wrap long lines, or not"],
      ["space u s", "turn the spell check on or off"],
      ["space u g", "show or hide the indent guides"],
      ["space u c", "show or hide markup, for example in Markdown"],
      ["space u A", "show or hide the file tabs at the top"],
      ["space u b", "switch between a dark and a light background"],
    ],
    [
      command(" ul", "Turn the line numbers off", "Hide the line numbers"),
      command(" uL", "Stop counting line numbers from the cursor", "Turn relative line numbers off"),
      command(" uw", "Wrap long lines", "Stop long lines from running off the screen"),
      command(" us", "Turn the spell check on", "Check the spelling in this file"),
      command(" ug", "Hide the indent guides"),
      command(" uc", "Show the markup that Markdown files hide", "Turn conceal off"),
      command(" uA", "Hide the file tabs at the top"),
      command(" ub", "Switch to a light background"),
    ],
  ),
  lesson(
    look,
    "toggle-code",
    "Code help on and off",
    "space u f",
    "LazyVim does some things for you while you write code. For example, it formats the file when you save it. If you don't want that, turn it off with `space` `u` `f`. With a capital `F`, you only turn it off for this file.\n\nInlay hints are small notes in the code, such as the type of a variable. They are not a part of the file. Use `space` `u` `h` to show or hide them.",
    [
      ["space u f", "turn format on save on or off"],
      ["space u F", "turn format on save on or off for this file"],
      ["space u d", "show or hide problems"],
      ["space u h", "show or hide inlay hints"],
      ["space u T", "turn syntax colors on or off"],
      ["space u G", "show or hide the git signs"],
      ["space u p", "add closing brackets for you, or not"],
    ],
    [
      command(" uf", "Stop formatting files when you save", "Turn format on save off everywhere"),
      command(" uF", "Stop formatting this file when you save"),
      command(" ud", "Hide the errors and warnings", "Turn diagnostics off"),
      command(" uh", "Hide the types shown inside the code", "Turn inlay hints off"),
      command(" uT", "Turn the syntax colors off", "Stop Treesitter highlighting"),
      command(" uG", "Hide the git signs next to the line numbers"),
      command(" up", "Stop adding closing brackets by itself", "Turn auto pairs off"),
    ],
  ),
  lesson(
    look,
    "toggle-focus",
    "Focus and motion",
    "space u z",
    "Zen mode hides everything except your code. Press `space` `u` `z` to turn it on, and press the same keys again to turn it off.\n\nThe other commands change how the screen looks and moves. For example, `space` `u` `C` lets you try other color schemes.",
    [
      ["space u z", "turn zen mode on or off"],
      ["space u D", "dim the code around this block, or not"],
      ["space u a", "turn animations on or off"],
      ["space u S", "turn smooth scrolling on or off"],
      ["space u C", "try other color schemes"],
      ["space u r", "redraw the screen, and clear the search marks"],
    ],
    [
      command(" uz", "Hide everything but the code", "Turn zen mode on"),
      command(" uD", "Dim everything but the code around the cursor"),
      command(" ua", "Turn the animations off"),
      command(" uS", "Turn smooth scrolling off"),
      command(" uC", "Try another color scheme", "Pick new colors for Neovim"),
      command(" ur", "Redraw the screen and clear the search marks"),
    ],
  ),
  lesson(
    look,
    "messages",
    "Messages",
    "space n",
    "Neovim shows messages in small boxes that go away after a few seconds. If you missed one, press `space` `n` to see the old ones.\n\nCommands that start with `space` `s` `n` show more messages. They come from a plugin called noice.",
    [
      ["space n", "show the old notifications"],
      ["space u n", "close the notifications on the screen"],
      ["space s n l", "show the last message"],
      ["space s n h", "show the message history"],
      ["space s n a", "show all the messages"],
      ["space s n t", "search the messages"],
      ["space s n d", "close all the messages"],
    ],
    [
      command(" n", "Look through past notifications", "Read a notification that is gone"),
      command(" un", "Clear the notifications on screen"),
      command(" snl", "Show the last message again"),
      command(" snh", "Open the message history from noice"),
      command(" sna", "Show all messages from noice"),
      command(" snt", "Search the messages from noice"),
      command(" snd", "Clear all messages from noice"),
    ],
  ),
  lesson(
    look,
    "plugins",
    "Plugins and links",
    "space l",
    "LazyVim is made of many plugins. Press `space` `l` to see them all. In that window, you can install, update and remove plugins.\n\nThe other commands here give you more information. For example, `gx` opens the link under the cursor in your browser.",
    [
      ["space l", "open the list of plugins"],
      ["space L", "show what is new in LazyVim"],
      ["space s p", "search the settings of your plugins"],
      ["g x", "open the link under the cursor"],
      ["space K", "look up the word under the cursor"],
    ],
    [
      command(" l", "Update your plugins", "Open the plugin manager"),
      command(" L", "See what is new in LazyVim"),
      command(" sp", "Search the settings of your plugins", "Find where a plugin is set up"),
      command("gx", "Open the link under the cursor in your browser"),
      commandOn("open")(" K", 'Look up "NAME" with the help program for this file type'),
    ],
  ),
  lesson(
    look,
    "inspect",
    "Look under the hood",
    "space u i",
    "You need these commands when you change LazyVim itself. For example, `space` `u` `i` shows which colors the text under the cursor uses, so you know what to change in your color scheme.\n\nIf Neovim is slow, use the profiler. It measures how long each part takes. Press `space` `d` `p` `p` to start it, and press the same keys again to stop it.",
    [
      ["space u i", "show the colors of the text under the cursor"],
      ["space u I", "show the syntax tree of the file"],
      ["space d p p", "start or stop the profiler"],
      ["space d p h", "show the profiler results in the code"],
      ["space d p s", "open the notes of the profiler"],
    ],
    [
      command(" ui", "See which highlight colors the text at the cursor", "Inspect the text at the cursor"),
      command(" uI", "Open the syntax tree of this file"),
      command(" dpp", "Start the profiler", "Find out what makes Neovim slow"),
      command(" dph", "Show the profiler's results next to the code"),
      command(" dps", "Open the profiler's scratch buffer"),
    ],
  ),
];

const mixed = [...lazyvim.slice(0, -1), ...plain].filter((l) => !l.panel);
export const lazyvimMore: Lesson[] = [
  ...plain,
  lesson(
    all,
    "review-all",
    "Everything, mixed",
    "mixed",
    "This lesson mixes the keys from all the LazyVim lessons. It leaves out the keys that only work in the file tree, the search window or the completion menu. You get different drills each time.\n\nIf you forget a key, press `space` and read the menu.",
    [
      ["space", "start most commands"],
      ["capital letter", "often: only this folder, or the whole file"],
      ["] [", "go to the next or the previous one"],
      ["space ?", "show the keys that only work in this file"],
    ],
    [(rng) => pick(rng, pick(rng, mixed).families)(rng)],
  ),
];
