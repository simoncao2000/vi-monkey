import { el, keyList } from "../dom.ts";
import { courses } from "../lessons/index.ts";
import type { Lesson } from "../lessons/types.ts";
import { dueLessons, progressOf } from "../practice/progress.ts";
import { getData } from "../practice/store.ts";
import { getSettings, setSettings } from "../settings.ts";
import { canRunLive } from "../terminal/live.ts";
import { tmuxSettings } from "./keys.ts";

const tick = () => {
  const mark = el("span", { class: "tick", role: "img", "aria-label": "passed" });
  mark.innerHTML =
    '<svg viewBox="0 0 8 8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M1 4.4 3.1 6.5 7 1.7"/></svg>';
  return mark;
};

/** The first lesson not passed yet, or the first of all once every one is passed. */
export const nextLesson = (course: Lesson[]) =>
  (course.find((l) => !progressOf(getData(), l.id).passed) ?? course[0]!).id;

/** Where the reader left the list, so it does not jump when another lesson opens. */
let scrolled = 0;

function chapterList(name: keyof typeof courses, current: Lesson | null) {
  const lessons = courses[name];
  const data = getData();
  const passed = lessons.filter((l) => progressOf(data, l.id).passed).length;
  const due = dueLessons(data, new Date()).filter((id) => lessons.some((l) => l.id === id)).length;

  const row = (l: Lesson) => {
    const done = progressOf(data, l.id).passed;
    return el(
      "li",
      {},
      el(
        "a",
        { href: `/lesson/${l.id}/`, class: done && "done", "aria-current": l === current && "page" },
        done && tick(),
        el("span", { class: "title" }, l.title),
        keyList(l.keys),
      ),
    );
  };
  const list = el(
    "nav",
    { class: "chapters", "aria-label": "Chapters", onscroll: () => (scrolled = list.scrollTop) },
    el("p", { class: "note" }, `${passed} of ${lessons.length} lessons passed`),
    due > 0 && el("p", { class: "note" }, el("a", { href: "/review/" }, `${due} due for review`)),
    name === "vim" && el("p", { class: "note" }, el("a", { href: "/vim-keys/" }, "See every key on one page")),
    name === "lazyvim" &&
      el(
        "p",
        { class: "note" },
        "These are LazyVim's default keys. Chapters 1 to 6 are the everyday ones. ",
        el("a", { href: "/lazyvim-keys/" }, "See every key on one page"),
      ),
    name === "tmux" &&
      el(
        "p",
        { class: "note" },
        "tmux's own keys, and the most used extra ones. Those need ",
        tmuxSettings("these settings"),
        ". ",
        el("a", { href: "/tmux-keys/" }, "See every key on one page"),
      ),
    canRunLive &&
      name !== "vim" &&
      el(
        "p",
        { class: "note" },
        el("a", { href: `/${name}/sandbox/` }, `Practise in the ${name === "tmux" ? "tmux" : "LazyVim"} sandbox`),
      ),
    ...[...new Set(lessons.map((l) => l.section))].map((section, i) =>
      el(
        "section",
        {},
        el("h2", {}, `${i + 1}. ${section}`),
        el("ul", {}, ...lessons.filter((l) => l.section === section).map(row)),
      ),
    ),
  );

  return list;
}

/** Keeps the current row in view, with room for its chapter heading. */
function scrollToRow(list: HTMLElement) {
  const row = list.querySelector<HTMLElement>("[aria-current]");
  if (!row) return;
  const { offsetTop, offsetHeight } = row;
  list.scrollTop = Math.min(Math.max(scrolled, offsetTop + offsetHeight + 48 - list.clientHeight), offsetTop - 48);
}

/**
 * Shows a lesson's content with the list of every chapter beside it. Beside a lesson the list can be closed. Where the
 * window has no room for both, it starts closed. Returns what brings the list up to date with the progress.
 */
export function withChapters(
  root: HTMLElement,
  name: keyof typeof courses,
  current: Lesson | null,
  ...content: Node[]
) {
  // As in chapters.css.
  const roomy = () => window.matchMedia("(min-width: 80rem)").matches;
  let list = chapterList(name, current);
  let open = current === null || (roomy() && getSettings().chapters);
  const toggle = el("button", {
    type: "button",
    class: "toggle quiet",
    title: "chapters",
    onclick() {
      open = !open;
      if (roomy()) setSettings({ chapters: open });
      draw();
      if (open) list.querySelector<HTMLElement>("[aria-current]")?.focus({ preventScroll: true });
    },
  });
  toggle.innerHTML =
    '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="2" y="3.5" width="16" height="13" rx="2"/><path d="M7.500 3.500v13"/></svg><span>chapters</span>';
  // The lesson comes first, so Tab reaches it before a long list of links.
  const frame = el(
    "div",
    { class: "with-chapters" },
    el("div", { class: "lesson" }, ...content),
    el("div", { class: "side" }, current && toggle, list),
  );
  const draw = () => {
    frame.classList.toggle("closed", !open);
    toggle.setAttribute("aria-expanded", String(open));
    scrollToRow(list);
  };
  root.replaceChildren(frame);
  draw();
  return () => {
    const next = chapterList(name, current);
    list.replaceWith(next);
    list = next;
    scrollToRow(list);
  };
}
