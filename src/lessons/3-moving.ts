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
      "In this lesson, the line numbers show how far each line is from the cursor. To go to a line, type its number and then `j` to go down or `k` to go up.\n\nFor example, if the line you want has the number 5 and is below the cursor, press `5j`. That is much faster than pressing `j` five times.",
    table: [
      ["5 j", "move down five lines"],
      ["5 k", "move up five lines"],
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
    intro:
      "`gg` goes to the first line of the file, and `G` goes to the last line.\n\nTo go to any other line, type its number before `G`. For example, if an error message says line 7, press `7G`.",
    table: [
      ["g g", "go to the first line"],
      ["G", "go to the last line"],
      ["7 G", "go to line 7"],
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
    intro:
      "Most code is split into blocks, with an empty line between them. `}` moves down to the next empty line, and `{` moves up to the previous one.\n\nThis lets you move through a file one block at a time.",
    table: [
      ["}", "move down to the next empty line"],
      ["{", "move up to the previous empty line"],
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
      "In a long file, you can move half a screen at a time. Hold `ctrl` and press `d` to go down, or press `u` to go up.\n\nHalf of the old text stays on the screen, so you can still see where you were.",
    table: [
      ["ctrl+d", "move down half a screen"],
      ["ctrl+u", "move up half a screen"],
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
      "To go to any text in the file, press `/`, type the text and press `enter`. The cursor moves to the next place where that text is found.\n\nYou don't have to type the whole word. The first few letters are often enough. `?` works the same way, but it searches up instead of down.",
    table: [
      ["/", "search down"],
      ["?", "search up"],
      ["enter", "go to the match"],
    ],
    families: [find],
  },
  {
    id: "search-again",
    section: search,
    title: "Next match",
    keys: "n N",
    source: PATTERN,
    intro:
      "The first match is not always the one you want. Press `n` to go to the next match, or `N` to go back to the previous one. You don't have to type the search again.\n\nIf you searched up with `?`, it is the other way around: `n` goes up and `N` goes down.",
    table: [
      ["n", "go to the next match"],
      ["N", "go to the previous match"],
    ],
    families: [findAgain],
  },
  {
    id: "search-word",
    section: search,
    title: "Search this word",
    keys: "* #",
    source: PATTERN,
    intro:
      "To see where a name is used, put the cursor on it and press `*`. The cursor jumps to the next place with the same word. `#` jumps to the previous place.\n\nYou don't have to type the word. After that, you can use `n` and `N`, as with any other search.",
    table: [
      ["*", "go to the next use of this word"],
      ["#", "go to the previous use of this word"],
    ],
    families: [underCursor],
  },
  {
    id: "search-review",
    section: search,
    title: "Search review",
    keys: "mixed",
    source: PATTERN,
    intro:
      "This lesson mixes all the search keys. Read the prompt, then choose the key that fits.\n\nUse `/` or `?` to search for new text. Use `n` or `N` to repeat the last search. Use `*` or `#` to search for the word under the cursor.",
    table: [
      ["/ ?", "search down, or up"],
      ["n N", "go to the next match, or the previous one"],
      ["* #", "go to the next use of this word, or the previous one"],
    ],
    families: [find, findAgain, underCursor],
  },
];
