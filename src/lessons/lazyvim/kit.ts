import { chapter } from "../kit.ts";
import type { Lesson } from "../types.ts";

const KEYS = "https://www.lazyvim.org/keymaps";

type LazyVimLesson = Omit<Lesson, "section" | "source" | "relative" | "course"> & Partial<Pick<Lesson, "source">>;

/** The lessons of a LazyVim chapter. Without a source of their own, they link to LazyVim's list of keys. */
export const lazyvimChapter = (section: string, lessons: LazyVimLesson[]) =>
  chapter(
    section,
    lessons.map((lesson) => ({
      source: KEYS,
      ...lesson,
      id: `lazyvim-${lesson.id}`,
      relative: true,
      course: "lazyvim",
    })),
  );
