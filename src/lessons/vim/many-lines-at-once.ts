import { MARKED, chapter, cut, fullLines, help, int, lines, on, pick, times } from "../kit.ts";
import type { Family, Rng } from "../types.ts";
import { these } from "./kit.ts";

/** Lines in a row with the same indent. */
const block = (rng: Rng, doc: string) => {
  const all = lines(doc);
  const first = pick(rng, fullLines(doc));
  const group = all.slice(first.i, first.i + int(rng, 3, 4));
  return group.length > 2 && group.every((l) => l.text.trim() && l.indent === first.indent) ? group : null;
};

const LISTS = [
  ["apples", "bread", "coffee", "honey", "rice", "tea"],
  ["Hanoi", "Lima", "Oslo", "Paris", "Quito", "Tokyo"],
  ["login()", "loadCart()", "addCoupon()", "pay()", "printReceipt()", "logout()"],
  ["red", "orange", "yellow", "green", "blue", "violet"],
  ["const a = 1", "const bee = 22", "const sea = 333", "const dee = 4", "const e = 55", "const eff = 6"],
];

/** A plain list, starting on a line with at least `n` lines from there on. */
const inList = (rng: Rng, n: number) => {
  const list = pick(rng, LISTS);
  const doc = list.join("\n");
  return { doc, cursor: lines(doc)[int(rng, 0, list.length - n)]!.start };
};

const PREFIXES = ["// ", "- ", "# "];

const DECLARATIONS = [
  ["width = 320", "height = 180", "depth = 12", "margin = 8", "padding = 4", "border = 1"],
  ['first = "Mia"', 'last = "Tran"', "age = 31", 'city = "Hanoi"', "admin = false", "visits = 7"],
  ["row = 0", "column = 0", "score = 100", "lives = 3", 'level = "easy"', "paused = true"],
];

const prefixed = (rng: Rng, doc: string, prefix: string) => {
  const group = block(rng, doc);
  if (!group) return null;
  let text = doc;
  for (const l of group.toReversed()) text = cut(text, l.start + l.indent, l.start + l.indent, prefix);
  const starts = group.map((l, i) => l.start + l.indent + i * prefix.length);
  return { doc: text, starts };
};

export const blocks: Family[] = [
  on((rng, plain) => {
    const prefix = pick(rng, PREFIXES);
    const made = prefixed(rng, plain, prefix);
    if (!made) return null;
    const { doc, starts } = made;
    return {
      prompt: MARKED,
      doc,
      cursor: starts[0]!,
      keys: `<C-v>${starts.length - 1}j${times("l", prefix.length - 1)}d`,
      spots: starts.map((s) => [s, s + prefix.length]),
    };
  }),
  (rng) => {
    const doc = pick(rng, DECLARATIONS)
      .map((l) => `let ${l};`)
      .join("\n");
    const first = int(rng, 0, 2);
    const starts = lines(doc)
      .slice(first, first + int(rng, 3, 4))
      .map((l) => l.start);
    const next = pick(rng, ["var", "const"]);
    return {
      prompt: `Change each marked "let" to "${next}"`,
      doc,
      cursor: starts[0]!,
      keys: `<C-v>${starts.length - 1}jec${next}<Esc>`,
      spots: starts.map((s) => [s, s + 3]),
    };
  },
];

export const blockInserts: Family[] = [
  on((rng, doc) => {
    const group = block(rng, doc);
    const text = pick(rng, ["// ", "# ", "- "]);
    return (
      group && {
        prompt: `Put "${text}" in front of ${these(group.length)}`,
        cursor: group[0]!.start + group[0]!.indent,
        keys: `<C-v>${group.length - 1}jI${text}<Esc>`,
        spots: [],
      }
    );
  }),
  (rng) => {
    const n = int(rng, 3, 5);
    const text = pick(rng, [";", ",", " +"]);
    return {
      ...inList(rng, n),
      prompt: `Add "${text}" to the end of ${these(n)}`,
      keys: `<C-v>${n - 1}j$A${text}<Esc>`,
      spots: [],
    };
  },
];

