import { el, seconds } from "../dom.ts";
import type { Lesson } from "../lessons/types.ts";
import { cleanToPass, timeOf, type LessonProgress, type Result } from "../practice/progress.ts";
import { solutions } from "./results.ts";

type Round = {
  lesson: Lesson;
  /** The lesson that follows, if there is one. */
  after: Lesson | undefined;
  results: Result[];
  passed: boolean;
  /** The progress from before this round. */
  before: LessonProgress;
  onAgain: () => void;
};

/** What to say below the title. */
function verdict({ results, passed, before }: Round) {
  const clean = `${results.filter((r) => r.clean).length} of ${results.length} clean.`;
  if (!passed) return `${clean} You need ${cleanToPass(results.length)} to pass.`;
  return before.passed ? clean : `${clean} This lesson comes back for review tomorrow.`;
}

/** The time of this round, next to the best one from before. */
function times({ results, passed, before: { fastestMs: record } }: Round) {
  const time = timeOf(results);
  const newBest = passed && record !== undefined && time < record;
  return el(
    "dl",
    { class: "figures" },
    el("dt", {}, newBest ? "new best time" : "time"),
    el("dd", {}, seconds(time)),
    ...(record === undefined
      ? []
      : [el("dt", {}, newBest ? "best before" : "your best"), el("dd", {}, seconds(record))]),
  );
}

const onwardTo = (after: Lesson | undefined) =>
  after
    ? el(
        "a",
        { class: "button", href: `/lesson/${after.id}/`, "data-primary": true },
        `next: ${after.title.toLowerCase()}`,
      )
    : el("a", { class: "button", href: "/run/", "data-primary": true }, "start a run");

/** How a round of a lesson went. `primary` is the button to go on with. */
export function lessonSummary(round: Round) {
  const { lesson, after, results, passed, onAgain } = round;
  const again = el(
    "button",
    { type: "button", class: passed ? "button second" : "button", "data-primary": !passed, onclick: onAgain },
    passed ? "practise again" : "try again",
  );
  const onward = passed && onwardTo(after);
  const root = el(
    "div",
    { class: "summary" },
    el("h2", {}, passed ? `${lesson.title}: passed` : `${lesson.title}: not yet`),
    el("p", {}, verdict(round)),
    times(round),
    el("div", { class: "actions" }, onward, again),
    solutions(results),
  );
  return { root, primary: onward || again };
}
