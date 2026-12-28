import { flash } from "../vim/flash.ts";
import { cut, fullLines, int, lines, names, on, paragraphs, pick, quoted } from "./kit.ts";
import type { Family, Lesson } from "./types.ts";

const KEYS = "https://www.lazyvim.org/keymaps";
const FLASH = "https://github.com/folke/flash.nvim";
const [find, files, code, git, edits, mixed] = [
  "Find things",
  "Files and windows",
  "Code",
  "Git",
  "Faster edits",
  "Everyday review",
] as const;

const WORDS = new Set(
  "function const return let await async export import new class this if else for of true false null".split(" "),
);
/** Names a language server would know, so not keywords and not words inside strings. */
const symbols = (doc: string) => {
  const strings = quoted(doc);
  return names(doc).filter((n) => !WORDS.has(n.text) && !strings.some((s) => n.start > s.start && n.end < s.end));
};

/**
 * A command drill. LazyVim's own keymap decides what the keys do. The learner sees the recording made by
 * scripts/terminal/record.ts, where `name` is under the cursor. The code only tells the drills apart.
 */
export const commandOn =
  (name: string) =>
  (keys: string, ...prompts: string[]): Family =>
    on((rng, doc) => ({
      prompt: pick(rng, prompts).replace("NAME", name),
      cursor: pick(rng, symbols(doc)).start,
      keys,
    }));
export const command = commandOn("total");

const openFiles = [
  command("  ", "Find a file in this project by name", "Open a file when you know part of its name"),
  command(" fr", "Open a file you used recently", "Go back to a recent file"),
  command(" ,", "Pick from the files that are already open", "List the open buffers"),
  command(" e", "Show the file tree", "Open the explorer"),
];
const search = [
  command(" /", "Search for text in every file", "Find some text anywhere in the project"),
  command(" sw", 'Search the project for "NAME"', 'Find every "NAME" in the project'),
  command(" sb", "Search the lines of this file", "Pick a line from this file"),
  command(" sr", "Search and replace in many files", "Replace text across the project"),
  command(" sR", "Open your last search again", "Resume the last search"),
];
const buffers = [
  command("H", "Go to the file tab on the left", "Go to the previous buffer"),
  command("L", "Go to the file tab on the right", "Go to the next buffer"),
  command(" bb", "Switch back to the file you just left", "Swap between the last two files"),
  command(" bd", "Close this file and keep the window", "Close this buffer"),
  command(" bo", "Close every file except this one", "Close all other buffers"),
];
const windows = [
  command(" -", "Split the window, with the new one below"),
  command(" |", "Split the window, with the new one on the right"),
  command("<C-h>", "Go to the window on the left"),
  command("<C-j>", "Go to the window below"),
  command("<C-k>", "Go to the window above"),
  command("<C-l>", "Go to the window on the right"),
  command(" wd", "Close this window"),
];
const daily = [
  command("<C-s>", "Save this file"),
  command(" fn", "Start a new, empty file"),
  command(" ft", "Open a terminal", "Open a terminal in the project folder"),
  command(" qs", "Bring back your last session here", "Reopen the files from last time"),
  command(" qq", "Quit Neovim", "Close everything and quit"),
];
const jumps = [
  command("gd", 'Go to where "NAME" is defined', 'Jump to the definition of "NAME"'),
  command("gr", 'List every use of "NAME"', 'Find the references to "NAME"'),
  command("K", 'Show the docs for "NAME"', 'See the type of "NAME" in a popup'),
  command("gI", 'Go to the implementation of "NAME"'),
  commandOn("cart")("gy", 'Go to the type definition of "NAME"'),
  command(" ss", "Pick a function or class in this file", "List the symbols in this file"),
];
const problems = [
  command("]d", "Go to the next problem", "Jump forward to the next diagnostic"),
  command("[d", "Go to the previous problem", "Jump back to the last diagnostic"),
  command("]e", "Go to the next error and skip the warnings"),
  command(" cd", "Show the full message for the problem on this line", "Read this line's diagnostic"),
  command(" xx", "List all problems in the project", "Open the list of diagnostics"),
];
const change = [
  command(" cr", 'Rename "NAME" everywhere', 'Give "NAME" a new name in every file'),
  command(" ca", "See the fixes offered here", "Open the code actions"),
  command(" cf", "Format this file"),
  command(" co", "Clean up the imports", "Sort the imports and drop unused ones"),
];
const changes = [
  command("]h", "Go to the next changed part of this file", "Jump to the next hunk"),
  command("[h", "Go to the previous changed part of this file", "Jump to the previous hunk"),
  command(" ghp", "See what this change replaced", "Preview this hunk"),
  command(" ghs", "Stage only this change", "Stage this hunk"),
  command(" ghr", "Throw this change away", "Reset this hunk"),
  command(" gs", "List the files with changes", "Open the git status"),
  command(" gb", "See who last changed this line", "Show the blame for this line"),
];
const flashes = [
  on((rng, doc) => {
    const [from, to] = [pick(rng, names(doc)), pick(rng, names(doc))];
    if (Math.abs(from.start - to.start) < 60) return null;
    const letters = to.text.slice(0, 2).toLowerCase();
    const label = flash(doc, from.start, letters).labels.get(to.start);
    return label ? { prompt: "Flash to the marked spot", cursor: from.start, keys: `s${letters}${label}` } : null;
  }),
];
const moves = [
  on((rng, doc) => {
    const line = pick(rng, fullLines(doc));
    const down = rng() < 0.5;
    const n = int(rng, 1, 3);
    const where = `${down ? "down" : "up"} ${n === 1 ? "one line" : `${n} lines`}`;
    return {
      prompt: `Move this line ${where}`,
      cursor: line.start + int(rng, line.indent, line.text.length - 1),
      keys: `${n > 1 ? n : ""}<A-${down ? "j" : "k"}>`,
    };
  }),
];
const comments = [
  on((rng, doc) => {
    const line = pick(rng, fullLines(doc));
    return {
      prompt: "Comment out this line",
      cursor: line.start + int(rng, line.indent, line.text.length - 1),
      keys: "gcc",
    };
  }),
  on((rng, doc) => {
    const line = pick(rng, fullLines(doc));
    const at = line.start + line.indent;
    return {
      doc: cut(doc, at, at, "// "),
      prompt: "Turn this comment back into code",
      cursor: at + int(rng, 0, 6),
      keys: "gcc",
    };
  }),
  ...[
    [1, 1],
    [2, 3],
  ].map(([least, most]) =>
    on((rng, doc) => {
      const n = int(rng, least!, most!);
      const all = lines(doc);
      const i = int(rng, 0, all.length - 1 - n);
      if (all.slice(i, i + n + 1).some((l) => l.text === "")) return null;
      return {
        prompt: `Comment out this line and the ${n === 1 ? "one" : n} below it`,
        cursor: all[i]!.start + all[i]!.indent,
        keys: `gc${n > 1 ? n : ""}j`,
      };
    }),
  ),
  on((rng, doc) => {
    const block = pick(
      rng,
      paragraphs(doc).filter((p) => p.text.split("\n").length > 2),
    );
    const line = pick(
      rng,
      fullLines(doc).filter((l) => l.start >= block.start && l.end <= block.end),
    );
    return { prompt: "Comment out this whole block", cursor: line.start + line.indent, keys: "gcip" };
  }),
  on((rng, doc) => {
    const line = pick(rng, fullLines(doc));
    const text = pick(rng, ["check this", "remove later", "slow", "ask Mia", "why?"]);
    const above = rng() < 0.5;
    return {
      prompt: `Add the comment "${text}" ${above ? "above" : "below"} this line`,
      cursor: line.start + line.indent,
      keys: `gc${above ? "O" : "o"}${text}<Esc>`,
    };
  }),
];

