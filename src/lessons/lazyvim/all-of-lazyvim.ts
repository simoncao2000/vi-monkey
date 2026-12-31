import { pick } from "../kit.ts";
import type { Lesson } from "../types.ts";
import { lazyvimChapter } from "./kit.ts";

/** A mix of the lessons that take place in the code. */
export const allOfLazyvim = (others: Lesson[]) => {
  const mixed = others.filter((l) => !l.panel);
  return lazyvimChapter("All of LazyVim", [
    {
      id: "review-all",
      title: "Everything, mixed",
      keys: "mixed",
      intro:
        "This lesson mixes the keys from all the LazyVim lessons. It leaves out the keys that only work in the file tree, the search window or the completion menu. You get different exercises each time.\n\nIf you forget a key, press `space` and read the menu.",
      table: [
        ["space", "start most commands"],
        ["capital letter", "often: only this folder, or the whole file"],
        ["] [", "go to the next or the previous one"],
        ["space ?", "show the keys that only work in this file"],
      ],
      families: [(rng) => pick(rng, pick(rng, mixed).families)(rng)],
    },
  ]);
};
