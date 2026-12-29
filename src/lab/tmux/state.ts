import type { Box, Layout } from "./layout.ts";
import type { Mode } from "./mode.ts";
import type { Shell } from "./shell.ts";

/** The screen, and the part of it for the panes. The bottom line is tmux's own. */
export const SCREEN: Box = { x: 0, y: 0, width: 100, height: 26 };
export const ROOM: Box = { ...SCREEN, height: SCREEN.height - 1 };

/** In all of these, `left` is higher the later you went on from it to another one. It is 0 if you never did. */
export type Pane = { shell: Shell; mode?: Mode; left: number };
export type Window = {
  name: string;
  layout: Layout<Pane>;
  pane: Pane;
  zoomed: boolean;
  /** The last of tmux's own layouts that it had, by its place in the list of them. */
  arranged: number;
  left: number;
};
export type Session = { name: string; created: Date; windows: Window[]; window: Window; left: number };

/** The ones you were in before this one. The last of them comes first. */
export const before = <Thing extends { left: number }>(things: Thing[], current: Thing): Thing[] =>
  things.filter((thing) => thing !== current && thing.left).toSorted(byLeft);
export const byLeft = (a: { left: number }, b: { left: number }) => b.left - a.left;

/** The name of a window with its signs: the one on the screen, the one before it, and whether a pane is zoomed. */
export function signedName({ window: current, windows }: Session, window: Window) {
  const sign = window === current ? "*" : window === before(windows, current)[0] ? "-" : "";
  return window.name + sign + (window.zoomed ? "Z" : "");
}

/** Something that tmux cannot do, with the message that it gives. */
export class Problem extends Error {}
