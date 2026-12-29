import { el, seconds, withKeys } from "../dom.ts";
import { courses, lessonById } from "../lessons/index.ts";
import { createPlayer } from "../practice/player.ts";
import {
  cleanToPass,
  DRILLS_PER_LESSON,
  finishLesson,
  progressOf,
  shuffle,
  timeOf,
  type Result,
} from "../practice/progress.ts";
import { drills, getData, setData } from "../practice/store.ts";
import { drawTheme } from "../settings.ts";
import { withChapters } from "./chapters.ts";
import { keyTable } from "./examples.ts";
import { solutions } from "./results.ts";

/** A lesson's text, and its drills below it. */
export function lesson(root: HTMLElement, signal: AbortSignal, id: string) {
  const found = lessonById.get(id)!;
  const { title, intro, source, course: name = "vim" } = found;
  const course = courses[name];
  const before = course[course.indexOf(found) - 1];
  const after = course[course.indexOf(found) + 1];

  const table = keyTable(found, signal);
  const practice = el("section", { class: "practice", "aria-label": "Exercises" });
  const updateChapters = withChapters(
    root,
    name,
    found,
    el(
      "article",
      { class: "intro" },
      el("h1", {}, title),
      ...intro.split("\n\n").map((part) => el("p", {}, ...withKeys(part))),
      table.root,
      el(
        "p",
        { class: "note" },
        el(
          "a",
          { href: source, target: "_blank", rel: "noopener" },
          name === "vim" ? "Read the Vim manual" : "Read the docs",
        ),
      ),
    ),
    practice,
    el(
      "div",
      { class: "steps" },
      before
        ? el("a", { class: "text-link", href: `/lesson/${before.id}/` }, `back: ${before.title.toLowerCase()}`)
        : el("span"),
      after
        ? el("a", { class: "text-link", href: `/lesson/${after.id}/` }, `next: ${after.title.toLowerCase()}`)
        : null,
    ),
  );

  const show = (content: HTMLElement) => {
    practice.replaceChildren(content);
    return () => practice.scrollIntoView({ block: "start" });
  };

  /** Ten new drills, or all of them where the lesson has fewer. The first one waits behind a button. */
  const setUp = () => {
    const queue = shuffle(drills.filter((d) => d.lessonId === id)).slice(0, DRILLS_PER_LESSON);
    const results: Result[] = [];
    const count = () =>
      player.status.replaceChildren(el("strong", {}, `${results.length + 1}/${queue.length}`), ` ${title}`);
    const next = () => {
      const drill = queue[results.length];
      if (!drill) {
        player.stop();
        return showSummary(results);
      }
      count();
      player.play(drill);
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
      look: 2000,
      signal,
      heading: "h2",
      door,
      onSolved: (r) => (results.push(r), next()),
      onEnter() {
        // An example uses the same Vim engine, so it has left its own registers and searches there.
        if (table.stop()) player.reload();
      },
    });
    const toView = show(player.root);
    count();
    player.preview(queue[0]!);
    return { door, start };
  };

  const showSummary = (results: Result[]) => {
    const time = timeOf(results);
    const { fastestMs: record, passed: already } = progressOf(getData(), id);
    const faster = record !== undefined && time < record;
    const { data, passed } = finishLesson(getData(), id, results, new Date());
    setData(data);
    updateChapters();
    drawTheme();
    const clean = results.filter((r) => r.clean).length;
    const again = el(
      "button",
      {
        type: "button",
        class: passed ? "button second" : "button",
        "data-primary": !passed,
        onclick: () => setUp().start(),
      },
      passed ? "practise again" : "try again",
    );
    const onward =
      passed &&
      (after
        ? el(
            "a",
            { class: "button", href: `/lesson/${after.id}/`, "data-primary": true },
            `next: ${after.title.toLowerCase()}`,
          )
        : el("a", { class: "button", href: "/run/", "data-primary": true }, "start a run"));
    const toView = show(
      el(
        "div",
        { class: "summary" },
        el("h2", {}, passed ? `${title}: passed` : `${title}: not yet`),
        el(
          "p",
          {},
          `${clean} of ${results.length} clean. ${!passed ? `You need ${cleanToPass(results.length)} to pass.` : already ? "" : "This lesson comes back for review tomorrow."}`,
        ),
        el(
          "dl",
          { class: "figures" },
          el("dt", {}, passed && faster ? "new best time" : "time"),
          el("dd", {}, seconds(time)),
          ...(record === undefined
            ? []
            : [el("dt", {}, passed && faster ? "best before" : "your best"), el("dd", {}, seconds(record))]),
        ),
        el("div", { class: "actions" }, onward, again),
        solutions(results),
      ),
    );
    (onward || again).focus();
    toView();
  };

  root.focus({ preventScroll: true });
  // Not at once: the build writes this page to a file, and there it has no editor.
  window.requestAnimationFrame(() => {
    if (signal.aborted) return;
    const { door, start } = setUp();
    document.addEventListener(
      "keydown",
      (e) => {
        const reading = document.activeElement === document.body || document.activeElement === root;
        if (e.key !== "Enter" || e.ctrlKey || e.metaKey || e.altKey || !reading || !door.isConnected) return;
        e.preventDefault();
        start();
      },
      { signal },
    );
  });
}
