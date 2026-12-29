import type { Panel } from "../lessons/types.ts";

export const COLUMNS = 100;
export const ROWS = 26;

/** A column, a row, and 1 for a bar or 0 for a block. */
export type Cursor = [x: number, y: number, bar: number];

/** `rows` holds text and style by turns. */
export type Screens = {
  styles: string[];
  rows: (string | number)[][];
  screens: { rows: number[]; cursor?: Cursor }[];
  /** For each command, the screen it starts from. */
  starts: Record<string, number>;
  /** For each of those screens, what it becomes after some keys: a whole command, or the start of one, which opens a menu. */
  after: Record<string, Record<string, number>>;
};

/** The name of a command's recording. The same keys do something else inside a window, so those start with its name. */
export const screenId = (panel: "main" | Panel = "main", keys: string) =>
  panel === "main" ? keys : `${panel} ${keys}`;
const PANEL = /^(tree|picker|menu|tmux|copy) /;
export const panelOf = (id: string) => (PANEL.exec(id)?.[1] ?? "main") as "main" | Panel;
export const keysOf = (id: string) => id.replace(PANEL, "");
export const inTmux = (id: string) => /^(tmux|copy) /.test(id);

/** The last line of LazyVim's menu of the keys that can follow. */
export const MENU = "\u{f12b7}  close";
/** The commands whose first screen has a recording of every menu, for the code and for the file tree. */
export const MENUS_FROM: Partial<Record<"main" | Panel, string>> = { main: "  ", tree: "tree a" };
