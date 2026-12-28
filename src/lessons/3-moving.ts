import { LONG, fullLines, int, lines, names, on, pick, times } from "./kit.ts";
import type { Family, Lesson } from "./types.ts";

const MOTION = "https://vimhelp.org/motion.txt.html";
const SCROLL = "https://vimhelp.org/scroll.txt.html";
const PATTERN = "https://vimhelp.org/pattern.txt.html";
const REACH = "Move the cursor to the marked spot";
const vertical = "Between lines";
const search = "Search";

/** The shortest prefix (3+ letters) whose next match from `from` is the target. */
const prefixFor = (doc: string, word: string, target: number, from: number, forward: boolean) => {
  for (let n = 3; n <= word.length; n++) {
    const text = word.slice(0, n);
    const hit = forward ? doc.indexOf(text, from + 1) : doc.lastIndexOf(text, from - 1);
    if (hit === target) return text;
  }
  return null;
};

const find: Family = on((rng, doc) => {
  const forward = rng() < 0.6;
  const target = pick(rng, names(doc, 4));
  const from = pick(rng, fullLines(doc));
  const cursor = from.start + from.indent;
  if (forward ? target.start - cursor < 40 : cursor - target.start < 40) return null;
  const text = prefixFor(doc, target.text, target.start, cursor, forward);
  if (!text) return null;
  return {
    prompt: `Search ${forward ? "forward" : "back"} for "${text}"`,
    cursor,
    keys: `${forward ? "/" : "?"}${text}<CR>`,
  };
});

const repeated = (doc: string) => {
  const seen = new Map<string, number[]>();
  for (const w of names(doc, 3)) seen.set(w.text, [...(seen.get(w.text) ?? []), w.start]);
  return [...seen].filter(([text, at]) => at.length >= 3 && doc.split(text).length - 1 === at.length);
};

const findAgain: Family = on((rng, doc) => {
  const [text, at] = pick(rng, repeated(doc)) ?? [];
  if (!text || !at) return null;
  const from = pick(
    rng,
    fullLines(doc).filter((l) => l.start + l.indent < at[0]!),
  );
  if (!from) return null;
  const n = int(rng, 1, at.length - 1);
  return {
    prompt: `Search for "${text}" and stop at the marked one`,
    cursor: from.start + from.indent,
    keys: `/${text}<CR>${times("n", n)}`,
  };
});

const underCursor: Family = on((rng, doc) => {
  const [text, at] = pick(rng, repeated(doc)) ?? [];
  if (!text || !at) return null;
  const i = int(rng, 0, at.length - 1);
  const key = pick(rng, ["*", "#"]);
  const n = int(rng, 1, 2);
  if (key === "*" ? i + n >= at.length : i < n) return null;
  return { prompt: `Jump to the marked "${text}"`, cursor: at[i]!, keys: times(key, n) };
});

