import { el } from "../dom.ts";
import type { Lesson } from "../lessons/types.ts";
import { createPlayer } from "../practice/player.ts";
import { EXERCISES_PER_LESSON, finishLesson, progressOf, shuffle, type Result } from "../practice/progress.ts";
import { exercises, getData, setData } from "../practice/store.ts";
import { drawTheme } from "../settings.ts";
import { lessonSummary } from "./lesson-summary.ts";

type Options = {
  lesson: Lesson;
  /** The lesson that follows, if there is one. */
  after: Lesson | undefined;
  /** Stops the example that plays. Says whether one has used the Vim engine since the last time. */
  stopExample: () => boolean;
  onFinished: () => void;
  signal: AbortSignal;
};

/** The exercises of a lesson, one round after the other. */
export function createPractice({ lesson, after, stopExample, onFinished, signal }: Options) {
  const root = el("section", { class: "practice", "aria-label": "Exercises" });
  const toView = () => root.scrollIntoView({ block: "start" });

  /** Ten new exercises, or all of them where the lesson has fewer. The first one waits behind a button. */
  function setUp() {
    const queue = shuffle(exercises.filter((d) => d.lessonId === lesson.id)).slice(0, EXERCISES_PER_LESSON);
    const results: Result[] = [];
    const count = () =>
      player.status.replaceChildren(el("strong", {}, `${results.length + 1}/${queue.length}`), ` ${lesson.title}`);
    const next = () => {
      const exercise = queue[results.length];
      if (!exercise) {
        player.stop();
        return finish(results);
      }
      count();
      player.play(exercise);
    };
    const start = () => {
      next();
      toView();
    };
    const door = el(
      "button",
      { type: "button", class: "door", onclick: start },
      el("span", { class: "button" }, "start the exercises", el("kbd", {}, "enter")),
    );
    const player = createPlayer({
      pause: 450,
      look: 1000,
      signal,
      heading: "h2",
      door,
      onSolved: (r) => (results.push(r), next()),
      onEnter() {
        // An example uses the same Vim engine, so it has left its own registers and searches there.
        if (stopExample()) player.reload();
      },
    });
    root.replaceChildren(player.root);
    count();
    player.preview(queue[0]!);
    return { door, start };
  }

  function finish(results: Result[]) {
    const before = progressOf(getData(), lesson.id);
    const { data, passed } = finishLesson(getData(), lesson.id, results, new Date());
    setData(data);
    onFinished();
    drawTheme();
    const onAgain = () => setUp().start();
    const summary = lessonSummary({ lesson, after, results, passed, before, onAgain });
    root.replaceChildren(summary.root);
    summary.primary.focus();
    toView();
  }

  return { root, setUp };
}
