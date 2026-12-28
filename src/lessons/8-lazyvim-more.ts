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
    "Most searches look through the whole project. The same key with a capital letter looks only in the current folder, which is where Neovim was started. LazyVim calls these root and cwd.",
    [
      ["space f F", "files here"],
      ["space f R", "recent files here"],
      ["space s G", "text in files here"],
      ["space s W", "the word under the cursor, here"],
      ["space E", "file tree of this folder"],
      ["space f T", "terminal in this folder"],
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
    "`space f` finds files. The next letter says where: `g` for git, `c` for config, `p` for projects and capital `B` for all buffers.",
    [
      ["space f g", "files git tracks"],
      ["space f c", "your Neovim settings"],
      ["space f p", "another project"],
      ["space f B", "every buffer, hidden ones too"],
      ["space s B", "text in your open files"],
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
    "Vim keeps lists of your marks, jumps, registers and past commands. `space s` and a letter opens each one so you can search it.",
    [
      ['space s "', "registers: text you copied or cut"],
      ["space s m", "marks"],
      ["space s j", "jumps"],
      ["space s u", "undo history"],
      ["space s /", "past searches"],
      ["space s c", "past commands"],
      ["space s q", "quickfix list"],
      ["space s l", "location list"],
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
    "Forgot a key? `space s k` searches every key by what it does. You can also press `space` and wait: a menu shows what comes next.",
    [
      ["space s k", "keys"],
      ["space ?", "keys that work only in this file"],
      ["space s h", "help pages"],
      ["space s C", "commands"],
      ["space s M", "man pages"],
      ["space s a", "autocommands"],
      ["space s H", "highlight colors"],
      ["space s i", "icons"],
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
      "`space e` opens the file tree. Inside it, single letters act on the row under the cursor. To move or copy several files, mark each with `tab`, go to the target folder, then press `m` or `c`.",
      [
        ["a", "add a file, or a folder if the name ends in /"],
        ["r", "rename"],
        ["d", "delete"],
        ["c", "copy"],
        ["m", "move the marked files here"],
        ["y", "yank the file"],
        ["p", "paste yanked files here"],
        ["o", "open in its own app"],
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
      "`j` and `k` move as usual. `l` goes in and `h` closes, just like left and right in a tree.",
      [
        ["l", "open the file or folder"],
        ["h", "close the folder"],
        ["bksp", "go up one folder"],
        [".", "make this folder the top"],
        ["H", "hidden files"],
        ["I", "files git ignores"],
        ["P", "preview"],
        ["Z", "close every folder"],
        ["u", "refresh"],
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
      "`]` and `[` work here too. They jump between files with changes or problems, also inside closed folders.",
      [
        ["] g [ g", "next and previous changed file"],
        ["] d [ d", "file with a problem"],
        ["] e [ e", "file with an error"],
        ["] w [ w", "file with a warning"],
        ["space /", "search text in this folder"],
        ["ctrl+t", "terminal here"],
        ["ctrl+c", "work from this folder"],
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
      "Every search opens the same window. You type at the top, so its keys use `ctrl` or `alt`. `enter` opens the row here, and these open it somewhere else.",
      [
        ["enter", "open it here"],
        ["ctrl+s", "in a split below"],
        ["ctrl+v", "in a split on the right"],
        ["ctrl+t", "in a new tab page"],
        ["ctrl+q", "send the results to the quickfix list"],
        ["alt+t", "send them to Trouble"],
        ["ctrl+a", "mark every row"],
        ["ctrl+c", "close the window"],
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
      "You are typing, so plain `j` would add a j. Hold `ctrl` instead. `ctrl+f` and `ctrl+b` scroll the preview, not the list.",
      [
        ["ctrl+j", "next row"],
        ["ctrl+k", "previous row"],
        ["ctrl+d ctrl+u", "half a page down, up"],
        ["ctrl+f ctrl+b", "preview down, up"],
        ["alt+s", "flash to a row"],
        ["alt+w", "go to the next pane"],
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
      "`alt` switches things on and off while you search: `h` for hidden, `i` for ignored, `r` for regex. On a Mac, `alt` is the option key.",
      [
        ["alt+h", "hidden files"],
        ["alt+i", "files git ignores"],
        ["alt+r", "regex"],
        ["alt+f", "follow links"],
        ["alt+c", "project root or current folder"],
        ["ctrl+g", "search again, or filter what you have"],
        ["alt+p", "preview"],
        ["alt+m", "fill the screen"],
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
    "`space b` works on the file tabs at the top. Pin the ones you need, then `space b P` closes the others.",
    [
      ["space b p", "pin"],
      ["space b P", "close all that are not pinned"],
      ["space b l", "close those to the left"],
      ["space b r", "close those to the right"],
      ["space b i", "close those no window shows"],
      ["space b j", "pick one by its letter"],
      ["space b D", "close the file and its window"],
      ["] B [ B", "move the tab right, left"],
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
    "A tab page is a whole layout of windows, not one file. Use one per task. All its keys start with `space` then `tab`.",
    [
      ["space tab tab", "new tab page"],
      ["space tab d", "close it"],
      ["space tab ]", "next"],
      ["space tab [", "previous"],
      ["space tab f", "first"],
      ["space tab l", "last"],
      ["space tab o", "close the others"],
      ["space w m", "zoom this window, and back"],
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
    "LazyVim saves a session for each folder when you quit. A scratch buffer is a quick note that is kept for you, and it needs no file name.",
    [
      ["space q l", "restore the last session, from any folder"],
      ["space q S", "pick a session"],
      ["space q d", "do not save this one"],
      ["space .", "scratch buffer"],
      ["space S", "pick a scratch buffer"],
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
    "`]]` and `[[` go through the uses of the name under the cursor in this file. The call lists answer two questions: who calls this, and what does it call?",
    [
      ["] ]", "next use of this name"],
      ["[ [", "previous use"],
      ["g a i", "calls coming in: who calls this"],
      ["g a o", "calls going out: what this calls"],
      ["g D", "declaration"],
      ["g K", "the function's parameters"],
      ["space s S", "symbols in the whole project"],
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
    "`]d` stops at everything. When there is a lot, go for errors with `e` or warnings with `w`. A capital letter in a list key means this file only.",
    [
      ["[ e", "previous error"],
      ["] w [ w", "next and previous warning"],
      ["space s d", "search all problems"],
      ["space s D", "search this file's problems"],
      ["space x X", "this file's problems as a list"],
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
    "Vim has two lists of places: quickfix for the project and location for one window. A capital letter opens them in Trouble, which groups them by file. `]q` and `[q` step through the open list.",
    [
      ["] q [ q", "next and previous item"],
      ["space x q", "quickfix list"],
      ["space x l", "location list"],
      ["space x Q", "quickfix in Trouble"],
      ["space x L", "location in Trouble"],
      ["space c s", "outline of this file"],
      ["space c S", "uses and definitions on the side"],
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
    "LazyVim highlights comments such as `TODO:` and `FIXME:`. A capital `T` leaves out notes and keeps only what needs work.",
    [
      ["] t [ t", "next and previous"],
      ["space s t", "search them all"],
      ["space s T", "search TODO, FIX and FIXME"],
      ["space x t", "list them in Trouble"],
      ["space x T", "list TODO, FIX and FIXME"],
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
    "`space c` is for code. Small letters act at the cursor, and most capitals act on the whole file.",
    [
      ["space c R", "rename the file, and fix the imports"],
      ["space c A", "actions for the whole file"],
      ["space c F", "format code inside strings and Markdown"],
      ["space c c", "run the codelens on this line"],
      ["space c C", "refresh the codelenses"],
      ["space c l", "language server info"],
      ["space c m", "Mason: install language tools"],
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
      "Suggestions appear while you type in Insert mode. The first one is already selected, so `enter` or `ctrl+y` takes it. If you want a new line instead, close the menu first.",
      [
        ["ctrl+y or enter", "take the suggestion"],
        ["ctrl+n", "next one"],
        ["ctrl+p", "previous one"],
        ["ctrl+e", "close the menu"],
        ["ctrl+f ctrl+b", "scroll its docs"],
        ["ctrl+k", "show the function's parameters"],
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
    "Small letters act on one hunk and capitals on the whole file. So `space g h s` stages a hunk and `space g h S` stages the file.",
    [
      ["space g h S", "stage the file"],
      ["space g h R", "undo all changes in the file"],
      ["space g h u", "take back the last stage"],
      ["space g h d", "diff against the staged version"],
      ["space g h D", "diff against the commit before the last one"],
      ["space g h b", "blame this line, in full"],
      ["space g h B", "blame every line"],
      ["] H [ H", "last and first hunk"],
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
    "`space g g` opens lazygit, a full screen app for git. It has to be installed. The other keys search your history without leaving Neovim.",
    [
      ["space g g", "lazygit"],
      ["space g G", "lazygit for the current folder"],
      ["space g l", "commit log"],
      ["space g L", "commit log of the current folder"],
      ["space g f", "history of this file"],
      ["space g d", "search your changes"],
      ["space g D", "changes since origin"],
      ["space g S", "stashes"],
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
    "`i` is for issues and `p` for pull requests. Small letters list the open ones and capitals list all. These need GitHub's `gh` command.",
    [
      ["space g i", "open issues"],
      ["space g I", "all issues"],
      ["space g p", "open pull requests"],
      ["space g P", "all pull requests"],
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
    "LazyVim knows where a function starts and ends, so `d` `a` `f` deletes one from anywhere inside it. `i` takes only the body. If the cursor is not in one, the next one is used.",
    [
      ["a f", "the whole function"],
      ["i f", "its body"],
      ["a c i c", "a class, its body"],
      ["a o i o", "a block, such as if or a loop"],
      ["a g", "the whole file"],
      ["S", "label the code around the cursor, then pick"],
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
    "`a` is an argument, and around one takes the comma too. `u` is a function call: think of it as a use. `q` is any kind of quote and `b` any kind of bracket.",
    [
      ["i a a a", "an argument or list item"],
      ["i u a u", "inside a call, the whole call"],
      ["i q", "inside any quotes"],
      ["i b", "inside any brackets"],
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
    "Put `n` before the object for the next one, or `l` for the last one you passed. You do not have to move first. So `c` `i` `n` `q` changes the text in the next quotes.",
    [
      ["c i n q", "change inside the next quotes"],
      ["c i l q", "change inside the previous quotes"],
      ["d i n (", "empty the next ( )"],
      ["d i l (", "empty the previous ( )"],
      ["c i n a", "change the next argument"],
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
    "`]` and `[` also move by function, class and argument. A small letter goes to the start and a capital to the end. They work after `d`, `c`, `y` and `v` too.",
    [
      ["] f [ f", "next, previous function start"],
      ["] F [ F", "next, previous function end"],
      ["] c [ c", "next, previous class"],
      ["] a [ a", "next, previous argument"],
      ["2 ] f", "two functions down"],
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
    "`space u` switches things on and off. Press the same keys again to switch back.",
    [
      ["space u l", "line numbers"],
      ["space u L", "relative line numbers"],
      ["space u w", "wrap long lines"],
      ["space u s", "spell check"],
      ["space u g", "indent guides"],
      ["space u c", "show hidden markup, as in Markdown"],
      ["space u A", "the file tabs at the top"],
      ["space u b", "dark or light background"],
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
    "LazyVim formats your file each time you save. `space u f` stops that everywhere and `space u F` only in this file.",
    [
      ["space u f", "format on save, everywhere"],
      ["space u F", "format on save, this file"],
      ["space u d", "problems"],
      ["space u h", "inlay hints: types shown in the code"],
      ["space u T", "syntax colors"],
      ["space u G", "git signs"],
      ["space u p", "closing brackets typed for you"],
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
    "Zen mode hides everything but your code. The other keys change how the screen moves and looks.",
    [
      ["space u z", "zen mode"],
      ["space u D", "dim all but this block"],
      ["space u a", "animations"],
      ["space u S", "smooth scrolling"],
      ["space u C", "try color schemes"],
      ["space u r", "redraw, and clear the search marks"],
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
    "Messages pop up and vanish. `space n` shows them again. `space s n` has more, from the plugin noice, which draws them.",
    [
      ["space n", "past notifications"],
      ["space u n", "clear the ones on screen"],
      ["space s n l", "the last message"],
      ["space s n h", "message history"],
      ["space s n a", "all messages"],
      ["space s n t", "search the messages"],
      ["space s n d", "clear all messages"],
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
    "`space l` opens lazy.nvim, which installs and updates your plugins. `gx` is Neovim's own key and works in any file.",
    [
      ["space l", "plugins"],
      ["space L", "what is new in LazyVim"],
      ["space s p", "search plugin settings"],
      ["g x", "open the link under the cursor"],
      ["space K", "look the word up with its help program"],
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
    "These are for when you change LazyVim itself. The profiler shows which code makes Neovim slow.",
    [
      ["space u i", "colors and syntax at the cursor"],
      ["space u I", "the syntax tree"],
      ["space d p p", "start or stop the profiler"],
      ["space d p h", "show its results in the code"],
      ["space d p s", "profiler notes"],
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
    "Keys from every LazyVim lesson, except the ones that work only inside the file tree, the search window or the completion menu. You get different drills each time.",
    [
      ["space", "leader: starts most commands"],
      ["capital letter", "often: only this folder, or the whole file"],
      ["] [", "next and previous"],
      ["space ?", "forgot one? look it up"],
    ],
    [(rng) => pick(rng, pick(rng, mixed).families)(rng)],
  ),
];
