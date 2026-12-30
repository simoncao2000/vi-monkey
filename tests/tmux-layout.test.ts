import { expect, test } from "vitest";
import { LAYOUTS, moveLine, neighbours, panesOf, place, split, spread, without } from "../src/lab/tmux/layout.ts";

const [a, b, c] = ["a", "b", "c"].map((name) => ({ name })) as [Pane, Pane, Pane];
type Pane = { name: string };
const room = { x: 0, y: 0, width: 100, height: 25 };
/** One pane on the left, and two on top of each other on the right. */
const three = split(split(a, room, a, { across: true, added: b }), room, b, { across: false, added: c });

/** The size and the place of each pane, as "a 50x25 0,0". */
const drawn = (layout: Parameters<typeof place<Pane>>[0]) =>
  [...place(layout, room)].map(([{ name }, { x, y, width, height }]) => `${name} ${width}x${height} ${x},${y}`);

test("a split leaves a cell for the line, as in tmux", () => {
  expect(drawn(three)).toEqual(["a 50x25 0,0", "b 49x12 51,0", "c 49x12 51,13"]);
});

test("a split in the same direction only takes room from its own pane", () => {
  expect(drawn(split(split(a, room, a, { across: true, added: b }), room, b, { across: true, added: c }))).toEqual([
    "a 50x25 0,0",
    "b 24x25 51,0",
    "c 24x25 76,0",
  ]);
});

test("a closed pane gives its room to the one next to it", () => {
  expect(drawn(without(three, room, c)!)).toEqual(["a 50x25 0,0", "b 49x25 51,0"]);
  expect(drawn(without(three, room, a)!)).toEqual(["b 100x12 0,0", "c 100x12 0,13"]);
  expect(without(a, room, a)).toBeUndefined();
});

test("the next pane is the one that touches, and after the edge comes the other edge", () => {
  const from = (pane: Pane, side: Parameters<typeof neighbours>[2]) =>
    neighbours(place(three, room), pane, side).map(({ name }) => name);
  expect(from(a, "right")).toEqual(["b", "c"]);
  expect(from(a, "left")).toEqual(["b", "c"]);
  expect(from(b, "left")).toEqual(["a"]);
  expect(from(b, "down")).toEqual(["c"]);
  expect(from(c, "down")).toEqual(["b"]);
  expect(from(a, "down")).toEqual([]);
});

test("a line moves by cells, and stops at the last cell of a pane", () => {
  expect(drawn(moveLine(three, room, a, { side: "right", cells: 5 }))).toEqual([
    "a 55x25 0,0",
    "b 44x12 56,0",
    "c 44x12 56,13",
  ]);
  // The last pane has no line after it, so the one before it moves.
  expect(drawn(moveLine(three, room, c, { side: "up", cells: 5 }))).toEqual([
    "a 50x25 0,0",
    "b 49x7 51,0",
    "c 49x17 51,8",
  ]);
  expect(drawn(moveLine(three, room, a, { side: "left", cells: 500 }))[0]).toBe("a 1x25 0,0");
  expect(drawn(spread(moveLine(three, room, a, { side: "right", cells: 20 }), a))).toEqual(drawn(three));
});

test("every layout of tmux keeps all panes, in their order or with the first one last", () => {
  for (const count of [1, 2, 3, 4, 5, 7]) {
    const panes = Array.from({ length: count }, (_, i) => ({ name: String(i) }));
    for (const [name, arrange] of LAYOUTS) {
      const laid = panesOf(arrange(panes));
      expect(
        laid.toSorted((one, other) => Number(one.name) - Number(other.name)),
        name,
      ).toEqual(panes);
      const boxes = [...place(arrange(panes), room).values()];
      expect(
        boxes.every(({ width, height }) => width > 0 && height > 0),
        `${name} with ${count}`,
      ).toBe(true);
    }
  }
});
