import { lazyvim } from "./lazyvim/index.ts";
import { tmux } from "./tmux/index.ts";
import { vim } from "./vim/index.ts";

/** The three courses. Each has its own page and its own order. */
export const courses = { vim, lazyvim, tmux };
export const lessons = [...courses.vim, ...courses.lazyvim, ...courses.tmux];
export const lessonById = new Map(lessons.map((l) => [l.id, l]));
