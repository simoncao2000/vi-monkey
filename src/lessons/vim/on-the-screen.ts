import { chapter, help, int, lines } from "../kit.ts";
import { LONG } from "../snippets.ts";
import type { Draft, Family } from "../types.ts";

const HEIGHT = 14;

// ROWS in src/vim/editor.ts
/** Starts with the cursor well away from `target`, so no exercise begins at its goal. */
const screens =
  (target: number, draft: Omit<Draft, "doc" | "cursor" | "top">): Family =>
  (rng) => {
    const all = lines(LONG);
    const row = int(rng, 0, HEIGHT - 1);
    const line = all[int(rng, HEIGHT, all.length - HEIGHT * 2)]!;
    if (!line.text || Math.abs(row - target) < 3) return null;
    return { doc: LONG, cursor: line.start + line.indent, top: line.i - row + 1, ...draft };
  };

const scrolls = (
  [
    ["zz", "in the middle", 6],
    ["zt", "at the top", 0],
    ["zb", "at the bottom", 13],
  ] as const
).map(([keys, place, row]) =>
  screens(row, { prompt: `Scroll until this line is ${place} of the screen`, keys, watch: "view" }),
);

const screenLines = (
  [
    ["H", "top", 0],
    ["M", "middle", 6],
    ["L", "bottom", 13],
  ] as const
).map(([keys, place, row]) => screens(row, { prompt: `Go to the ${place} line of the screen`, keys }));

export const onTheScreen = chapter("On the screen", [
  {
    id: "scroll-line",
    title: "Move the view",
    keys: "zz zt zb",
    source: help("scroll"),
    intro:
      "Sometimes the line you are working on is at the edge of the screen. These commands scroll the screen, but the cursor stays on the same line.\n\n`zz` moves the line to the middle of the screen, `zt` moves it to the top and `zb` moves it to the bottom.",
    table: [
      ["z z", "move this line to the middle of the screen"],
      ["z t", "move this line to the top of the screen"],
      ["z b", "move this line to the bottom of the screen"],
    ],
    families: scrolls,
  },
  {
    id: "screen-lines",
    title: "Top, middle, bottom",
    keys: "H M L",
    source: help("motion"),
    intro:
      "You can move the cursor to a line on the screen without counting. `H` goes to the top line, `M` goes to the middle line and `L` goes to the bottom line. The letters stand for high, middle and low.\n\nIn LazyVim, `H` and `L` switch between open files instead. `M` stays the same.",
    table: [
      ["H", "go to the top line of the screen"],
      ["M", "go to the middle line of the screen"],
      ["L", "go to the bottom line of the screen"],
    ],
    families: screenLines,
  },
]);
