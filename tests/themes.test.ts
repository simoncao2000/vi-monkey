import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { themed } from "../scripts/terminal/paint.ts";
import { contrast, mix } from "../src/colour.ts";
import { COLOURS, themes } from "../src/themes.ts";

test("every theme is easy to read, on the page and on its panels", () => {
  const faint = themes.flatMap(({ name, colours }) => {
    const [bg, deep, ...rest] = colours;
    return rest.flatMap((colour, i) => {
      const part = COLOURS[i + 2]!;
      const least = Math.min(contrast(colour, bg!), contrast(colour, deep!));
      return least < (part === "line" ? 3 : 4.5) ? [`${name}: ${part} ${least.toFixed(2)}`] : [];
    });
  });
  expect(faint).toEqual([]);
});

test("every theme has a name of its own and all its colours", () => {
  expect(new Set(themes.map((t) => t.name)).size).toBe(themes.length);
  for (const { colours } of themes) {
    expect(colours).toHaveLength(COLOURS.length);
    for (const colour of colours) expect(colour).toMatch(/^#[0-9a-f]{6}$/);
  }
});

test("Vi-monkey's own theme is the one in the styles", () => {
  const styles = readFileSync("src/styles/base.css", "utf8");
  COLOURS.forEach((name, i) => expect(styles).toContain(`--${name}: ${themes[0]!.colours[i]};`));
});

test("terminal colours follow the theme, and colours from elsewhere stay", () => {
  expect(themed("#e7b43c")).toBe("var(--accent)");
  expect(themed(mix("#e7b43c", "#2b2d31", 0.3))).toBe("color-mix(in srgb,var(--accent) 30%,var(--bg))");
  expect(themed("#28a745")).toBe("#28a745");
});