type Row = [keys: string, meaning: string];
export const lesson = (
  section: string,
  id: string,
  title: string,
  keys: string,
  intro: string,
  table: Row[],
  families: Family[],
  source = KEYS,
): Lesson => ({
  id: `lazyvim-${id}`,
  section,
  title,
  keys,
  intro,
  table,
  families,
  source,
  relative: true,
  course: "lazyvim",
});

export const lazyvim: Lesson[] = [
  lesson(
    find,
    "files",
    "Open files",
    "space space",
    "In LazyVim, `space` is the leader key: it starts most commands. Press the keys one after another, not together. Here you only practise the keys, so no file window opens.",
    [
      ["space space", "find a file by name"],
      ["space f r", "recent files"],
      ["space ,", "open files, which Vim calls buffers"],
      ["space e", "file tree"],
    ],
    openFiles,
  ),
  lesson(
    find,
    "search",
    "Search the project",
    "space /",
    "Plain `/` searches this file. Put `space` in front and it searches the whole project. Commands that start with `space s` all search for something.",
    [
      ["space /", "text in every file"],
      ["space s w", "the word under the cursor"],
      ["space s b", "lines of this file"],
      ["space s r", "search and replace"],
      ["space s R", "last search again"],
    ],
    search,
  ),
  lesson(
    files,
    "buffers",
    "Switch files",
    "H L",
    "Open files show as tabs along the top. Capital `H` and `L` move between them, like `h` and `l` but bigger. In plain Vim these two keys move the cursor on screen.",
    [
      ["H", "tab on the left"],
      ["L", "tab on the right"],
      ["space b b", "the file you just left"],
      ["space b d", "close this file"],
      ["space b o", "close all the others"],
    ],
    buffers,
  ),
  lesson(
    files,
    "windows",
    "Split windows",
    "space |",
    "`-` draws a line across and `|` draws a line down, which is how the window gets split. Then hold `ctrl` with `h` `j` `k` `l` to move between windows.",
    [
      ["space -", "split below"],
      ["space |", "split right"],
      ["ctrl+h ctrl+j ctrl+k ctrl+l", "go left, down, up, right"],
      ["space w d", "close this window"],
    ],
    windows,
  ),
  lesson(
    files,
    "daily",
    "Save, quit, terminal",
    "ctrl+s",
    "`ctrl+s` saves from any mode, so you do not need `:w`. After a restart, `space q s` reopens what you had open in this folder.",
    [
      ["ctrl+s", "save"],
      ["space f n", "new file"],
      ["space f t", "terminal"],
      ["space q s", "restore the session"],
      ["space q q", "quit"],
    ],
    daily,
  ),
  lesson(
    code,
    "jump",
    "Jump around code",
    "gd gr K",
    "These need a language server, which LazyVim sets up for the languages you enable. Put the cursor on a name first. `ctrl+o` takes you back after a jump.",
    [
      ["g d", "definition"],
      ["g r", "every use"],
      ["K", "docs and type"],
      ["g I", "implementation"],
      ["g y", "type definition"],
      ["space s s", "symbols in this file"],
    ],
    jumps,
  ),
  lesson(
    code,
    "problems",
    "Find problems",
    "]d [d",
    "`]` means next and `[` means previous. Add `d` for any problem, or `e` for errors only.",
    [
      ["] d", "next problem"],
      ["[ d", "previous problem"],
      ["] e", "next error"],
      ["space c d", "this line's message"],
      ["space x x", "list them all"],
    ],
    problems,
  ),
  lesson(
    code,
    "change",
    "Rename and fix",
    "space c",
    "Commands that start with `space c` change code. A rename follows the code, so it updates every file that uses the name.",
    [
      ["space c r", "rename"],
      ["space c a", "code actions"],
      ["space c f", "format"],
      ["space c o", "organize imports"],
    ],
    change,
  ),
  lesson(
    git,
    "git",
    "Git changes",
    "space g",
    "Git calls one changed part of a file a hunk. `]h` and `[h` move between hunks, and `space g h` acts on the one under the cursor.",
    [
      ["] h", "next hunk"],
      ["[ h", "previous hunk"],
      ["space g h p", "preview it"],
      ["space g h s", "stage it"],
      ["space g h r", "undo it"],
      ["space g s", "changed files"],
      ["space g b", "who changed this line"],
    ],
    changes,
  ),
  lesson(
    edits,
    "flash",
    "Flash jumps",
    "s",
    "Press `s`, then the first two letters of where you want to go. A letter appears after each match. Press the one at your target. In plain Vim `s` replaces a letter. In LazyVim use `cl` for that.",
    [
      ["s", "start a flash jump"],
      ["a b", "the first letters of the target"],
      ["label", "the letter shown at the target"],
      ["esc", "cancel"],
    ],
    flashes,
    FLASH,
  ),
  lesson(
    edits,
    "move-lines",
    "Move lines",
    "alt+j alt+k",
    "Hold `alt` and press `j` or `k` to carry the line with you. A number first moves it that many lines. On a Mac this is the option key, and your terminal may need a setting to send it as alt.",
    [
      ["alt+j", "move the line down"],
      ["alt+k", "move the line up"],
      ["3 alt+j", "move it down 3 lines"],
    ],
    moves,
  ),
  lesson(
    edits,
    "comments",
    "Comments",
    "gcc gco",
    "`gc` is an operator like `d`, so it works with any motion. Double it for the whole line. The same keys remove a comment.",
    [
      ["g c c", "this line"],
      ["g c 2 j", "this line and 2 below"],
      ["g c i p", "this block"],
      ["g c o", "new comment below"],
      ["g c O", "new comment above"],
    ],
    comments,
  ),
  lesson(
    mixed,
    "review",
    "Everyday keys, mixed",
    "mixed",
    "Everything from the lessons above. These are the keys worth knowing first. The lessons after this one cover the rest of LazyVim, so take them as you need them.",
    [
      ["space", "leader: starts most commands"],
      ["] [", "next and previous"],
      ["g", "go to code, and comments"],
      ["s", "flash jump"],
    ],
    [openFiles, flashes, buffers, jumps, search, moves, windows, change, daily, comments, problems, changes].flatMap(
      (group) => group,
    ),
  ),
];
