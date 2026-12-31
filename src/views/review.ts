import { el } from "../dom.ts";
import { lessonById } from "../lessons/index.ts";
import { createPlayer } from "../practice/player.ts";
import { dueLessons, finishReview, reviewExercises, type Result } from "../practice/progress.ts";
import { exercises, getData, setData } from "../practice/store.ts";
import { drawTheme } from "../settings.ts";
import { solutions } from "./results.ts";

const dateText = (day: string) =>
  new Date(`${day}T00:00`).toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" });

/** Says when the next review is, or how to get one. */
function nothingDue() {
  const coming = Object.values(getData().lessons)
    .flatMap((l) => (l.due ? [l.due] : []))
    .toSorted()[0];
  return el(
    "section",
    { class: "summary" },
    el("h1", {}, "Nothing to review today"),
    el(
      "p",
      {},
      coming
        ? `The next review is on ${dateText(coming)}.`
        : "Pass a lesson and it comes back here the next day, then less often as you remember it.",
    ),
    el(
      "div",
      { class: "actions" },
      coming
        ? el("a", { class: "button", href: "/run/" }, "start a run")
        : el("a", { class: "button", href: "/" }, "choose a lesson"),
    ),
  );
}

/** How the review went. `more` says whether lessons are still due today. */
const summary = (results: Result[], more: boolean, action: HTMLElement) =>
  el(
    "section",
    { class: "summary" },
    el("h1", {}, `${results.filter((r) => r.clean).length} of ${results.length} clean`),
    el(
      "p",
      {},
      more
        ? "Lessons with a missed exercise stay due today."
        : "All clean. These lessons now wait longer before they come back.",
    ),
    el("div", { class: "actions" }, action),
    solutions(results),
  );

/** Exercises from the lessons that are due. */
export function review(root: HTMLElement, signal: AbortSignal) {
  const due = dueLessons(getData(), new Date()).filter((id) => lessonById.has(id));
  if (due.length === 0) {
    root.append(nothingDue());
    return;
  }

  const queue = reviewExercises(due, exercises);
  const results: Result[] = [];
  const next = () => {
    const exercise = queue[results.length];
    if (!exercise) {
      player.stop();
      drawTheme();
      return finish();
    }
    player.status.replaceChildren(el("strong", {}, `${results.length + 1}/${queue.length}`), " Review");
    player.play(exercise);
  };
  const player = createPlayer({ pause: 450, look: 1000, signal, onSolved: (r) => (results.push(r), next()) });

  const again = () => {
    root.replaceChildren();
    review(root, signal);
  };
  const finish = () => {
    setData(finishReview(getData(), results, new Date()));
    const more = dueLessons(getData(), new Date()).length > 0;
    const action = more
      ? el("button", { type: "button", class: "button", onclick: again }, "review again")
      : el("a", { class: "button", href: "/" }, "back to lessons");
    root.replaceChildren(summary(results, more, action));
    action.focus();
  };

  root.append(player.root);
  next();
}
