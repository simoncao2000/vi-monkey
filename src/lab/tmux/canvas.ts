import type { Picture } from "../../terminal/recording.ts";
import type { Box } from "./layout.ts";

const on = (colour: string, background: string) => `color:${colour};background:${background}`;
/** The colours of tmux in our recordings, which follow the theme of the page. */
const STYLES = {
  plain: "",
  status: on("var(--dim)", "var(--bg-deep)"),
  current: on("var(--accent)", "var(--bg-deep)"),
  message: on("var(--bg-deep)", "var(--accent)"),
  selected: on("var(--text)", "color-mix(in srgb,var(--accent) 27%,var(--bg-deep))"),
  match: "background:var(--line)",
  line: "color:color-mix(in srgb,var(--line) 34%,var(--bg))",
  activeLine: "color:var(--accent)",
  digit: "background:var(--line)",
  activeDigit: "background:var(--accent)",
};
type Style = keyof typeof STYLES;

/** A screen of cells to write on. What does not fit in it is left out. */
export class Canvas {
  readonly width: number;
  readonly height: number;
  cursor: Picture["cursor"];
  readonly #cells: { char: string; style: Style }[][];

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.#cells = Array.from({ length: height }, () =>
      Array.from({ length: width }, () => ({ char: " ", style: "plain" })),
    );
  }

  /** Writes from here to the right, up to `room` cells. */
  text(x: number, y: number, text: string, style: Style = "plain", room = Infinity) {
    [...text].slice(0, Math.max(room, 0)).forEach((char, i) => {
      const cell = this.#cells[y]?.[x + i];
      if (cell) Object.assign(cell, { char, style });
    });
  }
  /** Writes lines in a box, from its top. */
  lines(lines: string[], { x, y, width, height }: Box) {
    lines.slice(0, height).forEach((line, i) => this.text(x, y + i, line, "plain", width));
  }
  /** Colours cells and leaves what is written in them. */
  colour(x: number, y: number, width: number, style: Style) {
    for (const cell of this.#cells[y]?.slice(Math.max(x, 0), Math.max(x + width, 0)) ?? []) cell.style = style;
  }
  blank({ x, y, width, height }: Box, style: Style = "plain") {
    for (let row = 0; row < height; row++) this.text(x, y + row, " ".repeat(width), style);
  }

  picture(): Picture {
    const rows = this.#cells.map((cells) => {
      const runs: string[] = [];
      cells.forEach(({ char, style }, x) => {
        if (style === cells[x - 1]?.style) runs[runs.length - 2] += char;
        else runs.push(char, STYLES[style]);
      });
      return runs;
    });
    return { rows, cursor: this.cursor };
  }
}
