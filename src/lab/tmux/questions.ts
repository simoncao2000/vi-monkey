import type { Canvas } from "./canvas.ts";
import { CANCEL, type Mode } from "./mode.ts";

/** Writes on the bottom line, over the names of the windows. */
export const drawMessage = (canvas: Canvas, text: string) =>
  canvas.text(0, canvas.height - 1, text.padEnd(canvas.width), "message");

function drawQuestion(canvas: Canvas, text: string) {
  drawMessage(canvas, text);
  canvas.cursor = [Math.min(text.length, canvas.width - 1), canvas.height - 1, 0];
}

/** Asks for a text on the bottom line. An empty one is no answer. */
export function question(label: string, text: string, answered: (text: string) => void, close: () => void): Mode {
  return {
    press(key) {
      if (key.length === 1) text += key;
      else if (key === "<BS>") text = text.slice(0, -1);
      else if (key === "<C-u>") text = "";
      else if (key === "<C-w>") text = text.replace(/\S*\s*$/, "");
      else if (key === "<CR>" || CANCEL.has(key)) {
        close();
        if (key === "<CR>" && text) answered(text);
      }
    },
    draw: (canvas) => drawQuestion(canvas, `${label}${text}`),
  };
}

/** Asks for one key, such as a "y". */
export const oneKey = (label: string, answered: (key: string) => void, close: () => void): Mode => ({
  press(key) {
    close();
    answered(key);
  },
  draw: (canvas) => drawQuestion(canvas, label),
});
