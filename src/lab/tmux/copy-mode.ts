import type { Canvas } from "./canvas.ts";
import type { Box } from "./layout.ts";
import type { Mode } from "./mode.ts";

type Point = { x: number; y: number };
/** What copy mode needs from tmux. */
export type Around = {
  close(): void;
  copy(text: string): void;
  ask(label: string, answered: (text: string) => void): void;
  say(message: string): void;
};

/** Moves around in the text of a pane, with the keys of Vim, and copies from it. */
export class CopyMode implements Mode {
  cursor: Point;
  readonly #rows: string[];
  readonly #height: number;
  readonly #around: Around;
  /** The first row that is on the screen. */
  #top: number;
  /** Where the selection started. */
  #from?: Point;
  #wholeLines = false;
  #block = false;
  #search?: { text: string; back: boolean };

  constructor(rows: string[], height: number, cursor: Point, around: Around) {
    this.#rows = rows;
    this.#height = height;
    this.#around = around;
    this.cursor = cursor;
    this.#top = Math.min(this.#lastTop, cursor.y);
  }

  /** The first row on the screen when it shows the end of the text. */
  get #lastTop() {
    return Math.max(this.#rows.length - this.#height, 0);
  }
  /** How far the text is scrolled up. It is 0 at the end. */
  get scrolled() {
    return this.#lastTop - this.#top;
  }
  get atStart() {
    return this.#top === 0 && this.cursor.y === 0;
  }

  press(key: string) {
    this.#keys[key]?.();
  }

  // ---- Moving

