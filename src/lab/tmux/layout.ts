/**
 * How a window is cut into panes. This file knows nothing else about tmux: a pane is any object, and each function gives
 * back a new layout.
 */
export type Layout<Pane extends object> = Pane | Split<Pane>;
/** Parts side by side (`across`) or on top of each other, with a line between them. `sizes` are their shares of the room. */
type Split<Pane extends object> = { across: boolean; parts: Layout<Pane>[]; sizes: number[] };

export type Box = { x: number; y: number; width: number; height: number };
export type Side = "left" | "right" | "up" | "down";

const isSplit = <Pane extends object>(layout: Layout<Pane>): layout is Split<Pane> => "parts" in layout;
const isAcross = (side: Side) => side === "left" || side === "right";
const isForward = (side: Side) => side === "right" || side === "down";

export const panesOf = <Pane extends object>(layout: Layout<Pane>): Pane[] =>
  isSplit(layout) ? layout.parts.flatMap(panesOf) : [layout];

// ---- Where the panes are

/** The cells that each part gets, which leaves one between each two for the line. */
function cellsOf<Pane extends object>({ across, parts, sizes }: Split<Pane>, box: Box) {
  const room = (across ? box.width : box.height) - (parts.length - 1);
  const total = sizes.reduce((sum, size) => sum + size, 0);
  let [share, used] = [0, 0];
  return sizes.map((size) => {
    share += size;
    const cells = Math.ceil((share * room) / total) - used;
    used += cells;
    return cells;
  });
}

function boxesOf<Pane extends object>(layout: Split<Pane>, box: Box): Box[] {
  let at = layout.across ? box.x : box.y;
  return cellsOf(layout, box).map((cells) => {
    const own = layout.across ? { ...box, x: at, width: cells } : { ...box, y: at, height: cells };
    at += cells + 1;
    return own;
  });
}

export function place<Pane extends object>(layout: Layout<Pane>, box: Box): Map<Pane, Box> {
  if (!isSplit(layout)) return new Map([[layout, box]]);
  const boxes = boxesOf(layout, box);
  return new Map(layout.parts.flatMap((part, i) => [...place(part, boxes[i]!)]));
}

/** The panes next to this one. At the edge of the window, those at the other edge. */
export function neighbours<Pane extends object>(places: Map<Pane, Box>, pane: Pane, side: Side): Pane[] {
  // The same box in the direction of the side: where it starts and ends, and which rows or columns it has.
  const along = ({ x, y, width, height }: Box) =>
    isAcross(side)
      ? { start: x, end: x + width, low: y, high: y + height }
      : { start: y, end: y + height, low: x, high: x + width };
  const own = along(places.get(pane)!);
  const others = [...places]
    .map(([other, box]) => ({ other, ...along(box) }))
    .filter(({ other, low, high }) => other !== pane && low < own.high && own.low < high);
  const next = others.filter(({ start, end }) => (isForward(side) ? start === own.end + 1 : end === own.start - 1));
  const last = Math.max(own.end, ...others.map(({ end }) => end));
  const wrapped = others.filter(({ start, end }) => (isForward(side) ? start === 0 : end === last));
  return (next.length ? next : wrapped).map(({ other }) => other);
}

// ---- Changes

/** Cuts a pane in two. The new one comes second, and it is the smaller one if there is a cell left over. */
export function split<Pane extends object>(
  layout: Layout<Pane>,
  box: Box,
  pane: Pane,
  { across, added }: { across: boolean; added: Pane },
): Layout<Pane> {
  const halves = (cells: number) => [Math.ceil((cells - 1) / 2), Math.floor((cells - 1) / 2)];
  if (layout === pane) return { across, parts: [pane, added], sizes: halves(across ? box.width : box.height) };
  if (!isSplit(layout)) return layout;
  const i = layout.parts.indexOf(pane);
  if (i < 0 || layout.across !== across) {
    const boxes = boxesOf(layout, box);
    return { ...layout, parts: layout.parts.map((part, n) => split(part, boxes[n]!, pane, { across, added })) };
  }
  const sizes = cellsOf(layout, box);
  return { across, parts: layout.parts.toSpliced(i + 1, 0, added), sizes: sizes.toSpliced(i, 1, ...halves(sizes[i]!)) };
}

