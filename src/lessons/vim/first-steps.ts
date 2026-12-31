import { chapter, cut, help, int, lines, names, on, pick, times, words } from "../kit.ts";
import { REACH, hop } from "./kit.ts";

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

export const firstSteps = chapter("First steps", [
  {
    id: "modes",
    title: "Modes",
    keys: "i esc",
    source: help("usr_02"),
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
    title: "Left, down, up, right",
    keys: "h j k l",
    source: help("motion"),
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
    title: "Word by word",
    keys: "w e b",
    source: help("motion"),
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
    title: "Before or after",
    keys: "i a",
    source: help("insert"),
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
]);
