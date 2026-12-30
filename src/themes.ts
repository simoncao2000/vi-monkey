import themesJson from "./data/themes.json" with { type: "json" };

/** The colours a theme sets, by the name of their CSS variable. Every other shade is mixed from these in base.css. */
export const COLOURS = [
  "bg",
  "bg-deep",
  "text",
  "dim",
  "line",
  "accent",
  "error",
  "code-keyword",
  "code-string",
  "code-number",
  "code-call",
  "code-punct",
  "teal",
] as const;

/** `colours` are in the order of `COLOURS`. `by` is the project on GitHub the theme comes from. */
export type Theme = { name: string; by?: string; light: boolean; colours: string[] };

/** Written by generators/themes/read-themes.ts. The first one is Vi-monkey's own. */
export const themes = themesJson as Theme[];

export const cssOf = ({ light, colours }: Pick<Theme, "light" | "colours">) =>
  `color-scheme:${light ? "light" : "dark"};${COLOURS.map((name, i) => `--${name}:${colours[i]}`).join(";")}`;
