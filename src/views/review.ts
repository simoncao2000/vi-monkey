import { el } from "../dom.ts";
import { lessonById } from "../lessons/index.ts";
import { createPlayer } from "../practice/player.ts";
import { dueLessons, finishReview, reviewDrills, type Result } from "../practice/progress.ts";
import { drills, getData, setData } from "../practice/store.ts";
import { drawTheme } from "../settings.ts";
import { solutions } from "./results.ts";

const dateText = (day: string) =>
  new Date(`${day}T00:00`).toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" });

export function review(root: HTMLElement, signal: AbortSignal) {
  const due = dueLessons(getData(), new Date()).filter((id) => lessonById.has(id));
  if (due.length === 0) {
    const coming = Object.values(getData().lessons)
      .flatMap((l) => (l.due ? [l.due] : []))
      .toSorted()[0];
    root.append(
      el(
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
      ),
    );
    return;
  }

  const queue = reviewDrills(due, drills);
  const results: Result[] = [];
  const next = () => {
    const drill = queue[results.length];
    if (!drill) {
      player.stop();
      drawTheme();
      return finish();
    }
    player.status.replaceChildren(el("strong", {}, `${results.length + 1}/${queue.length}`), " Review");
    player.play(drill, queue[results.length + 1]);
  };
  const player = createPlayer({ pause: 450, look: 2000, signal, onSolved: (r) => (results.push(r), next()) });

  const finish = () => {
    setData(finishReview(getData(), results, new Date()));
    const clean = results.filter((r) => r.clean).length;
    const more = dueLessons(getData(), new Date()).length;
    const action =
      more > 0
        ? el(
            "button",
            {
              type: "button",
              class: "button",
              onclick: () => {
                root.replaceChildren();
                review(root, signal);
              },
            },
            "review again",
          )
        : el("a", { class: "button", href: "/" }, "back to lessons");
    root.replaceChildren(
      el(
        "section",
        { class: "summary" },
        el("h1", {}, `${clean} of ${results.length} clean`),
        el(
          "p",
          {},
          more > 0
            ? "Lessons with a missed drill stay due today."
            : "All clean. These lessons now wait longer before they come back.",
        ),
        el("div", { class: "actions" }, action),
        solutions(results),
      ),
    );
    action.focus();
  };

  root.append(player.root);
  next();
}