const MACROS = [
  { does: 'adds ";" to a line', keys: "A;<Esc>j", undo: "u" },
  { does: 'puts "- " in front of a line', keys: "I- <Esc>j", undo: "u" },
  { does: "wraps a line in quotes", keys: 'I"<Esc>A"<Esc>j', undo: "uu" },
];

export const playMacros: Family = (rng) => {
  const n = int(rng, 1, 5);
  const { does, keys, undo } = pick(rng, MACROS);
  return {
    ...inList(rng, Math.min(n + 1, 6)),
    prompt: `Macro a ${does} and moves down. Run it on ${n === 1 ? "this line" : these(n)}`,
    setup: `qa${keys}q${undo}`,
    keys: `${n === 1 ? "" : n}@a`,
    spots: [],
  };
};

const recordMacros: Family = (rng) => {
  const n = int(rng, 3, 5);
  const [prompt, keys] = pick(rng, [
    ["Wrap LINES in quotes, with a comma after each", 'I"<Esc>A",<Esc>j'],
    ["Put [ in front of LINES and ] after each", "I[<Esc>A]<Esc>j"],
    ["Put run( in front of LINES and ); after each", "Irun(<Esc>A);<Esc>j"],
  ] as const);
  return {
    ...inList(rng, Math.min(n + 1, 6)),
    prompt: prompt.replace("LINES", these(n)),
    keys: `qa${keys}q${n - 1}@a`,
    spots: [],
  };
};

export const manyLinesAtOnce = chapter("Many lines at once", [
  {
    id: "visual-block",
    title: "Select a block",
    keys: "ctrl+v",
    source: help("visual"),
    intro:
      "`ctrl+v` selects a block of text: the same columns on several lines. Press `j` to add more lines, and `l` to make the block wider.\n\nThen press an operator. `d` deletes the block. `c` replaces it, and the text you type goes on every line when you press `esc`.",
    table: [
      ["ctrl+v", "start selecting a block"],
      ["2 j", "add two lines below"],
      ["d", "delete the block"],
      ["c", "replace the block on every line"],
    ],
    families: blocks,
  },
  {
    id: "block-insert",
    title: "Type on many lines",
    keys: "ctrl+v I A",
    source: help("visual"),
    intro:
      "You can add the same text to many lines at once. Press `ctrl+v` and select the lines with `j`. Then press `I`, type the text and press `esc`. The text goes on every line after you press `esc`.\n\nTo add text at the end of the lines, press `$` and then `A` instead of `I`.",
    table: [
      ["ctrl+v 2 j I", "add text in front of three lines"],
      ["ctrl+v 2 j $ A", "add text at the end of three lines"],
      ["esc", "finish, and add the text to every line"],
    ],
    families: blockInserts,
  },
  {
    id: "play-macro",
    title: "Play a macro",
    keys: "@a",
    source: help("repeat"),
    intro:
      "A macro is a list of keys that Vim has recorded. When you play it, Vim presses those keys for you. In this lesson, a macro is already recorded in register a. Press `@a` to play it.\n\nThis macro changes one line and then moves to the next one. So `3@a` changes three lines.",
    table: [
      ["@ a", "play macro a"],
      ["3 @ a", "play macro a three times"],
      ["@ @", "play the last macro again"],
    ],
    families: [playMacros],
  },
  {
    id: "record-macro",
    title: "Record a macro",
    keys: "q",
    source: help("repeat"),
    intro:
      "To record a macro, press `q` and then a letter. For example, `qa` starts recording in register a. Make your change, move to the next line and press `q` to stop.\n\nNow you can play it on the other lines. Because the macro ends on the next line, `3@a` makes the same change on three more lines.",
    table: [
      ["q a", "start recording macro a"],
      ["q", "stop recording"],
      ["3 @ a", "play macro a three times"],
    ],
    families: [recordMacros],
  },
]);
