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
    "In LazyVim, most commands start with the `space` key. It is called the leader key. Press `space` first, let go, and then press the next key. After you press `space`, a menu shows the keys you can press next.\n\nTo open a file, press `space` twice. Then type a part of the file name and press `enter`.",
    [
      ["space space", "find a file by its name"],
      ["space f r", "find a file you opened before"],
      ["space ,", "list the open files"],
      ["space e", "open the file tree"],
    ],
    openFiles,
  ),
  lesson(
    find,
    "search",
    "Search the project",
    "space /",
    "In Vim, `/` searches the current file. In LazyVim, `space` `/` searches all the files in your project.\n\nOther searches start with `space` `s`, and the next key says what to search. For example, `space` `s` `w` searches the project for the word under the cursor.",
    [
      ["space /", "search all files for text"],
      ["space s w", "search all files for the word under the cursor"],
      ["space s b", "search the lines of this file"],
      ["space s r", "search and replace in all files"],
      ["space s R", "open the last search again"],
    ],
    search,
  ),
  lesson(
    files,
    "buffers",
    "Switch files",
    "H L",
    "LazyVim shows your open files as tabs at the top of the screen. Press `H` to go to the tab on the left, and `L` to go to the tab on the right.\n\nVim calls an open file a buffer. That is why the other commands start with `space` `b`.",
    [
      ["H", "go to the file on the left"],
      ["L", "go to the file on the right"],
      ["space b b", "go back to the file you were in before"],
      ["space b d", "close this file"],
      ["space b o", "close all the other files"],
    ],
    buffers,
  ),
  lesson(
    files,
    "windows",
    "Split windows",
    "space |",
    "You can split the screen to see two files next to each other. Each part of the screen is called a window. `space` `|` opens a new window on the right, and `space` `-` opens one below.\n\nTo move to another window, hold `ctrl` and press `h`, `j`, `k` or `l`. The directions are the same as when you move the cursor.",
    [
      ["space -", "open a window below"],
      ["space |", "open a window on the right"],
      ["ctrl+h ctrl+j ctrl+k ctrl+l", "go to the window on the left, below, above, right"],
      ["space w d", "close this window"],
    ],
    windows,
  ),
  lesson(
    files,
    "daily",
    "Save, quit, terminal",
    "ctrl+s",
    "You will use these commands every day. `ctrl+s` saves the file. It works in insert mode too, so you don't have to press `esc` first.\n\n`space` `q` `q` quits Neovim. The next time you start it in the same folder, press `space` `q` `s` to open the files you had open before.",
    [
      ["ctrl+s", "save the file"],
      ["space f n", "create a new file"],
      ["space f t", "open a terminal"],
      ["space q s", "open the files from last time"],
      ["space q q", "quit Neovim"],
    ],
    daily,
  ),
  lesson(
    code,
    "jump",
    "Jump around code",
    "gd gr K",
    "LazyVim can take you from a name to the code that defines it. Put the cursor on the name and press `gd`. To come back, press `ctrl+o`.\n\n`gr` lists all the places where the name is used, and `K` shows its documentation. For this, LazyVim uses a language server, which is a program that understands your code. You need one for each language you work in.",
    [
      ["g d", "go to the definition"],
      ["g r", "list all the uses"],
      ["K", "show the documentation"],
      ["g I", "go to the implementation"],
      ["g y", "go to the definition of the type"],
      ["space s s", "search the functions and other names in this file"],
    ],
    jumps,
  ),
  lesson(
    code,
    "problems",
    "Find problems",
    "]d [d",
    "LazyVim marks the lines that have a problem. Press `]d` to go to the next problem, and `[d` to go to the previous one. To go only to errors, use `]e`.\n\nIn LazyVim, `]` means next and `[` means previous. You will see these two keys again in other lessons.",
    [
      ["] d", "go to the next problem"],
      ["[ d", "go to the previous problem"],
      ["] e", "go to the next error"],
      ["space c d", "show the message for this line"],
      ["space x x", "list all the problems"],
    ],
    problems,
  ),
  lesson(
    code,
    "change",
    "Rename and fix",
    "space c",
    "Commands that start with `space` `c` change your code. For example, to rename a variable, put the cursor on it and press `space` `c` `r`. LazyVim changes the name in every file that uses it.\n\n`space` `c` `a` shows a list of fixes for the code under the cursor. These are called code actions.",
    [
      ["space c r", "rename the name under the cursor"],
      ["space c a", "show the code actions"],
      ["space c f", "format the file"],
      ["space c o", "organize the imports"],
    ],
    change,
  ),
  lesson(
    git,
    "git",
    "Git changes",
    "space g",
    "LazyVim marks the lines you have changed. Git calls a group of changed lines a hunk. Press `]h` to go to the next hunk, and `[h` to go to the previous one.\n\nCommands for the hunk under the cursor start with `space` `g` `h`. For example, `space` `g` `h` `s` stages the hunk, which means it will be in your next commit.",
    [
      ["] h", "go to the next hunk"],
      ["[ h", "go to the previous hunk"],
      ["space g h p", "show what changed in the hunk"],
      ["space g h s", "stage the hunk"],
      ["space g h r", "undo the changes in the hunk"],
      ["space g s", "list the changed files"],
      ["space g b", "show who changed this line"],
    ],
    changes,
  ),
  lesson(
    edits,
    "flash",
    "Flash jumps",
    "s",
    "You can jump to any text you see on the screen. Press `s`, then type the first two letters of the text. A label appears next to each match. Press the letter on the label to jump there.\n\nIn plain Vim, `s` replaces a letter. In LazyVim, use `cl` to do that.",
    [
      ["s", "start a jump"],
      ["a b", "type the first letters of the text"],
      ["label", "press the label to jump there"],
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
    "To move a line up or down, you don't have to delete it and paste it. Hold `alt` and press `j` to move it down, or `k` to move it up. Type a number first to move it more lines.\n\nOn a Mac, `alt` is the option key. In some terminals, you have to turn on a setting before it works.",
    [
      ["alt+j", "move the line down"],
      ["alt+k", "move the line up"],
      ["3 alt+j", "move the line down three lines"],
    ],
    moves,
  ),
  lesson(
    edits,
    "comments",
    "Comments",
    "gcc gco",
    "To turn a line into a comment, press `gcc`. Press `gcc` again to turn it back into code.\n\n`gc` is an operator like `d`, so you can use it with a motion or a text object. For example, `gcip` comments the whole paragraph.",
    [
      ["g c c", "comment this line"],
      ["g c 2 j", "comment this line and the two below"],
      ["g c i p", "comment the paragraph"],
      ["g c o", "add a new comment below"],
      ["g c O", "add a new comment above"],
    ],
    comments,
  ),
  lesson(
    mixed,
    "review",
    "Everyday keys, mixed",
    "mixed",
    "This lesson mixes all the LazyVim keys you have learned so far. These are the keys you will use the most.\n\nThe lessons after this one teach the rest of LazyVim. You can do them in any order.",
    [
      ["space", "start most commands"],
      ["] [", "go to the next or the previous one"],
      ["g", "go to code, or comment code"],
      ["s", "jump to text on the screen"],
    ],
    [openFiles, flashes, buffers, jumps, search, moves, windows, change, daily, comments, problems, changes].flatMap(
      (group) => group,
    ),
  ),
];
