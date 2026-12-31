// From a screen in terminal codes to text and CSS.
import { themed } from "../../src/terminal/themed.ts";

/** Text in terminal codes, and "column row shown shape" of the cursor. */
export type Shot = { text: string; cursor: string };

const hex = (rgb: number[]) => `#${rgb.map((n) => n.toString(16).padStart(2, "0")).join("")}`;
const ANSI = [
  "#232529",
  "#f28b8b",
  "#a9c795",
  "#e7b43c",
  "#8fbbdc",
  "#d9a6d0",
  "#8fc7c0",
  "#d5d7da",
  "#7d828b",
  "#f28b8b",
  "#a9c795",
  "#e7b43c",
  "#8fbbdc",
  "#d9a6d0",
  "#8fc7c0",
  "#d5d7da",
];
const paletteColour = (n: number) =>
  n < 16
    ? ANSI[n]!
    : n > 231
      ? hex(Array(3).fill(8 + (n - 232) * 10))
      : hex([Math.floor((n - 16) / 36), Math.floor((n - 16) / 6) % 6, (n - 16) % 6].map((v) => (v ? v * 40 + 55 : 0)));

type Flag = "bold" | "dim" | "italic" | "reverse" | "strike" | "underline" | "curl";
type Style = { fg: string; bg: string; line: string; flags: Set<Flag> };
type Part = "fg" | "bg" | "line";
const plain = (): Style => ({ fg: "", bg: "", line: "", flags: new Set() });

// What each code does. 0 clears everything, and 4 underlines in one of a few ways.
const ON: Record<number, Flag> = { 1: "bold", 2: "dim", 3: "italic", 7: "reverse", 9: "strike" };
const OFF: Record<number, Flag[]> = {
  22: ["bold", "dim"],
  23: ["italic"],
  24: ["underline", "curl"],
  27: ["reverse"],
  29: ["strike"],
};
/** The code that sets a colour. The next one, such as 39, takes it away. */
const COLOURED: Record<number, Part> = { 38: "fg", 48: "bg", 58: "line" };
/** The first code of each eight that stand for one of the 16 colours. */
const EIGHTS: [first: number, part: Part, colours: string[]][] = [
  [30, "fg", ANSI.slice(0, 8)],
  [40, "bg", ANSI.slice(0, 8)],
  [90, "fg", ANSI.slice(8)],
  [100, "bg", ANSI.slice(8)],
];

function underline(flags: Set<Flag>, kind?: number) {
  flags.delete("curl");
  if (kind === 0) flags.delete("underline");
  else flags.add("underline");
  if (kind === 3) flags.add("curl");
}

/** Reads a colour from the same code, "38:2::r:g:b", or from the codes after it, "38;2;r;g;b". */
function colourFrom(sub: number[], rest: string[]) {
  if (sub.length) return sub[0] === 2 ? hex(sub.slice(-3)) : paletteColour(sub[1]!);
  const kind = Number(rest.shift());
  return kind === 2 ? hex(rest.splice(0, 3).map(Number)) : paletteColour(Number(rest.shift()));
}

function apply(style: Style, codes: string) {
  const rest = codes.split(";");
  while (rest.length) {
    const [code = 0, ...sub] = rest.shift()!.split(":").map(Number);
    if (!code) Object.assign(style, plain());
    else if (code === 4) underline(style.flags, sub[0]);
    else if (ON[code]) style.flags.add(ON[code]);
    else if (OFF[code]) OFF[code].forEach((flag) => style.flags.delete(flag));
    else if (COLOURED[code]) style[COLOURED[code]] = colourFrom(sub, rest);
    else if (COLOURED[code - 1]) style[COLOURED[code - 1]!] = "";
    else for (const [first, part, colours] of EIGHTS) style[part] = colours[code - first] ?? style[part];
  }
}

function decoration({ flags, line }: Style) {
  const lines = [flags.has("underline") && "underline", flags.has("strike") && "line-through"].filter(Boolean);
  if (!lines.length) return "";
  return `text-decoration:${lines.join(" ")}${flags.has("curl") ? " wavy" : ""}${line ? ` ${line}` : ""}`;
}

function cssOf(style: Style) {
  const { fg, bg, flags } = style;
  const [front, back] = flags.has("reverse") ? [bg || "#2b2d31", fg || "#d5d7da"] : [fg, bg];
  return [
    front && `color:${front}`,
    back && `background:${back}`,
    flags.has("bold") && "font-weight:600",
    flags.has("italic") && "font-style:italic",
    flags.has("dim") && "opacity:.6",
    decoration(style),
  ]
    .filter(Boolean)
    .join(";")
    .replace(/#[0-9a-f]{6}/g, themed);
}

/** The rows of a screen, each as text and CSS by turns. */
export function paint(text: string): string[][] {
  // A style goes on in the next row.
  const style = plain();
  return text.split("\n").map((row) => {
    const runs: string[] = [];
    for (const part of row.split(/(\x1b\[[\d;:]*m)/)) {
      if (part.startsWith("\x1b[")) apply(style, part.slice(2, -1));
      else if (part) {
        const css = cssOf(style);
        if (runs.at(-1) === css) runs[runs.length - 2] += part;
        else runs.push(part, css);
      }
    }
    return runs;
  });
}

export const cursorOf = ({ cursor }: Shot): [x: number, y: number, bar: number] | undefined => {
  const [x, y, shown, shape] = cursor.split(" ");
  return shown === "1" ? [Number(x), Number(y), shape === "bar" ? 1 : 0] : undefined;
};
