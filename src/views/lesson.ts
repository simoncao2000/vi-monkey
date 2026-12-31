import { el, withKeys } from "../dom.ts";
import { nextFrom } from "../lessons/chapters.ts";
import { courses, lessonById } from "../lessons/index.ts";
import type { Lesson } from "../lessons/types.ts";
import { withChapters } from "./chapters.ts";
import { keyTable } from "./key-table.ts";
import { createPractice } from "./lesson-practice.ts";

const text = ({ title, intro, source, course }: Lesson, table: HTMLElement) =>
  el(
    "article",
    { class: "intro" },
    el("h1", {}, title),
    ...intro.split("\n\n").map((part) => el("p", {}, ...withKeys(part))),
    table,
    el(
      "p",
      { class: "note" },
      el("a", { href: source, target: "_blank", rel: "noopener" }, course ? "Read the docs" : "Read the Vim manual"),
    ),
  );

const linkTo = ({ id, title }: Lesson, name: string) =>
  el("a", { class: "text-link", href: `/lesson/${id}/` }, `${name}: ${title.toLowerCase()}`);

/** A lesson's text, and its exercises below it. */
export function lesson(root: HTMLElement, signal: AbortSignal, id: string) {
  const found = lessonById.get(id)!;
  const name = found.course ?? "vim";
  const course = courses[name];
  const before = course[course.indexOf(found) - 1];
  const after = course[course.indexOf(found) + 1];

  const next = nextFrom(found, after);
  const table = keyTable(found, signal);
  const practice = createPractice({
    lesson: found,
    after,
    stopExample: table.stop,
    onFinished: () => updateChapters(),
    signal,
  });
  const updateChapters = withChapters(
    root,
    name,
    found,
    text(found, table.root),
    practice.root,
    el(
      "div",
      { class: "steps" },
      before ? linkTo(before, "back") : el("span"),
      el("a", { class: "text-link", href: next.href }, `next: ${next.title}`),
    ),
  );

  root.focus({ preventScroll: true });
  // Not at once: the build writes this page to a file, and there it has no editor.
  window.requestAnimationFrame(() => {
    if (signal.aborted) return;
    const { door, start } = practice.setUp();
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
