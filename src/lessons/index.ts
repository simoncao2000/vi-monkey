import { basics } from "./1-basics.ts";
import { operators } from "./2-operators.ts";
import { moving } from "./3-moving.ts";
import { objects } from "./4-objects.ts";
import { visual } from "./5-visual.ts";
import { lazyvim } from "./6-lazyvim.ts";
import { power } from "./7-power.ts";
import { lazyvimMore } from "./8-lazyvim-more.ts";
import { tmux } from "./9-tmux.ts";

/** The three courses. Each has its own page and its own order. */
export const courses = {
  vim: [...basics, ...operators, ...moving, ...objects, ...visual, ...power],
  lazyvim: [...lazyvim, ...lazyvimMore],
  tmux,
};
export const lessons = [...courses.vim, ...courses.lazyvim, ...courses.tmux];
export const lessonById = new Map(lessons.map((l) => [l.id, l]));
