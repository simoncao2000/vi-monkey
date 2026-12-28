import { MARKED, bigWords, cut, fullLines, int, lines, names, on, pick, times, words } from "./kit.ts";
import type { Lesson } from "./types.ts";

const USR2 = "https://vimhelp.org/usr_02.txt.html";
const MOTION = "https://vimhelp.org/motion.txt.html";
const INSERT = "https://vimhelp.org/insert.txt.html";
const CHANGE = "https://vimhelp.org/change.txt.html";

const missingWord = on((rng, doc) => {
  const word = pick(
    rng,
    names(doc).filter((w) => doc[w.end] === " "),
  );
  return {
    prompt: `Type "${word.text} " here, then go back to normal mode`,
    doc: cut(doc, word.start, word.end + 1),
    cursor: word.start,
    keys: `i${word.text} <Esc>`,
  };
});

const hop = (back: string, forward: string, find: typeof words, prompt: string) =>
  on((rng, doc) => {
    const all = find(doc);
    const n = int(rng, 2, 4);
    const i = int(rng, 0, all.length - 1);
    const key = pick(rng, [back, forward]);
    if (key === back ? i < n : i + n >= all.length) return null;
    return { prompt, cursor: all[i]!.start, keys: times(key, n) };
  });

const REACH = "Move the cursor to the marked spot";

