import type { Panel } from "../lessons/types.ts";

export const COLUMNS = 100;
export const ROWS = 26;

/** `rows` holds text and style by turns. A cursor is a column, a row, and 1 for a bar or 0 for a block. */
export type Screens = {
  styles: string[];
  rows: (string | number)[][];
  screens: { rows: number[]; cursor?: [x: number, y: number, bar: number] }[];
  /** For each command, the screens before and after it. */
  keys: Record<string, [before: number, after: number]>;
};

/** The name of a command's recording. The same keys do something else inside a window, so those start with its name. */
export const screenId = (panel: Panel | undefined, keys: string) => (panel ? `${panel} ${keys}` : keys);
