import { MARKED, chapter, fullLines, help, int, names, on, pick } from "../kit.ts";
import type { Family } from "../types.ts";

const JUMPS: Record<string, string> = {
  G: "to the end",
  gg: "to the top",
  "}": "past this block",
  "{": "above this block",
};

export const jumpBacks: Family[] = [
  on((rng, doc) => {
    const jump = pick(rng, Object.keys(JUMPS));
    return {
      prompt: `You jumped ${JUMPS[jump]} with ${jump}. Go back`,
      cursor: pick(rng, names(doc)).start,
      setup: jump,
      keys: "<C-o>",
    };
  }),
  on((rng, doc) => ({
    prompt: "You made two jumps. Go back to where you began",
    cursor: pick(rng, names(doc)).start,
    setup: pick(rng, ["Ggg", "ggG", "}G", "{gg"]),
    keys: "2<C-o>",
  })),
  on((rng, doc) => {
    const jump = pick(rng, ["G", "gg", "}", "{"]);
    return {
      prompt: "You went back one jump too many. Go forward",
      cursor: pick(rng, names(doc)).start,
      setup: `${jump}<C-o>`,
      keys: "<C-i>",
    };
  }),
];

const brackets = (doc: string) => {
  const open: number[] = [];
  const found: { from: number; to: number }[] = [];
  [...doc].forEach((c, i) => {
    if ("([{".includes(c)) open.push(i);
    if (")]}".includes(c)) found.push({ from: open.pop()!, to: i });
  });
  return found.filter((p) => p.to - p.from > 3);
};

export const matches: Family[] = [
  on((rng, doc) => {
    const { from, to } = pick(rng, brackets(doc));
    return { prompt: "Jump to the matching bracket", cursor: rng() < 0.5 ? from : to, keys: "%" };
  }),
  on((rng, doc) => {
    const far = brackets(doc).filter((p) => doc.slice(p.from, p.to).includes("\n"));
    return far.length > 0 ? { prompt: "Jump to the matching bracket", cursor: pick(rng, far).from, keys: "%" } : null;
  }),
  on((rng, doc) => {
    const { from, to } = pick(rng, brackets(doc));
    return { prompt: MARKED, cursor: rng() < 0.7 ? from : to, keys: "d%" };
  }),
];

export const marks: Family[] = [
  on((rng, doc) => {
    const name = pick(rng, ["a", "b", "m"]);
    return {
      prompt: `Jump back to mark ${name}`,
      cursor: pick(rng, names(doc)).start,
      setup: `m${name}${pick(rng, ["G", "gg", "}", "{", "4j", "4k"])}`,
      keys: `\`${name}`,
    };
  }),
  on((rng, doc) => {
    const name = pick(rng, ["a", "b", "m"]);
    return {
      prompt: `Set mark ${name} on the marked spot`,
      cursor: pick(rng, names(doc)).start,
      keys: `${pick(rng, ["w", "b", "e", "}", "{", "$", "^"])}m${name}`,
      watch: `'${name}`,
    };
  }),
  on((rng, doc) => {
    const line = pick(rng, fullLines(doc));
    const n = int(rng, 1, 3);
    return {
      prompt: "Delete the lines from here to mark a",
      cursor: line.start + line.indent,
      setup: `ma${n}${pick(rng, ["j", "k"])}`,
      keys: "d'a",
    };
  }),
];

export const findYourWayBack = chapter("Find your way back", [
  {
    id: "jump-list",
    title: "Back and forward",
    keys: "ctrl+o ctrl+i",
    source: help("motion"),
    intro:
      "When you move far, for example with a search or with `G`, Vim remembers where you were. Press `ctrl+o` to go back to that place, and `ctrl+i` to go forward again.\n\nVim calls these big moves jumps. Small moves, such as `j` and `w`, are not jumps.",
    table: [
      ["ctrl+o", "go back to where you were"],
      ["ctrl+i", "go forward again"],
      ["2 ctrl+o", "go back two jumps"],
    ],
    families: jumpBacks,
  },
  {
    id: "match-bracket",
    title: "Matching bracket",
    keys: "%",
    source: help("motion"),
    intro:
      "`%` moves from a bracket to the one that belongs to it. Press it again to go back. Use it to see where a block of code starts or ends.\n\nIt works after an operator too. `d%` deletes both brackets and everything between them.",
    table: [
      ["%", "go to the matching bracket"],
      ["d %", "delete both brackets and the text between them"],
    ],
    families: matches,
  },
  {
    id: "marks",
    title: "Marks",
    keys: "m ` '",
    source: help("motion"),
    intro:
      "A mark saves a place in the file, so you can come back to it later. Press `m` and then a letter to set a mark. For example, `ma` sets mark a.\n\nTo go back, press a backtick and the letter. This takes you to the exact place. If you use `'` instead of the backtick, you go to the start of that line.",
    table: [
      ["m a", "set mark a here"],
      ["` a", "go to the exact place of mark a"],
      ["' a", "go to the line of mark a"],
      ["d ' a", "delete from this line to the line of mark a"],
    ],
    families: marks,
  },
]);
