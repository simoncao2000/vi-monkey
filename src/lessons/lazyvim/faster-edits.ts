import { flash } from "../../vim/flash.ts";
import { cut, fullLines, int, lines, names, on, paragraphs, pick } from "../kit.ts";
import { lazyvimChapter } from "./kit.ts";

const FLASH = "https://github.com/folke/flash.nvim";

export const flashes = [
  on((rng, doc) => {
    const [from, to] = [pick(rng, names(doc)), pick(rng, names(doc))];
    if (Math.abs(from.start - to.start) < 60) return null;
    const letters = to.text.slice(0, 2).toLowerCase();
    const label = flash(doc, from.start, letters).labels.get(to.start);
    return label ? { prompt: "Flash to the marked spot", cursor: from.start, keys: `s${letters}${label}` } : null;
  }),
];

export const moves = [
  on((rng, doc) => {
    const line = pick(rng, fullLines(doc));
    const down = rng() < 0.5;
    const n = int(rng, 1, 3);
    const where = `${down ? "down" : "up"} ${n === 1 ? "one line" : `${n} lines`}`;
    return {
      prompt: `Move this line ${where}`,
      cursor: line.start + int(rng, line.indent, line.text.length - 1),
      keys: `${n > 1 ? n : ""}<A-${down ? "j" : "k"}>`,
    };
  }),
];

export const comments = [
  on((rng, doc) => {
    const line = pick(rng, fullLines(doc));
    return {
      prompt: "Comment out this line",
      cursor: line.start + int(rng, line.indent, line.text.length - 1),
      keys: "gcc",
    };
  }),
  on((rng, doc) => {
    const line = pick(rng, fullLines(doc));
    const at = line.start + line.indent;
    return {
      doc: cut(doc, at, at, "// "),
      prompt: "Turn this comment back into code",
      cursor: at + int(rng, 0, 6),
      keys: "gcc",
    };
  }),
  ...[
    [1, 1],
    [2, 3],
  ].map(([least, most]) =>
    on((rng, doc) => {
      const n = int(rng, least!, most!);
      const all = lines(doc);
      const i = int(rng, 0, all.length - 1 - n);
      if (all.slice(i, i + n + 1).some((l) => l.text === "")) return null;
      return {
        prompt: `Comment out this line and the ${n === 1 ? "one" : n} below it`,
        cursor: all[i]!.start + all[i]!.indent,
        keys: `gc${n > 1 ? n : ""}j`,
      };
    }),
  ),
  on((rng, doc) => {
    const block = pick(
      rng,
      paragraphs(doc).filter((p) => p.text.split("\n").length > 2),
    );
    const line = pick(
      rng,
      fullLines(doc).filter((l) => l.start >= block.start && l.end <= block.end),
    );
    return { prompt: "Comment out this whole block", cursor: line.start + line.indent, keys: "gcip" };
  }),
  on((rng, doc) => {
    const line = pick(rng, fullLines(doc));
    const text = pick(rng, ["check this", "remove later", "slow", "ask Mia", "why?"]);
    const above = rng() < 0.5;
    return {
      prompt: `Add the comment "${text}" ${above ? "above" : "below"} this line`,
      cursor: line.start + line.indent,
      keys: `gc${above ? "O" : "o"}${text}<Esc>`,
    };
  }),
];

export const fasterEdits = lazyvimChapter("Faster edits", [
  {
    id: "flash",
    title: "Flash jumps",
    keys: "s",
    source: FLASH,
    intro:
      "You can jump to any text you see on the screen. Press `s`, then type the first two letters of the text. A label appears next to each match. Press the letter on the label to jump there.\n\nIn plain Vim, `s` replaces a letter. In LazyVim, use `cl` to do that.",
    table: [
      ["s", "start a jump"],
      ["a b", "type the first letters of the text"],
      ["label", "press the label to jump there"],
      ["esc", "cancel"],
    ],
    families: flashes,
  },
  {
    id: "move-lines",
    title: "Move lines",
    keys: "alt+j alt+k",
    intro:
      "To move a line up or down, you don't have to delete it and paste it. Hold `alt` and press `j` to move it down, or `k` to move it up. Type a number first to move it more lines.\n\nOn a Mac, `alt` is the option key. In some terminals, you have to turn on a setting before it works.",
    table: [
      ["alt+j", "move the line down"],
      ["alt+k", "move the line up"],
      ["3 alt+j", "move the line down three lines"],
    ],
    families: moves,
  },
  {
    id: "comments",
    title: "Comments",
    keys: "gcc gco",
    intro:
      "To turn a line into a comment, press `gcc`. Press `gcc` again to turn it back into code.\n\n`gc` is an operator like `d`, so you can use it with a motion or a text object. For example, `gcip` comments the whole paragraph.",
    table: [
      ["g c c", "comment this line"],
      ["g c 2 j", "comment this line and the two below"],
      ["g c i p", "comment the paragraph"],
      ["g c o", "add a new comment below"],
      ["g c O", "add a new comment above"],
    ],
    families: comments,
  },
]);
