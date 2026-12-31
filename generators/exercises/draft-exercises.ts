// Makes up the exercises of each lesson, the same ones on every run.
import { lessonById, lessons } from "../../src/lessons/index.ts";
import type { Draft, Exercise, Lesson, Rng } from "../../src/lessons/types.ts";

/** How many exercises a lesson gets. A few more are made up, because some of them turn out not to work. */
export const WANTED = 20;
const SPARE = 14;

/** What it takes to play an exercise. */
export type Played = Pick<Exercise, "lessonId" | "doc" | "cursor" | "keys" | "setup" | "top"> & Pick<Draft, "watch">;
type Drafted = Played & Pick<Draft, "prompt" | "spots">;

export const usesLazyVim = ({ lessonId }: { lessonId: string }) => lessonById.get(lessonId)!.course === "lazyvim";

const seeded =
  (seed: number): Rng =>
  () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };

/** Some families fit few places in the code, so each may look for one for a while. */
function tryFamily(family: Lesson["families"][number], rng: Rng) {
  for (let i = 0; i < 100; i++) {
    const made = family(rng);
    if (made) return made;
  }
}

function draftsFor(lesson: Lesson, rng: Rng): Drafted[] {
  const drafts = new Map<string, Drafted>();
  for (let tries = 0; drafts.size < WANTED + SPARE && tries < 20_000; tries++) {
    // Take the families in turn so every kind of exercise in a lesson gets practised.
    const made = tryFamily(lesson.families[tries % lesson.families.length]!, rng);
    if (!made) continue;
    const { setup, ...draft } = made;
    const id = [draft.cursor, setup, draft.keys, draft.top, draft.doc].join("|");
    if (drafts.has(id)) continue;
    drafts.set(id, { ...draft, ...(setup && { setup: { cursor: draft.cursor, keys: setup } }), lessonId: lesson.id });
  }
  return [...drafts.values()];
}

export const draftExercises = () => lessons.flatMap((lesson, i) => draftsFor(lesson, seeded(1000 + i)));
