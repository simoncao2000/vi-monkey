import type { Picture } from "../../terminal/recording.ts";
import { Canvas } from "./canvas.ts";
import type { Box } from "./layout.ts";
import { drawMessage } from "./questions.ts";
import { ROOM, SCREEN, signedName, type Pane } from "./state.ts";
import type { Tmux } from "./tmux.ts";

/** The sign for a place in a line between panes, by where the line goes on: up 1, down 2, left 4, right 8. */
const LINES = [" ", "│", "│", "│", "─", "┘", "┐", "┤", "─", "└", "┌", "├", "─", "┴", "┬", "┼"];

function drawShell(canvas: Canvas, { shell }: Pick<Pane, "shell">, box: Box, active: boolean) {
  const { rows, x, y } = shell.rows(box.width);
  const top = Math.max(rows.length - box.height, 0);
  canvas.lines(rows.slice(top), box);
  if (active) canvas.cursor = [box.x + x, box.y + y - top, 0];
}

/** Draws the lines where no pane is. Those around the active pane have another colour. */
function drawLines(canvas: Canvas, boxes: Map<Pane, Box>, active: Pane) {
  const paneAt = (x: number, y: number) =>
    [...boxes].find(([, box]) => x >= box.x && x < box.x + box.width && y >= box.y && y < box.y + box.height)?.[0];
  const free = Array.from({ length: ROOM.height }, (_, y) =>
    Array.from({ length: ROOM.width }, (__, x) => !paneAt(x, y)),
  );
  const own = boxes.get(active)!;
  const isBeside = (x: number, y: number) =>
    x >= own.x - 1 && x <= own.x + own.width && y >= own.y - 1 && y <= own.y + own.height;
  // Two panes share their only line, so tmux gives each of them a half of it.
  const isSecond = [...boxes.keys()][1] === active;
  const isOwnHalf = (x: number, y: number) =>
    own.height === ROOM.height ? y >= ROOM.height / 2 === isSecond : x >= ROOM.width / 2 === isSecond;

  free.forEach((row, y) =>
    row.forEach((isLine, x) => {
      if (!isLine) return;
      const goesOn = [free[y - 1]?.[x], free[y + 1]?.[x], row[x - 1], row[x + 1]];
      const sign = LINES[goesOn.reduce((sum, on, i) => sum + (on ? 2 ** i : 0), 0)]!;
      const isActive = boxes.size === 2 ? isOwnHalf(x, y) : isBeside(x, y);
      canvas.text(x, y, sign, isActive ? "activeLine" : "line");
    }),
  );
}

/** The bottom line: the name of the session and its windows. */
function drawStatus(canvas: Canvas, { session }: Tmux) {
  const y = canvas.height - 1;
  canvas.blank({ x: 0, y, width: canvas.width, height: 1 }, "status");
  let x = 0;
  const write = (text: string, style: "status" | "current") => {
    canvas.text(x, y, text, style);
    x += text.length;
  };
  write(`[${session.name}] `, "status");
  session.windows.forEach((window, i) => {
    const name = signedName(session, window);
    write(`${i + 1}:${name}`, window === session.window ? "current" : "status");
    // tmux keeps a cell for the sign of a window that has none.
    write(name === window.name ? "  " : " ", "status");
  });
}

export function draw(tmux: Tmux): Picture {
  const canvas = new Canvas(SCREEN.width, SCREEN.height);
  if (!tmux.attached) {
    drawShell(canvas, { shell: tmux.outside }, SCREEN, true);
    return canvas.picture();
  }
  const { boxes, pane: active } = tmux;
  for (const [pane, box] of boxes)
    if (pane.mode) {
      const { cursor } = canvas;
      pane.mode.draw(canvas, box);
      if (pane !== active) canvas.cursor = cursor;
    } else drawShell(canvas, pane, box, pane === active);
  drawLines(canvas, boxes, active);
  drawStatus(canvas, tmux);
  if (tmux.mode) {
    canvas.cursor = undefined;
    tmux.mode.draw(canvas, ROOM);
  }
  if (tmux.message) {
    canvas.cursor = undefined;
    drawMessage(canvas, tmux.message);
  }
  return canvas.picture();
}
