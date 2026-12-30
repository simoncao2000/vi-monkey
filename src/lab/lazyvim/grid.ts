import type { Picture } from "../../terminal/recording.ts";
import { themed } from "../../terminal/themed.ts";

/** One kind of change to the screen, and then each time it happens: https://neovim.io/doc/user/ui.html */
export type Redraw = [name: string, ...calls: unknown[][]];
type Style = Partial<Record<"foreground" | "background" | "special", number>> &
  Partial<Record<"bold" | "italic" | "reverse" | "strikethrough" | "undercurl" | "underline", boolean>>;
type Cell = { text: string; style: number };

const colour = (rgb: number) => themed(`#${rgb.toString(16).padStart(6, "0")}`);

/** The screen as Neovim describes it, change by change. */
export class Grid {
  #cells: Cell[][] = [];
  #styles = new Map<number, Style>();
  #defaults = { foreground: 0, background: 0 };
  /** The CSS of a style, and the finished rows. Both are made again only after a change. */
  #css = new Map<number, string>();
  #rows: (string[] | undefined)[] = [];
  #cursor = { row: 0, column: 0, shown: true, bar: false };
  #shapes: { cursor_shape?: string }[] = [];

  /** Takes a batch of changes. Returns whether the screen is complete and can be shown. */
  apply(batch: Redraw[]) {
    let complete = false;
    for (const [name, ...calls] of batch) {
      if (name === "flush") complete = true;
      const change = this.#changes[name];
      if (change) for (const call of calls) change(...(call as never[]));
    }
    return complete;
  }

  picture(): Picture {
    const rows = this.#cells.map((cells, y) => (this.#rows[y] ??= this.#paint(cells)));
    const { row, column, shown, bar } = this.#cursor;
    return shown ? { rows, cursor: [column, row, bar ? 1 : 0] } : { rows };
  }

  readonly #changes: Record<string, (...call: never[]) => void> = {
    grid_resize: (_grid: number, width: number, height: number) => {
      this.#cells = Array.from({ length: height }, () =>
        Array.from({ length: width }, () => ({ text: " ", style: 0 })),
      );
      this.#rows = [];
    },
    grid_clear: () => {
      for (const row of this.#cells) for (const cell of row) Object.assign(cell, { text: " ", style: 0 });
      this.#rows = [];
    },
    grid_line: (
      _grid: number,
      row: number,
      column: number,
      cells: [text: string, style?: number, times?: number][],
    ) => {
      let [x, last] = [column, 0];
      for (const [text, style = last, times = 1] of cells) {
        last = style;
        for (let i = 0; i < times; i++) this.#cells[row]![x++] = { text, style };
      }
      this.#rows[row] = undefined;
    },
    // oxlint-disable-next-line max-params -- Neovim sends these one by one.
    grid_scroll: (_grid: number, top: number, bottom: number, left: number, right: number, by: number) => {
      const old = this.#cells.map((row) => row.slice());
      for (let y = Math.max(top, top - by); y < Math.min(bottom, bottom - by); y++) {
        this.#cells[y]!.splice(left, right - left, ...old[y + by]!.slice(left, right));
        this.#rows[y] = undefined;
      }
    },
    grid_cursor_goto: (_grid: number, row: number, column: number) => Object.assign(this.#cursor, { row, column }),
    busy_start: () => (this.#cursor.shown = false),
    busy_stop: () => (this.#cursor.shown = true),
    mode_info_set: (_enabled: boolean, shapes: { cursor_shape?: string }[]) => (this.#shapes = shapes),
    mode_change: (_mode: string, index: number) =>
      (this.#cursor.bar = this.#shapes[index]?.cursor_shape === "vertical"),
    default_colors_set: (foreground: number, background: number) => {
      this.#defaults = { foreground, background };
      this.#css.clear();
      this.#rows = [];
    },
    hl_attr_define: (id: number, style: Style) => {
      this.#styles.set(id, style);
      this.#css.delete(id);
    },
  };

  /** A row as text and CSS by turns. Neighbours with one style go together. */
  #paint(cells: Cell[]) {
    const runs: string[] = [];
    let last = -1;
    for (const { text, style } of cells) {
      if (style === last) runs[runs.length - 2] += text;
      else runs.push(text, this.#cssOf(style));
      last = style;
    }
    return runs;
  }

  #cssOf(id: number) {
    const known = this.#css.get(id);
    if (known !== undefined) return known;
    const style = this.#styles.get(id) ?? {};
    const { foreground, background } = { ...this.#defaults, ...style };
    const [front, back] = style.reverse ? [background, foreground] : [foreground, background];
    const lines = [style.strikethrough && "line-through", (style.underline || style.undercurl) && "underline"];
    const line = lines.filter(Boolean).join(" ");
    const css = [
      `color:${colour(front)}`,
      back !== this.#defaults.background && `background:${colour(back)}`,
      style.bold && "font-weight:600",
      style.italic && "font-style:italic",
      line &&
        `text-decoration:${line}${style.undercurl ? " wavy" : ""}${style.special === undefined ? "" : ` ${colour(style.special)}`}`,
    ]
      .filter(Boolean)
      .join(";");
    this.#css.set(id, css);
    return css;
  }
}
