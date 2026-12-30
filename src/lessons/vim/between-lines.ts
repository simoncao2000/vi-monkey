import { chapter, fullLines, help, int, lines, on, pick, times } from "../kit.ts";
import { LONG } from "../snippets.ts";
import { REACH } from "./kit.ts";

export const betweenLines = chapter("Between lines", [
  {
    id: "relative-jumps",
    title: "Jump by line count",
    keys: "5j 5k",
    source: help("motion"),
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
    title: "Go to a line",
    keys: "gg G 7G",
    source: help("motion"),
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
    title: "Jump by block",
    keys: "{ }",
    source: help("motion"),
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
    title: "Scroll half a page",
    keys: "ctrl+d ctrl+u",
    source: help("scroll"),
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
]);