export const moving: Lesson[] = [
  {
    id: "relative-jumps",
    section: vertical,
    title: "Jump by line count",
    keys: "5j 5k",
    source: MOTION,
    relative: true,
    intro:
      "The numbers beside the code show how far away each line is. Read the number next to your target, then type it before `j` or `k`.",
    table: [
      ["5 j", "5 lines down"],
      ["5 k", "5 lines up"],
    ],
    families: [
      on((rng, doc) => {
        const all = lines(doc);
        const from = pick(rng, all);
        const n = int(rng, 3, 7);
        const down = rng() < 0.5;
        const to = all[from.i + (down ? n : -n)];
        if (!to || !to.text || !from.text) return null;
        return { prompt: REACH, cursor: from.start + from.indent, keys: `${n}${down ? "j" : "k"}` };
      }),
    ],
  },
  {
    id: "absolute-jumps",
    section: vertical,
    title: "Go to a line",
    keys: "gg G 7G",
    source: MOTION,
    intro: "When you know the line number, for example from an error message, go straight to it.",
    table: [
      ["g g", "first line"],
      ["G", "last line"],
      ["7 G", "line 7"],
    ],
    families: [
      on((rng, doc) => {
        const all = lines(doc);
        const from = all[int(rng, 2, all.length - 3)]!;
        const n = int(rng, 2, Math.min(9, all.length - 1));
        const [keys, prompt] = pick(rng, [
          ["gg", "Go to the first line"],
          ["G", "Go to the last line"],
          [`${n}G`, `Go to line ${n}`],
          [`${n}G`, `Go to line ${n}`],
        ] as const);
        if (!from.text || (keys.endsWith("G") && keys.length > 1 && Math.abs(n - 1 - from.i) < 2)) return null;
        return { prompt, cursor: from.start + from.indent, keys };
      }),
    ],
  },
  {
    id: "paragraph-jumps",
    section: vertical,
    title: "Jump by block",
    keys: "{ }",
    source: MOTION,
    intro: "Code is usually split into blocks by empty lines. These keys hop from one empty line to the next.",
    table: [
      ["}", "next empty line"],
      ["{", "previous empty line"],
    ],
    families: [
      on((rng, doc) => {
        const from = pick(rng, fullLines(doc));
        const gaps = lines(doc).filter((l) => l.text === "");
        const key = pick(rng, ["{", "}"]);
        const n = int(rng, 1, 2);
        const ahead = gaps.filter((g) => (key === "}" ? g.i > from.i + 1 : g.i < from.i - 1)).length;
        if (ahead < n) return null;
        return { prompt: REACH, cursor: from.start + from.indent, keys: times(key, n) };
      }),
    ],
  },
  {
    id: "half-pages",
    section: vertical,
    title: "Scroll half a page",
    keys: "ctrl+d ctrl+u",
    source: SCROLL,
    intro:
      "For longer files, move half a screen at a time. Your eyes keep their place because half of the old text is still visible.",
    table: [
      ["ctrl+d", "half a screen down"],
      ["ctrl+u", "half a screen up"],
    ],
    families: [
      (rng) => {
        const all = lines(LONG);
        const from = all[int(rng, 0, all.length - 1)]!;
        const down = rng() < 0.5;
        const n = int(rng, 1, 2);
        if (!from.text || (down ? from.i + 7 * n > all.length - 8 : from.i < 7 * n + 14)) return null;
        return {
          prompt: `Move ${n === 1 ? "half a screen" : "one full screen"} ${down ? "down" : "up"}`,
          doc: LONG,
          cursor: from.start + from.indent,
          keys: times(down ? "<C-d>" : "<C-u>", n),
        };
      },
    ],
  },
  {
    id: "search",
    section: search,
    title: "Search",
    keys: "/ ?",
    source: PATTERN,
    intro:
      "Search is often the fastest way to move. Press `/`, type a few letters of what you are looking at, and press `enter`. You rarely need the whole word.",
    table: [
      ["/", "search forward"],
      ["?", "search back"],
      ["enter", "jump to the match"],
    ],
    families: [find],
  },
  {
    id: "search-again",
    section: search,
    title: "Next match",
    keys: "n N",
    source: PATTERN,
    intro: "After a search, `n` takes you to the next match. If you go too far, `N` goes back.",
    table: [
      ["n", "next match"],
      ["N", "previous match"],
    ],
    families: [findAgain],
  },
  {
    id: "search-word",
    section: search,
    title: "Search this word",
    keys: "* #",
    source: PATTERN,
    intro: "Put the cursor on a name and jump to the next place it is used, without typing it.",
    table: [
      ["*", "next use of this word"],
      ["#", "previous use of this word"],
    ],
    families: [underCursor],
  },
  {
    id: "search-review",
    section: search,
    title: "Search review",
    keys: "mixed",
    source: PATTERN,
    intro: "All the search keys, mixed. Read the prompt first, then choose.",
    table: [
      ["/ ?", "search forward or back"],
      ["n N", "next or previous match"],
      ["* #", "next or previous use of this word"],
    ],
    families: [find, findAgain, underCursor],
  },
];
