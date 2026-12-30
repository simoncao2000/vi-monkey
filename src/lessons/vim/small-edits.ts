import { chapter, cut, fullLines, help, int, lines, names, on, pick, times } from "../kit.ts";
import type { Family } from "../types.ts";
import { these } from "./kit.ts";

export const redos = on((rng, doc) => {
  const n = int(rng, 1, 3);
  const edit = pick(rng, ["dw", "x", "D"]);
  const count = edit === "D" ? 1 : n;
  return {
    prompt: count === 1 ? "You undid a delete. Redo it" : `You undid ${count} deletes. Redo them all`,
    cursor: pick(rng, names(doc, 4)).start,
    setup: times(edit, count) + times("u", count),
    keys: times("<C-r>", count),
  };
});

export const joins = on((rng, doc) => {
  const all = lines(doc);
  const line = pick(rng, fullLines(doc));
  const n = int(rng, 1, 3);
  if (all.slice(line.i, line.i + n + 1).filter((l) => l.text.trim()).length <= n) return null;
  return {
    prompt: `Join this line with the next${n === 1 ? "" : ` ${n}`}`,
    cursor: line.start + int(rng, line.indent, line.text.length - 1),
    keys: n === 1 ? "J" : `${n + 1}J`,
  };
});

export const cases: Family[] = [
  on((rng, doc) => {
    const word = pick(
      rng,
      names(doc, 4).filter((w) => /^[a-z]/.test(w.text)),
    );
    return { prompt: `Give "${word.text}" a capital first letter`, cursor: word.start, keys: "~" };
  }),
  on((rng, doc) => {
    const word = pick(rng, names(doc, 4));
    return {
      prompt: `Make "${word.text}" all capitals`,
      cursor: word.start + int(rng, 1, word.text.length - 1),
      keys: "gUiw",
    };
  }),
  on((rng, doc) => {
    const word = pick(rng, names(doc, 4));
    const loud = word.text.toUpperCase();
    return {
      prompt: `Make "${loud}" all lowercase`,
      doc: cut(doc, word.start, word.end, loud),
      cursor: word.start + int(rng, 1, loud.length - 1),
      keys: "guiw",
    };
  }),
  on((rng, doc) => {
    const line = pick(
      rng,
      fullLines(doc).filter((l) => l.text.length > 12),
    );
    return {
      prompt: "Make this whole line capitals",
      cursor: line.start + int(rng, line.indent, line.text.length - 1),
      keys: "gUU",
    };
  }),
];

export const indents = on((rng, doc) => {
  const all = lines(doc);
  const line = pick(rng, fullLines(doc));
  const n = int(rng, 1, 3);
  const group = all.slice(line.i, line.i + n);
  if (group.length < n || group.some((l) => !l.text.trim())) return null;
  const out = group.every((l) => l.indent >= 2) && rng() < 0.6;
  return {
    prompt: `${out ? "Unindent" : "Indent"} ${n === 1 ? "this line" : these(n)}`,
    cursor: line.start + int(rng, line.indent, line.text.length - 1),
    keys: (n === 1 ? "" : n) + (out ? "<<" : ">>"),
  };
});

export const numbers = on((rng, doc) => {
  const line = pick(
    rng,
    fullLines(doc).filter((l) => /\b\d+\b/.test(l.text)),
  );
  if (!line) return null;
  const at = line.text.search(/\d/);
  const from = Number(line.text.slice(at).match(/^\d+/)![0]);
  const by = pick(rng, [1, 1, 2, 5, 10]);
  const down = from >= by && rng() < 0.5;
  return {
    prompt: `Change ${from} to ${down ? from - by : from + by}`,
    cursor: line.start + int(rng, line.indent, at),
    keys: `${by === 1 ? "" : by}${down ? "<C-x>" : "<C-a>"}`,
  };
});

export const smallEdits = chapter("Small edits", [
  {
    id: "redo",
    title: "Redo",
    keys: "ctrl+r",
    source: help("undo"),
    intro:
      "You already know that `u` undoes your last change. If you undo too much, press `ctrl+r` to get the change back. This is called redo.\n\nYou can press each key more than once to go back and forward through your changes.",
    table: [
      ["u", "undo your last change"],
      ["ctrl+r", "redo the change you undid"],
    ],
    families: [redos],
  },
  {
    id: "join-lines",
    title: "Join lines",
    keys: "J",
    source: help("change"),
    intro:
      "To join two lines into one, press `J`. It moves the next line to the end of the current line and puts a space between them.\n\nYou can add a number to join more lines. The current line counts too, so `3J` joins three lines.",
    table: [
      ["J", "join this line and the next one"],
      ["3 J", "join three lines"],
    ],
    families: [joins],
  },
  {
    id: "change-case",
    title: "Capitals",
    keys: "~ gU gu",
    source: help("change"),
    intro:
      "`~` changes one letter from small to capital, or from capital to small.\n\nTo change more text, use `gU` for capital letters and `gu` for small letters. They are operators like `d`, so you add a motion or a text object. For example, `gUiw` changes the whole word to capitals.",
    table: [
      ["~", "change the case of one letter"],
      ["g U i w", "change the word to capital letters"],
      ["g u i w", "change the word to small letters"],
      ["g U U", "change the line to capital letters"],
    ],
    families: cases,
  },
  {
    id: "indent-lines",
    title: "Indent lines",
    keys: ">> <<",
    source: help("change"),
    intro:
      "`>>` indents the line: it moves the text one step to the right. `<<` moves it one step back to the left. The cursor can be anywhere on the line.\n\nAdd a number to move more lines. For example, `3>>` indents the current line and the two lines below it.",
    table: [
      ["> >", "indent the line"],
      ["< <", "move the line back to the left"],
      ["3 > >", "indent three lines"],
    ],
    families: [indents],
  },
  {
    id: "numbers",
    title: "Count up and down",
    keys: "ctrl+a ctrl+x",
    source: help("change"),
    intro:
      "To change a number, you don't have to type it again. `ctrl+a` adds 1 to it, and `ctrl+x` subtracts 1. Type a number first to add more: `5` and then `ctrl+a` adds 5.\n\nYou don't have to move to the number first. If the cursor is not on one, Vim uses the next number on the line.",
    table: [
      ["ctrl+a", "add 1"],
      ["ctrl+x", "subtract 1"],
      ["5 ctrl+a", "add 5"],
    ],
    families: [numbers],
  },
]);
