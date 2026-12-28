import { el, keyList } from "../dom.ts";
import { courses } from "../lessons/index.ts";
import type { Lesson } from "../lessons/types.ts";
import { dueLessons, progressOf } from "../progress.ts";
import { getData } from "../store.ts";
import { tmuxSettings } from "./keys.ts";

const tick = () => {
  const mark = el("span", { class: "tick", role: "img", "aria-label": "passed" });
  mark.innerHTML = '<svg viewBox="0 0 8 8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M1 4.4 3.1 6.5 7 1.7"/></svg>';
  return mark;
};

/** The first lesson not passed yet, or the first of all once every one is passed. */
export const nextLesson = (course: Lesson[]) => (course.find((l) => !progressOf(getData(), l.id).passed) ?? course[0]!).id;

/** Where the reader left the list, so it does not jump when another lesson opens. */
let scrolled = 0;

/** Shows a lesson's content with the list of every chapter beside it. */
export function withChapters(root: HTMLElement, name: keyof typeof courses, current: Lesson | null, ...content: Node[]) {
  const lessons = courses[name];
  const data = getData();
  const passed = lessons.filter((l) => progressOf(data, l.id).passed).length;
  const due = dueLessons(data, new Date()).filter((id) => lessons.some((l) => l.id === id)).length;

  const row = (l: Lesson) => {
    const done = progressOf(data, l.id).passed;
    return el("li", {},
      el("a", { href: `/lesson/${l.id}/`, class: done && "done", "aria-current": l === current && "page" },
        done && tick(),
        el("span", { class: "title" }, l.title),
        keyList(l.keys)));
  };
  const list = el("nav", { class: "chapters", "aria-label": "Chapters", onscroll: () => (scrolled = list.scrollTop) },
    el("p", { class: "note" }, `${passed} of ${lessons.length} lessons passed`),
    due > 0 && el("p", { class: "note" }, el("a", { href: "/review/" }, `${due} due for review`)),
    name === "vim" && el("p", { class: "note" }, el("a", { href: "/vim-keys/" }, "See every key on one page")),
    name === "lazyvim" && el("p", { class: "note" }, "These are LazyVim's default keys. Chapters 1 to 6 are the everyday ones. ", el("a", { href: "/lazyvim-keys/" }, "See every key on one page")),
    name === "tmux" && el("p", { class: "note" }, "tmux's own keys, and the most used extra ones. Those need ", tmuxSettings("these settings"), ". ", el("a", { href: "/tmux-keys/" }, "See every key on one page")),
    ...[...new Set(lessons.map((l) => l.section))].map((section, i) =>
      el("section", {},
        el("h2", {}, `${i + 1}. ${section}`),
        el("ul", {}, ...lessons.filter((l) => l.section === section).map(row)))));

  // The lesson comes first, so Tab reaches it before a long list of links.
  root.replaceChildren(el("div", { class: "with-chapters" }, el("div", { class: "lesson" }, ...content), list));

  // Keep the current row in view, with room for its chapter heading.
  const open = list.querySelector<HTMLElement>("[aria-current]");
  if (!open) return;
  const { offsetTop, offsetHeight } = open;
  list.scrollTop = Math.min(Math.max(scrolled, offsetTop + offsetHeight + 48 - list.clientHeight), offsetTop - 48);
}
