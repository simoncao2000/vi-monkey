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
      "Vim starts in normal mode, where keys are commands and not text. Press `i` to enter insert mode and type. Press `esc` to go back. Most of your time is spent in normal mode, so return to it as soon as you stop typing.",
    table: [
      ["i", "start typing before the cursor"],
      ["esc", "back to normal mode"],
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
      "These four keys sit under your right hand, so you never reach for the arrows. `j` has a small tail that points down. `h` is on the left and `l` is on the right.",
    table: [
      ["h", "left"],
      ["j", "down"],
      ["k", "up"],
      ["l", "right"],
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
      "Jumping by words is much faster than moving by letters. Punctuation counts as its own word, so user.name is three words.",
    table: [
      ["w", "start of the next word"],
      ["e", "end of the word"],
      ["b", "back to the start of a word"],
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
      "`i` types before the cursor and `a` types after it. When the cursor sits on the last letter of a word, `a` lets you add to the end of it.",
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
      "The capital versions jump first and then start typing. They work from anywhere on the line, so you don't need to move there yourself.",
    table: [
      ["I", "type before the first character of the line"],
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
      "Both keys make an empty line and put you straight into insert mode. Lowercase opens below, and the capital opens above.",
    table: [
      ["o", "new line below"],
      ["O", "new line above"],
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
      "For a single wrong letter you don't need insert mode at all. `x` removes the letter under the cursor, and `r` swaps it for the next key you press.",
    table: [
      ["x", "delete the letter under the cursor"],
      ["r", "replace it with the next key"],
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
      "These delete something and leave you in insert mode, ready to type the new text. The bigger the letter, the more it removes.",
    table: [
      ["s", "replace one letter"],
      ["S", "replace the whole line"],
      ["C", "replace to the end of the line"],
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
      "The capital versions only stop at spaces. Punctuation no longer splits a word, so they fly over things like items.map((x) in one jump.",
    table: [
      ["W", "start of the next word, spaces only"],
      ["E", "end of the word, spaces only"],
      ["B", "back one word, spaces only"],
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
      "Three keys cover both ends of a line. `0` goes to the very first column, even if it is a space. `^` goes to the first real character.",
    table: [
      ["0", "first column"],
      ["^", "first character that is not a space"],
      ["$", "end of the line"],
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
      "Look at where you want to go, then press `f` and that character. If the first match is not the right one, `;` jumps to the next. This only searches the current line.",
    table: [
      ["f", "forward to a character"],
      ["F", "back to a character"],
      [";", "same search again"],
      [",", "same search, other direction"],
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
      '`t` works like `f` but stops one character short. That sounds small, but it is very useful with commands later: "delete until the bracket" should not eat the bracket.',
    table: [
      ["t", "forward, stop before a character"],
      ["T", "back, stop after a character"],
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
