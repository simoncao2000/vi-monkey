import type { Canvas } from "./canvas.ts";
import type { Box } from "./layout.ts";

/** Something that takes the keys and draws over the screen until it is closed, such as copy mode or a question. */
export interface Mode {
  press(key: string): void;
  draw(canvas: Canvas, box: Box): void;
  /** It closes by itself after a few seconds. */
  brief?: true;
}

/** The keys that leave a question or a list without an answer. */
export const CANCEL = new Set(["<Esc>", "<C-c>", "<C-g>"]);