export const basics: Lesson[] = [
  {
    id: "modes",
    section: "First steps",
    title: "Modes",
    keys: "i esc",
    source: USR2,
    intro:
      "Vim has several modes. The two you need first are normal mode and insert mode. In normal mode, the keys are commands: they move the cursor and change text. In insert mode, the keys type text, as in any other editor.\n\nVim starts in normal mode. Press `i` to enter insert mode and start typing. When you are done, press `esc` to go back to normal mode.",
    table: [
      ["i", "start typing before the cursor"],
      ["esc", "go back to normal mode"],
    ],
    families: [missingWord],
  },
  {
    id: "hjkl",
    section: "First steps",
    title: "Left, down, up, right",
    keys: "h j k l",
    source: MOTION,
    intro:
      "In normal mode, you move the cursor with four keys: `h` moves left, `j` moves down, `k` moves up and `l` moves right.\n\nThese keys are under your right hand, so you don't have to reach for the arrow keys. It feels slow at first, but it gets easier with practice.",
    table: [
      ["h", "move left"],
      ["j", "move down"],
      ["k", "move up"],
      ["l", "move right"],
    ],
    families: [
      on((rng, doc) => {
        const all = lines(doc);
        const from = pick(rng, all);
        const down = int(rng, 1, 3) * pick(rng, [1, -1]);
        const right = int(rng, 1, 4) * pick(rng, [1, -1]);
        const to = all[from.i + down];
        const col = int(rng, 0, 16);
        const between = all.slice(Math.min(from.i, from.i + down), Math.max(from.i, from.i + down) + 1);
        if (!to || col + right < 0 || between.some((l) => l.text.length <= Math.max(col, col + right))) return null;
        return {
          prompt: REACH,
          cursor: from.start + col,
          keys: times(down > 0 ? "j" : "k", Math.abs(down)) + times(right > 0 ? "l" : "h", Math.abs(right)),
        };
      }),
    ],
  },
  {
    id: "words",
    section: "First steps",
    title: "Word by word",
    keys: "w e b",
    source: MOTION,
    intro:
      'Moving one letter at a time is slow. Press `w` to jump to the next word instead. `b` goes back one word, and `e` goes to the end of a word.\n\nIn Vim, a number like `320`, a name like `user_name` and an empty line each count as a word too. So does punctuation, such as `"` or `)`. Punctuation with no space between, such as `=>` or `")`, is one word. For example, `user.name` is three words: `user`, `.` and `name`.',
    table: [
      ["w", "move to the start of the next word"],
      ["e", "move to the end of the word"],
      ["b", "move back to the start of the word"],
    ],
    families: [
      hop("b", "w", words, REACH),
      on((rng, doc) => {
        const all = words(doc);
        const i = int(rng, 0, all.length - 5);
        return { prompt: REACH, cursor: all[i]!.start, keys: times("e", int(rng, 2, 4)) };
      }),
    ],
  },
  {
    id: "insert-append",
    section: "First steps",
    title: "Before or after",
    keys: "i a",
    source: INSERT,
    intro:
      "There are two ways to start typing next to the cursor. `i` types before the cursor, and `a` types after it.\n\nFor example, to change item to items, put the cursor on the m, press `a` and type s. If you press `i`, the s goes before the m.",
    table: [
      ["i", "type before the cursor"],
      ["a", "type after the cursor"],
    ],
    families: [
      missingWord,
      on((rng, doc) => {
        const word = pick(rng, names(doc, 5));
        const n = int(rng, 1, 3);
        const tail = word.text.slice(-n);
        return {
          prompt: `Add "${tail}" after the cursor`,
          doc: cut(doc, word.end - n, word.end),
          cursor: word.end - n - 1,
          keys: `a${tail}<Esc>`,
        };
      }),
    ],
  },
  {
    id: "line-ends",
    section: "Into insert mode",
    title: "Start and end of the line",
    keys: "I A",
    source: INSERT,
    intro:
      "You often need to add something at the start or the end of a line, such as a missing semicolon. `I` moves to the start of the line and lets you type there. `A` does the same at the end of the line.\n\nBoth keys work from anywhere on the line, so you don't have to move first.",
    table: [
      ["I", "type at the start of the line, after the indentation"],
      ["A", "type at the end of the line"],
    ],
    families: [
      on((rng, doc) => {
        const line = pick(
          rng,
          fullLines(doc).filter((l) => /[;,]$/.test(l.text)),
        );
        const end = line.text.at(-1)!;
        return {
          prompt: `Add "${end}" to the end of this line`,
          doc: cut(doc, line.end - 1, line.end),
          cursor: line.start + int(rng, line.indent, line.text.length - 4),
          keys: `A${end}<Esc>`,
        };
      }),
      on((rng, doc) => {
        const line = pick(
          rng,
          fullLines(doc).filter((l) => l.text.length - l.indent > 8),
        );
        return {
          prompt: `Comment out this line with "// "`,
          cursor: line.start + int(rng, line.indent + 3, line.text.length - 2),
          keys: "I// <Esc>",
        };
      }),
    ],
  },
  {
    id: "open-lines",
    section: "Into insert mode",
    title: "Open a new line",
    keys: "o O",
    source: INSERT,
    intro:
      "To add a new line of code, press `o`. It opens an empty line below the current one and puts you in insert mode, so you can type right away. `O` opens a line above.\n\nThe cursor can be anywhere on the line. The line itself does not change.",
    table: [
      ["o", "open a new line below, and type"],
      ["O", "open a new line above, and type"],
    ],
    families: [
      on((rng, doc) => {
        const line = pick(rng, fullLines(doc));
        const text = pick(rng, ["log(id);", "save();", "// todo", "check(it);", "let n = 0;"]);
        const [key, where] = pick(rng, [
          ["o", "below"],
          ["O", "above"],
        ] as const);
        return {
          prompt: `Add the line "${text}" ${where} this one`,
          cursor: line.start + int(rng, line.indent, line.text.length - 1),
          keys: `${key}${text}<Esc>`,
        };
      }),
    ],
  },
  {
    id: "small-fixes",
    section: "Into insert mode",
    title: "Fix one letter",
    keys: "x r",
    source: CHANGE,
    intro:
      "To fix one letter, you don't need insert mode. `x` deletes the letter under the cursor. `r` replaces it with the next key you press.\n\nFor example, to change cat to cut, put the cursor on the a, press `r` and then `u`. You stay in normal mode.",
    table: [
      ["x", "delete the letter under the cursor"],
      ["r", "replace the letter with the next key you press"],
    ],
    families: [
      on((rng, doc) => {
        const word = pick(rng, names(doc, 4));
        const at = word.start + int(rng, 1, word.text.length - 2);
        const extra = times(pick(rng, ["q", "z", "x"]), int(rng, 1, 2));
        return { prompt: MARKED, doc: cut(doc, at, at, extra), cursor: at, keys: times("x", extra.length) };
      }),
      on((rng, doc) => {
        const word = pick(rng, names(doc, 4));
        const at = word.start + int(rng, 1, word.text.length - 2);
        const wrong = pick(rng, ["q", "z", "x"]);
        if (doc[at] === wrong) return null;
        return {
          prompt: `Replace this letter with "${doc[at]}" to spell "${word.text}"`,
          doc: cut(doc, at, at + 1, wrong),
          cursor: at,
          keys: `r${doc[at]}`,
        };
      }),
    ],
  },
  {
    id: "substitute",
    section: "Into insert mode",
    title: "Replace and keep typing",
    keys: "s S C",
    source: CHANGE,
    intro:
      "These keys delete some text and put you in insert mode, so you can type the new text right away. `s` deletes one letter. `S` deletes all the text on the line. `C` deletes from the cursor to the end of the line.\n\nWhen you are done typing, press `esc`.",
    table: [
      ["s", "replace one letter with new text"],
      ["S", "replace the whole line"],
      ["C", "replace from the cursor to the end of the line"],
    ],
    families: [
      on((rng, doc) => {
        const at = pick(
          rng,
          words(doc).filter((w) => /^[+\-*/<>=]$/.test(w.text)),
        );
        if (!at) return null;
        const next = pick(rng, ["===", "<=", ">=", "&&", "||"]);
        return { prompt: `Replace "${at.text}" with "${next}"`, cursor: at.start, keys: `s${next}<Esc>` };
      }),
      on((rng, doc) => {
        const line = pick(rng, fullLines(doc));
        const text = pick(rng, ["return null;", "skip();", "// removed", "done();"]);
        return {
          prompt: `Replace the whole line with "${text}"`,
          cursor: line.start + int(rng, line.indent, line.text.length - 1),
          keys: `S${text}<Esc>`,
        };
      }),
      on((rng, doc) => {
        const line = pick(
          rng,
          fullLines(doc).filter((l) => l.text.includes(" = ")),
        );
        if (!line) return null;
        const text = pick(rng, ["null;", "0;", "[];", "true;"]);
        return {
          prompt: `Change the rest of the line to "${text}"`,
          cursor: line.start + line.text.indexOf(" = ") + 3,
          keys: `C${text}<Esc>`,
        };
      }),
    ],
  },
  {
    id: "big-words",
    section: "Along the line",
    title: "Bigger words",
    keys: "W E B",
    source: MOTION,
    intro:
      "`w` stops at every dot and bracket, so you need many presses to cross a line of code. `W` only stops after a space, so it moves much faster.\n\nFor example, `items.map((x)` has no spaces in it. `W` jumps over all of it with one press, but `w` needs six. `E` and `B` skip punctuation in the same way.",
    table: [
      ["W", "move to the first character after a space"],
      ["E", "move to the last character before a space"],
      ["B", "move back to the first character after a space"],
    ],
    families: [
      hop("B", "W", bigWords, REACH),
      on((rng, doc) => {
        const all = bigWords(doc);
        const i = int(rng, 0, all.length - 5);
        return { prompt: REACH, cursor: all[i]!.start, keys: times("E", int(rng, 1, 3)) };
      }),
    ],
  },
  {
    id: "line-jumps",
    section: "Along the line",
    title: "Line start and line end",
    keys: "0 ^ $",
    source: MOTION,
    intro:
      "You can go to the start or the end of a line with one key. `$` moves to the end. `0` moves to the first column, and `^` moves to the first character that is not a space.\n\nWhen a line is indented, `0` and `^` go to different places. `0` goes to the very start of the line, and `^` goes to the start of the code.",
    table: [
      ["0", "move to the first column"],
      ["^", "move to the first character that is not a space"],
      ["$", "move to the end of the line"],
    ],
    families: [
      on((rng, doc) => {
        const key = pick(rng, ["0", "^", "$"]);
        const line = pick(
          rng,
          fullLines(doc).filter((l) => l.text.length > 12 && (key === "$" || l.indent > 0)),
        );
        if (!line) return null;
        return { prompt: REACH, cursor: line.start + int(rng, line.indent + 4, line.text.length - 4), keys: key };
      }),
    ],
  },
  {
    id: "find-char",
    section: "Along the line",
    title: "Find a character",
    keys: "f F ; ,",
    source: MOTION,
    intro:
      "When you can see where you want to go on the line, use `f`. Press `f`, then the character you want to go to. For example, `f` and then `(` moves to the next opening bracket.\n\nIf that is not the right one, press `;` to go to the next match. `F` works the same way, but it searches to the left. These keys only search the current line.",
    table: [
      ["f", "move forward to a character"],
      ["F", "move back to a character"],
      [";", "go to the next match"],
      [",", "go to the next match in the other direction"],
    ],
    families: [
      on((rng, doc) => {
        const line = pick(
          rng,
          fullLines(doc).filter((l) => l.text.length > 16),
        );
        const forward = rng() < 0.65;
        const from = int(rng, line.indent, line.text.length - 1);
        const to = int(rng, line.indent, line.text.length - 1);
        const char = line.text[to]!;
        if (char === " " || char === "<" || (forward ? to - from < 4 : from - to < 4)) return null;
        const between = forward ? line.text.slice(from + 1, to) : line.text.slice(to + 1, from);
        const skips = between.split(char).length - 1;
        if (skips > 2) return null;
        return { prompt: REACH, cursor: line.start + from, keys: `${forward ? "f" : "F"}${char}${times(";", skips)}` };
      }),
    ],
  },
  {
    id: "till-char",
    section: "Along the line",
    title: "Stop just before",
    keys: "t T",
    source: MOTION,
    intro:
      "`t` works like `f`, but it stops just before the character. For example, `t` and then `)` stops right before the next closing bracket. `T` does the same to the left.\n\nThis is useful when you delete text. You can delete everything up to a bracket and still keep the bracket. You will learn how in the next lesson.",
    table: [
      ["t", "move forward, and stop just before a character"],
      ["T", "move back, and stop just after a character"],
    ],
    families: [
      on((rng, doc) => {
        const line = pick(
          rng,
          fullLines(doc).filter((l) => l.text.length > 16),
        );
        const forward = rng() < 0.65;
        const from = int(rng, line.indent, line.text.length - 1);
        const char = pick(rng, ["(", ")", "[", "]", "{", "}", ".", ",", ";", '"', "="]);
        const to = forward ? line.text.indexOf(char, from + 1) : line.text.lastIndexOf(char, from - 1);
        if (to < 0 || Math.abs(to - from) < 5) return null;
        return { prompt: REACH, cursor: line.start + from, keys: `${forward ? "t" : "T"}${char}` };
      }),
    ],
  },
];
