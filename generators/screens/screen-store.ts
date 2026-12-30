// Puts screens together in one file, where every style, row and screen that is the same is there once.
import type { Cursor, Screens } from "../../src/terminal/screens.ts";
import { cursorOf, paint, type Shot } from "./paint.ts";

export function createStore() {
  const out: Screens = { styles: [], rows: [], screens: [], starts: {}, after: {} };
  const known = new Map<string, number>();
  const share = <T>(list: T[], item: T, kind: string) => {
    const key = kind + JSON.stringify(item);
    if (!known.has(key)) known.set(key, list.push(item) - 1);
    return known.get(key)!;
  };
  const shareRow = (runs: string[]) =>
    share(
      out.rows,
      runs.map((part, i) => (i % 2 ? share(out.styles, part, "style") : part)),
      "row",
    );
  const add = ({ rows, ...rest }: { rows: string[][]; cursor?: Cursor }) =>
    share(out.screens, { rows: rows.map(shareRow), ...rest }, "screen");

  return {
    out,
    /** Returns the number of the screen. */
    addShot: (shot: Shot) => {
      const cursor = cursorOf(shot);
      return add({ rows: paint(shot.text), ...(cursor && { cursor }) });
    },
    /** Copies what was recorded before, for when only some keys are asked for or some fail. */
    keep: (old: Screens, ids: string[]) => {
      const again = (n: number) => {
        const { rows, ...rest } = old.screens[n]!;
        const partOf = (part: string | number, i: number) => (i % 2 ? old.styles[part as number]! : String(part));
        return add({ rows: rows.map((r) => old.rows[r]!.map(partOf)), ...rest });
      };
      for (const id of ids) {
        const start = old.starts[id];
        if (id in out.starts || start === undefined) continue;
        const from = (out.starts[id] = again(start));
        for (const [keys, n] of Object.entries(old.after[start]!)) (out.after[from] ??= {})[keys] ??= again(n);
      }
    },
  };
}