/** Takes a pane out. The one before it gets the room, or the one after it if it was the first. */
export function without<Pane extends object>(layout: Layout<Pane>, box: Box, pane: Pane): Layout<Pane> | undefined {
  if (layout === pane) return undefined;
  if (!isSplit(layout)) return layout;
  const i = layout.parts.indexOf(pane);
  if (i < 0) {
    const boxes = boxesOf(layout, box);
    return { ...layout, parts: layout.parts.map((part, n) => without(part, boxes[n]!, pane)!) };
  }
  const parts = layout.parts.toSpliced(i, 1);
  if (parts.length === 1) return parts[0]!;
  const cells = cellsOf(layout, box);
  const sizes = cells.toSpliced(i, 1);
  sizes[Math.max(i - 1, 0)]! += cells[i]! + 1;
  return { ...layout, parts, sizes };
}

/** Puts another pane in the place of each pane. */
export const replace = <Pane extends object>(layout: Layout<Pane>, by: (pane: Pane) => Pane): Layout<Pane> =>
  isSplit(layout) ? { ...layout, parts: layout.parts.map((part) => replace(part, by)) } : by(layout);

/** Moves the line after a pane to this side, or the line before it if it is the last. */
export function moveLine<Pane extends object>(
  layout: Layout<Pane>,
  box: Box,
  pane: Pane,
  { side, cells }: { side: Side; cells: number },
): Layout<Pane> {
  if (!isSplit(layout)) return layout;
  const i = layout.parts.findIndex((part) => panesOf(part).includes(pane));
  if (i < 0) return layout;
  // The closest line counts, so the part that the pane is in goes first.
  const inner = moveLine(layout.parts[i]!, boxesOf(layout, box)[i]!, pane, { side, cells });
  if (inner !== layout.parts[i]) return { ...layout, parts: layout.parts.with(i, inner) };
  if (layout.across !== isAcross(side)) return layout;
  const sizes = cellsOf(layout, box);
  const at = Math.min(i, sizes.length - 2);
  const [before, after] = [sizes[at]!, sizes[at + 1]!];
  const step = Math.min(Math.max(isForward(side) ? cells : -cells, 1 - before), after - 1);
  return { ...layout, sizes: sizes.with(at, before + step).with(at + 1, after - step) };
}

/** Makes a pane and those in line with it the same size. */
export const spread = <Pane extends object>(layout: Layout<Pane>, pane: Pane): Layout<Pane> => {
  if (!isSplit(layout)) return layout;
  if (layout.parts.includes(pane)) return { ...layout, sizes: layout.sizes.map(() => 1) };
  return { ...layout, parts: layout.parts.map((part) => spread(part, pane)) };
};

// ---- tmux's own layouts

function line<Pane extends object>(across: boolean, parts: Layout<Pane>[], sizes = parts.map(() => 1)): Layout<Pane> {
  return parts.length === 1 ? parts[0]! : { across, parts, sizes };
}
/** One big pane, and the others in a line next to it. */
function main<Pane extends object>([first, ...others]: Pane[], across: boolean, mirrored = false): Layout<Pane> {
  if (!others.length) return first!;
  const rest = line(!across, others);
  return mirrored ? line(across, [rest, first!], [1, 2]) : line(across, [first!, rest], [2, 1]);
}
/** Rows of the same number of panes, as close to a square as they get. */
function tiled<Pane extends object>(panes: Pane[]): Layout<Pane> {
  const columns = Math.round(Math.sqrt(panes.length));
  const rows = Array.from({ length: Math.ceil(panes.length / columns) }, (_, row) =>
    line(true, panes.slice(row * columns, (row + 1) * columns)),
  );
  return line(false, rows);
}

/** In the order in which `next-layout` goes through them. */
export const LAYOUTS: [name: string, arrange: <Pane extends object>(panes: Pane[]) => Layout<Pane>][] = [
  ["even-horizontal", (panes) => line(true, panes)],
  ["even-vertical", (panes) => line(false, panes)],
  ["main-horizontal", (panes) => main(panes, false)],
  ["main-horizontal-mirrored", (panes) => main(panes, false, true)],
  ["main-vertical", (panes) => main(panes, true)],
  ["main-vertical-mirrored", (panes) => main(panes, true, true)],
  ["tiled", tiled],
];
