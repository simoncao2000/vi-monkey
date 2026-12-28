// From a screen in terminal codes to text and CSS.
import { distance, mix } from "../../src/colour.ts";
import { COLOURS, themes } from "../../src/themes.ts";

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

const OWN: [css: string, value: string][] = [
  ...COLOURS.map((name, i): [string, string] => [`var(--${name})`, themes[0]!.colours[i]!]),
  // As base.css mixes it.
  ["var(--bg-dark)", mix(themes[0]!.colours[1]!, "#000000", 0.65)],
];
const known = new Map<string, string>();
/**
 * The same colour, written so that it follows the theme. The programs run in Vi-monkey's own colours, and mix their other
 * shades from those, so nearly every colour is one of them or lies between two. Others, such as a file icon's, stay.
 */
export function themed(colour: string): string {
  const done = known.get(colour);
  if (done) return done;
  let [css, apart] = [colour, 14];
  for (const [a, hexA] of OWN)
    for (const [b, hexB] of OWN)
      for (let share = 0; share <= (a === b ? 0 : 50); share++) {
        const now = distance(mix(hexA, hexB, share / 100), colour);
        // A plain colour comes before a mix that is closer by a hair.
        if (now < apart - 0.5) [css, apart] = [share ? `color-mix(in srgb,${a} ${share}%,${b})` : b, now];
      }
  known.set(colour, css);
  return css;
}

/** The rows of a screen, each as text and CSS by turns. */
export function paint(text: string): string[][] {
  let [fg, bg, line, flags] = ["", "", "", new Set<string>()];
  const css = () => {
    const [front, back] = flags.has("reverse") ? [bg || "#2b2d31", fg || "#d5d7da"] : [fg, bg];
    return [
      front && `color:${front}`,
      back && `background:${back}`,
      flags.has("bold") && "font-weight:600",
      flags.has("italic") && "font-style:italic",
      flags.has("dim") && "opacity:.6",
      (flags.has("underline") || flags.has("strike")) &&
        `text-decoration:${[flags.has("underline") && "underline", flags.has("strike") && "line-through"].filter(Boolean).join(" ")}${flags.has("curl") ? " wavy" : ""}${line ? ` ${line}` : ""}`,
    ]
      .filter(Boolean)
      .join(";")
      .replace(/#[0-9a-f]{6}/g, themed);
  };
  const apply = (codes: string) => {
    const parts = codes.split(";");
    for (let i = 0; i < parts.length; i++) {
      const [code, ...sub] = parts[i]!.split(":").map(Number) as [number, ...number[]];
      const colour = () => {
        if (sub.length) return sub[0] === 2 ? hex(sub.slice(-3)) : paletteColour(sub[1]!);
        const kind = Number(parts[++i]);
        return kind === 2
          ? hex([Number(parts[++i]), Number(parts[++i]), Number(parts[++i])])
          : paletteColour(Number(parts[++i]));
      };
      if (!code) [fg, bg, line, flags] = ["", "", "", new Set()];
      else if (code === 1) flags.add("bold");
      else if (code === 2) flags.add("dim");
      else if (code === 3) flags.add("italic");
      else if (code === 4) {
        flags.delete("curl");
        if (sub[0] === 0) flags.delete("underline");
        else flags.add("underline");
        if (sub[0] === 3) flags.add("curl");
      } else if (code === 7) flags.add("reverse");
      else if (code === 9) flags.add("strike");
      else if (code === 22) ["bold", "dim"].forEach((f) => flags.delete(f));
      else if (code === 23) flags.delete("italic");
      else if (code === 24) ["underline", "curl"].forEach((f) => flags.delete(f));
      else if (code === 27) flags.delete("reverse");
      else if (code === 29) flags.delete("strike");
      else if (code === 38) fg = colour();
      else if (code === 48) bg = colour();
      else if (code === 58) line = colour();
      else if (code === 39) fg = "";
      else if (code === 49) bg = "";
      else if (code === 59) line = "";
      else if (code >= 30 && code <= 37) fg = ANSI[code - 30]!;
      else if (code >= 40 && code <= 47) bg = ANSI[code - 40]!;
      else if (code >= 90 && code <= 97) fg = ANSI[code - 82]!;
      else if (code >= 100 && code <= 107) bg = ANSI[code - 92]!;
    }
  };
  return text.split("\n").map((row) => {
    const runs: string[] = [];
    for (const part of row.split(/(\x1b\[[\d;:]*m)/)) {
      if (part.startsWith("\x1b[")) apply(part.slice(2, -1));
      else if (part) {
        const style = css();
        if (runs.at(-1) === style) runs[runs.length - 2] += part;
        else runs.push(part, style);
      }
    }
    return runs;
  });
}
export const cursorOf = ({ cursor }: Shot): [x: number, y: number, bar: number] | undefined => {
  const [x, y, shown, shape] = cursor.split(" ");
  return shown === "1" ? [Number(x), Number(y), shape === "bar" ? 1 : 0] : undefined;
};
