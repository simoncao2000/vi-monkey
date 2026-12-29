import { el, keyList } from "../dom.ts";
import { courses } from "../lessons/index.ts";
import type { Lesson } from "../lessons/types.ts";
import { dueLessons, progressOf } from "../practice/progress.ts";
import { getData } from "../practice/store.ts";
import { getSettings, setSettings } from "../settings.ts";
import { tmuxSettings } from "./keys.ts";

const tick = () => {
  const mark = el("span", { class: "tick", role: "img", "aria-label": "passed" });
  mark.innerHTML =
    '<svg viewBox="0 0 8 8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M1 4.4 3.1 6.5 7 1.7"/></svg>';
  return mark;
};

/**
 * Lays the page out once and then slides the part from where it was on screen, so nothing is laid out again on every
 * frame. A second click during the slide starts from there.
 */
function slide(part: HTMLElement, change: () => void) {
  const from = part.getBoundingClientRect().x;
  for (const running of part.getAnimations()) running.cancel();
  change();
  const by = from - part.getBoundingClientRect().x;
  if (by === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // As --ease-slide in base.css.
  const easing = "cubic-bezier(0.32, 0.72, 0, 1)";
  part.animate({ transform: [`translateX(${by}px)`, "none"] }, { duration: 280, easing });
}

/** Whether a search finds a lesson: by the start of one of its keys, or by its name or chapter. */
const finds = (typed: string, { keys, title, section }: Lesson) =>
  ` ${keys}`.includes(` ${typed}`) ||
  (typed.length > 1 && `${title} ${section}`.toLowerCase().includes(typed.toLowerCase()));

/** What is next to the list. */
type Current = Lesson | "lab" | null;

/** Where the reader left the list, so it does not jump when another lesson opens. */
let scrolled = 0;

function chapterList(name: keyof typeof courses, current: Current) {
  const lessons = courses[name];
  const data = getData();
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
  const chapters = [...new Set(lessons.map((l) => l.section))].map((section, i) => {
    const own = lessons.filter((l) => l.section === section);
    const rows = own.map(row);
    const chapter = el("section", {}, el("h2", {}, `${i + 1}. ${section}`), el("ul", {}, ...rows));
    const filter = (typed: string) => {
      rows.forEach((r, n) => (r.hidden = !finds(typed, own[n]!)));
      chapter.hidden = rows.every((r) => r.hidden);
    };
    return { chapter, filter };
  });
  if (name !== "vim") {
    const link = el(
      "a",
      { href: `/${name}/lab/`, "aria-current": current === "lab" && "page" },
      el("span", { class: "title" }, `Try ${name === "tmux" ? "tmux" : "LazyVim"} yourself`),
    );
    const lab = el("section", {}, el("h2", {}, "Lab"), el("ul", {}, el("li", {}, link)));
    chapters.unshift({ chapter: lab, filter: (typed) => (lab.hidden = !"lab".startsWith(typed.toLowerCase())) });
  }
  const none = el("p", { class: "note", role: "status" });
  const search = el("input", {
    type: "search",
    placeholder: "find a key or a lesson",
    "aria-label": "find a key or a lesson",
    autocomplete: "off",
    spellcheck: "false",
    oninput() {
      const typed = search.value.trim();
      for (const { filter } of chapters) filter(typed);
      none.textContent = chapters.every((c) => c.chapter.hidden) ? "No lesson has that key or name." : "";
      list.scrollTop = 0;
    },
  });
  const list = el(
    "nav",
    { class: "chapters", "aria-label": "Chapters", onscroll: () => (scrolled = list.scrollTop) },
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
    el("div", { class: "find" }, search),
    none,
    ...chapters.map((c) => c.chapter),
  );

  return list;
}

/** Keeps the current row in view, below the search box and with room for its chapter heading. */
function scrollToRow(list: HTMLElement) {
  const row = list.querySelector<HTMLElement>("[aria-current]");
  if (!row) return;
  const { offsetTop, offsetHeight } = row;
  list.scrollTop = Math.min(Math.max(scrolled, offsetTop + offsetHeight + 48 - list.clientHeight), offsetTop - 112);
}

/**
 * Shows a lesson, or what a course is about, with the list of every chapter beside it. The list can be closed. Where the
 * window has no room for both, it starts closed above a lesson, and is always open below what a course is about. Returns what brings the list up to date with the progress.
 */
export function withChapters(root: HTMLElement, name: keyof typeof courses, current: Current, ...content: Node[]) {
  // As in chapters.css.
  const roomy = () => window.matchMedia("(min-width: 80rem)").matches;
  let list = chapterList(name, current);
  let open = roomy() ? getSettings().chapters : current === null;
  const toggle = el("button", {
    type: "button",
    class: "toggle button second small",
    title: "hide or show chapters",
    onclick() {
      open = !open;
      if (roomy()) {
        setSettings({ chapters: open });
        slide(lesson, draw);
      } else draw();
      if (open) list.querySelector<HTMLElement>("[aria-current]")?.focus({ preventScroll: true });
    },
  });
  toggle.innerHTML =
    '<svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="2" y="3.5" width="16" height="13" rx="2"/><path d="M7.500 3.500v13"/></svg><span>chapters</span>';
  const lesson = el("div", { class: "lesson" }, ...content);
  // The lesson comes first, so Tab reaches it before a long list of links.
  const frame = el(
    "div",
    { class: current ? "with-chapters" : "with-chapters overview" },
    lesson,
    el("div", { class: "side" }, toggle, list),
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
