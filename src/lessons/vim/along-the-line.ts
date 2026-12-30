import { bigWords, chapter, fullLines, help, int, on, pick, times } from "../kit.ts";
import { REACH, hop } from "./kit.ts";

export const alongTheLine = chapter("Along the line", [
  {
    id: "big-words",
    title: "Bigger words",
    keys: "W E B",
    source: help("motion"),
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
    title: "Line start and line end",
    keys: "0 ^ $",
    source: help("motion"),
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
    title: "Find a character",
    keys: "f F ; ,",
    source: help("motion"),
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
    title: "Stop just before",
    keys: "t T",
    source: help("motion"),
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
]);
