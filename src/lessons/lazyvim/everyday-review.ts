import { pick } from "../kit.ts";
import { change, jumps, problems } from "./code.ts";
import { comments, flashes, moves } from "./faster-edits.ts";
import { buffers, daily, windows } from "./files-and-windows.ts";
import { openFiles, search } from "./find-things.ts";
import { changes } from "./git.ts";
import { lazyvimChapter } from "./kit.ts";

export const everydayReview = lazyvimChapter("Everyday review", [
  {
    id: "review",
    title: "Everyday keys, mixed",
    keys: "mixed",
    intro:
      "This lesson mixes all the LazyVim keys you have learned so far. These are the keys you will use the most.\n\nThe lessons after this one teach the rest of LazyVim. You can do them in any order.",
    table: [
      ["space", "start most commands"],
      ["] [", "go to the next or the previous one"],
      ["g", "go to code, or comment code"],
      ["s", "jump to text on the screen"],
    ],
    families: [
      (rng) =>
        pick(
          rng,
          pick(rng, [
            openFiles,
            flashes,
            buffers,
            jumps,
            search,
            moves,
            windows,
            change,
            daily,
            comments,
            problems,
            changes,
          ]),
        )(rng),
    ],
  },
]);
