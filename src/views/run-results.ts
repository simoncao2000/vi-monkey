import { el } from "../dom.ts";
import { lessonById } from "../lessons/index.ts";
import type { Result } from "../practice/progress.ts";
import { solutions } from "./results.ts";

const cleanIn = (results: Result[]) => results.filter((r) => r.clean).length;

/** How each lesson went, the weakest first. */
const byLesson = (results: Result[]) =>
  [...Map.groupBy(results, (r) => r.exercise.lessonId)]
    .map(([id, own]) => ({ title: lessonById.get(id)!.title, solved: own.length, clean: cleanIn(own) }))
    .toSorted((a, b) => a.clean / a.solved - b.clean / b.solved);

function figures(results: Result[], seconds: number) {
  const extra = results.reduce((sum, r) => sum + Math.max(0, r.typed.length - r.exercise.par), 0);
  const all = {
    "exercises per minute": Math.round((results.length * 60) / seconds),
    clean: `${Math.round((100 * cleanIn(results)) / results.length)}%`,
    "keys over par": extra,
  };
  return el(
    "dl",
    { class: "figures" },
    ...Object.entries(all).flatMap(([name, value]) => [el("dt", {}, name), el("dd", {}, String(value))]),
  );
}

const lessonTable = (results: Result[]) =>
  el(
    "div",
    { class: "scroll" },
    el(
      "table",
      {},
      el("caption", {}, "By lesson, weakest first"),
      el("thead", {}, el("tr", {}, ...["lesson", "solved", "clean"].map((name) => el("th", { scope: "col" }, name)))),
      el(
        "tbody",
        {},
        ...byLesson(results).map(({ title, solved, clean }) =>
          el("tr", {}, el("th", { scope: "row" }, title), el("td", {}, String(solved)), el("td", {}, String(clean))),
        ),
      ),
    ),
  );

/** What a timed run came to. `best` is the most solved in an earlier run like it, if there was one. */
export function runResults(results: Result[], seconds: number, best: number | undefined, again: HTMLElement) {
  const none = results.length === 0;
  const title = none
    ? "No exercises solved this time"
    : best !== undefined && results.length > best
      ? "New best"
      : "Run finished";
  return el(
    "section",
    { class: "summary" },
    el("h1", {}, title),
    none ? el("p", {}, "Try an easier group, or learn its lessons first.") : figures(results, seconds),
    el("div", { class: "actions" }, again),
    !none && lessonTable(results),
    solutions(results),
  );
}
