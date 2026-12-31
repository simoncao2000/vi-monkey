import { chapter } from "../kit.ts";
import type { Lesson } from "../types.ts";

const START = "https://github.com/tmux/tmux/wiki/Getting-Started";
export const MANUAL = "https://man.openbsd.org/tmux.1";

type TmuxLesson = Omit<Lesson, "section" | "source" | "course"> & Partial<Pick<Lesson, "source">>;

/**
 * The lessons of a tmux chapter. The keys are those of public/tmux.conf. Exercises on the same action take either key, so %
 * also solves a | exercise.
 */
export const tmuxChapter = (section: string, lessons: TmuxLesson[]) =>
  chapter(
    section,
    lessons.map((lesson) => ({ source: START, panel: "tmux", ...lesson, id: `tmux-${lesson.id}`, course: "tmux" })),
  );