  /** Spaces at the end of a row do not count. */
  #lengthOf(row: number) {
    return this.#rows[row]!.trimEnd().length;
  }
  /** Goes to a place in a row. As in tmux, the place after the last character is one too. */
  #goTo(x: number, y: number) {
    const row = Math.min(Math.max(y, 0), this.#rows.length - 1);
    this.cursor = { x: Math.min(Math.max(x, 0), this.#lengthOf(row)), y: row };
    this.#top = Math.min(Math.max(this.#top, row - this.#height + 1), row);
  }
  #moveInRow(by: number) {
    const { x, y } = this.cursor;
    if (by < 0 || x + by < this.#lengthOf(y)) this.#goTo(x + by, y);
  }
  /** At the end of a row, it goes to the end of the other one. With whole lines selected, it goes to their outer end. */
  #moveRows(by: number) {
    const { x, y } = this.cursor;
    if (this.#from && this.#wholeLines) return this.#goTo(y + by < this.#from.y ? 0 : Infinity, y + by);
    this.#goTo(x >= this.#lengthOf(y) ? Infinity : x, y + by);
  }
  #scroll(rows: number) {
    this.#top = Math.min(Math.max(this.#top + rows, 0), this.#lastTop);
    this.#moveRows(rows);
  }
  /** Goes to the next place where this fits, or to the one before. A search goes on at the other end. */
  #find(what: RegExp, back: boolean, { end = false, around = false } = {}) {
    const text = this.#rows.join("\n");
    const here = this.#rows.slice(0, this.cursor.y).join("\n").length + (this.cursor.y ? 1 : 0) + this.cursor.x;
    const places = [...text.matchAll(what)].map((found) => found.index + (end ? found[0].length - 1 : 0));
    const next = back ? places.findLast((at) => at < here) : places.find((at) => at > here);
    const at = next ?? (around ? places.at(back ? -1 : 0) : undefined);
    if (at === undefined) return false;
    const before = text.slice(0, at).split("\n");
    this.#goTo(before.at(-1)!.length, before.length - 1);
    return true;
  }
  #searchOn(back: boolean) {
    if (!this.#search) return;
    if (!this.#find(this.#searched, back, { around: true })) this.#around.say("No match");
  }
  /** As in tmux, capital letters only count if you type one. */
  get #searched() {
    const { text } = this.#search!;
    return new RegExp(text.replace(/[^\w\s]/g, "\\$&"), /[A-Z]/.test(text) ? "g" : "gi");
  }
  #ask(back: boolean) {
    this.#around.ask(back ? "(search up) " : "(search down) ", (text) => {
      this.#search = { text, back };
      if (text) this.#searchOn(back);
    });
  }

  // ---- Selecting

  #select(wholeLines: boolean) {
    this.#from = this.cursor;
    this.#wholeLines = wholeLines;
  }
  /** The selected columns of a row, without the last one. */
  #selected(y: number): [from: number, to: number] | undefined {
    if (!this.#from) return undefined;
    const [first, last] = [this.#from, this.cursor].toSorted((a, b) => a.y - b.y || a.x - b.x) as [Point, Point];
    if (y < first.y || y > last.y) return undefined;
    const length = this.#rows[y]!.length;
    if (this.#wholeLines) return [0, length];
    if (this.#block) return [Math.min(first.x, last.x), Math.max(first.x, last.x) + 1];
    return [y === first.y ? first.x : 0, y === last.y ? last.x + 1 : length];
  }
  #copy() {
    const parts = this.#rows.flatMap((row, y) => {
      const columns = this.#selected(y);
      return columns ? [row.slice(...columns)] : [];
    });
    if (parts.length) this.#around.copy(parts.join("\n") + (this.#wholeLines ? "\n" : ""));
    this.#around.close();
  }

  readonly #keys: Record<string, () => void> = {
    h: () => this.#moveInRow(-1),
    "<Left>": () => this.#moveInRow(-1),
    l: () => this.#moveInRow(1),
    "<Right>": () => this.#moveInRow(1),
    j: () => this.#moveRows(1),
    "<Down>": () => this.#moveRows(1),
    k: () => this.#moveRows(-1),
    "<Up>": () => this.#moveRows(-1),
    "0": () => this.#goTo(0, this.cursor.y),
    "^": () => this.#goTo(this.#rows[this.cursor.y]!.search(/\S|$/), this.cursor.y),
    $: () => this.#goTo(Infinity, this.cursor.y),
    w: () => this.#find(/\w+|[^\w\s]+/g, false),
    b: () => this.#find(/\w+|[^\w\s]+/g, true),
    e: () => this.#find(/\w+|[^\w\s]+/g, false, { end: true }),
    g: () => this.#goTo(0, 0),
    G: () => this.#goTo(Infinity, this.#rows.length - 1),
    H: () => this.#goTo(0, this.#top),
    M: () => this.#goTo(0, this.#top + Math.floor((this.#height - 1) / 2)),
    L: () => this.#goTo(0, this.#top + this.#height - 1),
    "<C-u>": () => this.#scroll(-Math.floor(this.#height / 2)),
    "<C-d>": () => this.#scroll(Math.floor(this.#height / 2)),
    "<C-b>": () => this.#scroll(-this.#height),
    "<C-f>": () => this.#scroll(this.#height),
    "<PageUp>": () => this.#scroll(-this.#height),
    "<PageDown>": () => this.#scroll(this.#height),
    "/": () => this.#ask(false),
    "?": () => this.#ask(true),
    n: () => this.#searchOn(this.#search?.back ?? false),
    N: () => this.#searchOn(!this.#search?.back),
    v: () => this.#select(false),
    " ": () => this.#select(false),
    V: () => this.#select(true),
    "<C-v>": () => (this.#block = !this.#block),
    o: () => {
      const from = this.#from;
      if (!from) return;
      this.#from = this.cursor;
      this.#goTo(from.x, from.y);
    },
    y: () => this.#copy(),
    "<CR>": () => this.#copy(),
    "<Esc>": () => (this.#from = undefined),
    q: () => this.#around.close(),
    "<C-c>": () => this.#around.close(),
  };

  // ---- Drawing

  draw(canvas: Canvas, box: Box) {
    canvas.lines(this.#rows.slice(this.#top), box);
    for (let row = 0; row < box.height; row++) {
      const y = this.#top + row;
      if (this.#search?.text)
        for (const { index, 0: found } of this.#rows[y]?.matchAll(this.#searched) ?? [])
          canvas.colour(box.x + index, box.y + row, found.length, "match");
      const columns = this.#rows[y] === undefined ? undefined : this.#selected(y);
      if (columns) canvas.colour(box.x + columns[0], box.y + row, columns[1] - columns[0], "selected");
    }
    const found = this.#search?.text ? this.#rows.join("\n").match(this.#searched)?.length : undefined;
    const scrolled = `[${this.scrolled}/${this.#lastTop}]${found ? ` (${found} results)` : ""}`;
    canvas.text(box.x + box.width - scrolled.length, box.y, scrolled, "selected");
    canvas.cursor = [box.x + this.cursor.x, box.y + this.cursor.y - this.#top, 0];
  }
}
