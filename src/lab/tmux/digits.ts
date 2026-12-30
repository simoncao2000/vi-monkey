import type { Canvas } from "./canvas.ts";
import type { Box } from "./layout.ts";
import type { Mode } from "./mode.ts";

/** The parts of a digit, as on a pocket calculator, in 5 by 5 cells. */
const BARS: Record<string, [x: number, y: number, width: number, height: number]> = {
  a: [0, 0, 5, 1],
  b: [4, 0, 1, 3],
  c: [4, 2, 1, 3],
  d: [0, 4, 5, 1],
  e: [0, 2, 1, 3],
  f: [0, 0, 1, 3],
  g: [0, 2, 5, 1],
  // The two dots of a clock.
  h: [2, 1, 1, 1],
  i: [2, 3, 1, 1],
};
const DIGITS = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abfgcd"];

/** Writes a number or a time in big digits in the middle of a box, or in small ones if they do not fit. */
function bigText(canvas: Canvas, text: string, box: Box, active: boolean) {
  const width = text.length * 6 - 1;
  const middle = (size: number, from: number, room: number) => from + Math.floor((room - size) / 2);
  if (box.width < width || box.height < 5) {
    const at = [middle(text.length, box.x, box.width), middle(1, box.y, box.height)] as const;
    return canvas.text(...at, text, active ? "activeLine" : "line");
  }
  [...text].forEach((char, i) => {
    const [left, top] = [middle(width, box.x, box.width) + i * 6, middle(5, box.y, box.height)];
    for (const bar of DIGITS[Number(char)] ?? "hi") {
      const [x, y, wide, high] = BARS[bar]!;
      canvas.blank({ x: left + x, y: top + y, width: wide, height: high }, active ? "activeDigit" : "digit");
    }
  });
}

/** A big clock in a pane. Any key takes it away. */
export const clock = (close: () => void): Mode => ({
  press: close,
  draw: (canvas, box) => bigText(canvas, new Date().toTimeString().slice(0, 5), box, true),
});

/** Shows the number of each pane for a moment. Pressing one goes there. */
export const paneNumbers = (panes: { box: Box; active: boolean; go: () => void }[], close: () => void): Mode => ({
  brief: true,
  press(key) {
    close();
    panes[Number(key) - 1]?.go();
  },
  draw(canvas) {
    panes.forEach(({ box, active }, i) => {
      bigText(canvas, String(i + 1), box, active);
      const size = `${box.width}x${box.height}`;
      canvas.text(box.x + box.width - size.length, box.y, size, active ? "activeLine" : "line");
    });
  },
});
